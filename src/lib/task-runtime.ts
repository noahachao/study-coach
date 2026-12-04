import "server-only";

import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { getErrorMessage } from "@/lib/error-message";
import { createLogger } from "@/lib/logger";

const logger = createLogger("task-runtime");

const runtime = globalThis as typeof globalThis & {
    __taskBootId?: string;
    __taskRunning?: Map<string, Set<symbol>>;
    __taskInflight?: Map<string, Promise<void>>;
};

export function bootId(): string {
    return runtime.__taskBootId ??= randomUUID();
}

const running: Map<string, Set<symbol>> = runtime.__taskRunning ??= new Map();

export function isRunning(id: string): boolean {
    return (running.get(id)?.size ?? 0) > 0;
}

export function register(id: string): () => void {
    const token = Symbol(id);
    const tokens = running.get(id) ?? new Set<symbol>();
    tokens.add(token);
    running.set(id, tokens);
    return () => {
        const current = running.get(id);
        if (!current) return;
        current.delete(token);
        if (current.size === 0) running.delete(id);
    };
}

const inflight: Map<string, Promise<void>> = runtime.__taskInflight ??= new Map();

export function scheduleWork(id: string, release: () => void, work: () => Promise<void>): void {
    const run = () => {
        const promise = work()
            .catch((error: unknown) => logger.error({ taskId: id, error: getErrorMessage(error) }, "Background work crashed"))
            .finally(() => {
                release();
                inflight.delete(id);
            });
        inflight.set(id, promise);
        return promise;
    };
    try {
        after(run);
    } catch {
        void run();
    }
}

export async function waitForWorkForTest(id: string): Promise<void> {
    await inflight.get(id);
}

export function simulateRestartForTest(): void {
    running.clear();
    inflight.clear();
    runtime.__taskBootId = randomUUID();
}
