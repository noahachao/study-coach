import { createEmptyCard, fsrs, generatorParameters, Rating, type Card } from "ts-fsrs";
import { getDayRange } from "@/lib/date-time";
import { isReviewDue, REVIEW_INTERVALS, type ReviewPlan } from "@/lib/review-schedule";

export interface DictationScheduleRecord {
    result: string;
    createdAt: Date;
}

export interface DictationScheduleInput {
    createdAt: Date;
    records: DictationScheduleRecord[];
}

export interface DictationPlan {
    stage: number;
    nextReviewAt: Date | null;
    dueToday: boolean;
    graduated: boolean;
}

/** 连续答对达到该次数视为已掌握 */
export const DICTATION_GRADUATED_STREAK: number = REVIEW_INTERVALS.length;

/**
 * FSRS 参数：关闭间隔抖动保持节奏可预期；提高目标记忆保持率以贴近小学字词
 * 的复习节奏；学习与重新学习步长均为 1 天，即新词首次答对后次日复习，
 * 答错后也次日再来，不在当天反复出现。
 */
const scheduler = fsrs(
    generatorParameters({
        enable_fuzz: false,
        request_retention: 0.95,
        learning_steps: ["1d"],
        relearning_steps: ["1d"],
    }),
);

function replayCard(input: DictationScheduleInput): Card {
    const records = [...input.records].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    let card = createEmptyCard(input.createdAt);
    for (const record of records) {
        const rating = record.result === "correct" ? Rating.Good : Rating.Again;
        card = scheduler.repeat(card, record.createdAt)[rating].card;
    }
    return card;
}

function trailingCorrects(records: DictationScheduleRecord[]): number {
    const sorted = [...records].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    let count = 0;
    for (let i = sorted.length - 1; i >= 0; i--) {
        if (sorted[i].result !== "correct") break;
        count++;
    }
    return count;
}

/** 按作答历史用 FSRS 重放推算默写条目的复习计划：答错的词间隔自动缩短 */
export function getDictationPlan(item: DictationScheduleInput, timeZone: string, now = new Date()): DictationPlan {
    const streak = trailingCorrects(item.records);
    if (streak >= DICTATION_GRADUATED_STREAK) {
        return { stage: DICTATION_GRADUATED_STREAK, nextReviewAt: null, dueToday: false, graduated: true };
    }
    const nextReviewAt = item.records.length > 0
        ? replayCard(item).due
        : getDayRange(item.createdAt, timeZone).end;
    const reviewPlan: ReviewPlan = { stage: streak, nextReviewAt };
    return {
        stage: streak,
        nextReviewAt,
        dueToday: isReviewDue(reviewPlan, timeZone, now),
        graduated: false,
    };
}

/** 还剩几次答对可掌握（已掌握为 0） */
export function remainingCorrects(plan: Pick<DictationPlan, "stage">): number {
    return Math.max(0, DICTATION_GRADUATED_STREAK - plan.stage);
}
