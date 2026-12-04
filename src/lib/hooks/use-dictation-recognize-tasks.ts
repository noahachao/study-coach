"use client";

import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";
import { newClientRequestId } from "@/lib/client-request-id";
import type { DictationCreateResult, DictationDraft, DictationLang, DictationRecognizeTaskView, DictationRecognizeTasksResponse } from "@/lib/dictation/types";
import { DEFAULT_IMAGE_LIMITS, processImageBlob } from "@/lib/image-pipeline";

export interface DictationDraftRow {
    taskId: string;
    draft: DictationDraft;
}

interface UseDictationRecognizeTasksOptions {
    lang: DictationLang;
    active: boolean;
    onSaved: (result: DictationCreateResult) => void;
    onUploadStart: () => void;
}

export function useDictationRecognizeTasks({ lang, active, onSaved, onUploadStart }: UseDictationRecognizeTasksOptions) {
    const [tasks, setTasks] = useState<DictationRecognizeTaskView[]>([]);
    const [uploading, setUploading] = useState(false);
    const [uploadFailed, setUploadFailed] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saveFailed, setSaveFailed] = useState(false);
    const [excluded, setExcluded] = useState<Record<string, boolean>>({});

    useEffect(() => {
        if (!active) return;
        let stopped = false;
        const tick = async () => {
            const result = await apiClient.get<DictationRecognizeTasksResponse>("/api/dictation/recognize-tasks").catch(() => null);
            if (result && !stopped) setTasks(result.tasks);
        };
        void tick();
        const timer = setInterval(() => { void tick(); }, 3000);
        return () => { stopped = true; clearInterval(timer); };
    }, [active]);

    const upload = useCallback(
        async (files: File[]) => {
            if (files.length === 0) return;
            setUploading(true);
            setUploadFailed(false);
            onUploadStart();
            try {
                const images = await Promise.all(files.map(async (file) => {
                    const { rendered } = await processImageBlob(file, { ...DEFAULT_IMAGE_LIMITS, maxLongEdge: 1600, maxBytes: 1024 * 1024 });
                    return { clientRequestId: newClientRequestId(), imageData: rendered.dataUrl };
                }));
                const result = await apiClient.post<DictationRecognizeTasksResponse, unknown>("/api/dictation/recognize-tasks", {
                    lang,
                    images,
                });
                setTasks(result.tasks);
            } catch {
                setUploadFailed(true);
            } finally {
                setUploading(false);
            }
        },
        [lang, onUploadStart],
    );

    const retry = useCallback(async (taskId: string) => {
        try {
            const result = await apiClient.post<{ task: DictationRecognizeTaskView }, unknown>(`/api/dictation/recognize-tasks/${taskId}/retry`, {});
            setTasks((prev) => prev.map((task) => (task.id === taskId ? result.task : task)));
        } catch {
            setUploadFailed(true);
        }
    }, []);

    const reviewTasks = tasks.filter((task) => task.status === "review");
    const draftRows: DictationDraftRow[] = reviewTasks.flatMap((task) => task.drafts.map((draft) => ({ taskId: task.id, draft })));
    const includedRows = draftRows.filter((row) => !excluded[`${row.taskId}:${row.draft.text}`]);
    const suspiciousDrafts = draftRows.length >= 5 && draftRows.every((row) => !row.draft.wrongForm || row.draft.wrongForm === row.draft.text);

    const includedKeys: Record<string, boolean> = {};
    for (const row of draftRows) includedKeys[`${row.taskId}:${row.draft.text}`] = !excluded[`${row.taskId}:${row.draft.text}`];

    const toggleRow = (key: string, included: boolean) => setExcluded((prev) => ({ ...prev, [key]: included }));

    const saveRecognized = async () => {
        if (includedRows.length === 0) return;
        setSaving(true);
        setSaveFailed(false);
        try {
            const result = await apiClient.post<DictationCreateResult, unknown>("/api/dictation/items", {
                lang,
                source: "photo",
                items: includedRows.map((row) => ({
                    itemType: row.draft.itemType,
                    text: row.draft.text,
                    pinyin: row.draft.pinyin || undefined,
                    meaning: row.draft.meaning || undefined,
                    note: row.draft.note || undefined,
                    wrongForm: row.draft.wrongForm || undefined,
                })),
            });
            onSaved(result);
            const savedKeys = new Set(includedRows.map((row) => `${row.taskId}:${row.draft.text}`));
            const settledTasks = reviewTasks.filter((task) => task.drafts.every((draft) => savedKeys.has(`${task.id}:${draft.text}`)));
            await Promise.allSettled(settledTasks.map((task) => apiClient.delete(`/api/dictation/recognize-tasks/${task.id}`)));
            const settledIds = new Set(settledTasks.map((task) => task.id));
            setTasks((prev) => prev.filter((task) => !settledIds.has(task.id)));
            setExcluded({});
        } catch {
            setSaveFailed(true);
        } finally {
            setSaving(false);
        }
    };

    return {
        tasks,
        uploading,
        uploadFailed,
        saving,
        saveFailed,
        draftRows,
        includedRows,
        includedKeys,
        suspiciousDrafts,
        upload,
        retry,
        toggleRow,
        saveRecognized,
    };
}
