import { describe, expect, it } from "vitest";
import { formatDateTime } from "@/lib/date-time";
import { getDictationPlan, DICTATION_GRADUATED_STREAK } from "@/lib/dictation/dictation-schedule";

const TZ = "Asia/Shanghai";

function at(day: string, hour = 10): Date {
    return new Date(`${day}T${String(hour).padStart(2, "0")}:00:00+08:00`);
}

function planFor(createdDay: string, results: Array<"correct" | "wrong">) {
    const records = results.map((result, index) => ({ result, createdAt: at(createdDay, 11 + index) }));
    return getDictationPlan({ createdAt: at(createdDay), records }, TZ, at("2026-11-20", 20));
}

describe("dictation-schedule FSRS", () => {
    it("新词条无作答时次日才到期，档位为 0", () => {
        const plan = getDictationPlan({ createdAt: at("2026-11-18"), records: [] }, TZ, at("2026-11-18", 20));
        expect(plan.stage).toBe(0);
        expect(plan.graduated).toBe(false);
        expect(plan.dueToday).toBe(false);
        expect(plan.nextReviewAt!.getTime()).toBeGreaterThan(at("2026-11-18", 20).getTime());
        expect(plan.nextReviewAt!.getTime()).toBeLessThanOrEqual(at("2026-11-19", 0).getTime());
    });

    it("下次复习日期是到期当天的日历日，不受作答钟点影响", () => {
        const fresh = getDictationPlan({ createdAt: at("2026-11-18"), records: [] }, TZ, at("2026-11-18", 20));
        expect(formatDateTime(fresh.nextReviewAt!, "yyyy-MM-dd", TZ)).toBe("2026-11-19");

        const morning = at("2026-11-18", 7);
        const records = [{ result: "correct", createdAt: morning }];
        const reviewed = getDictationPlan({ createdAt: morning, records }, TZ, at("2026-11-18", 8));
        expect(formatDateTime(reviewed.nextReviewAt!, "yyyy-MM-dd", TZ)).toBe("2026-11-19");
        expect(reviewed.dueToday).toBe(false);
        expect(getDictationPlan({ createdAt: morning, records }, TZ, at("2026-11-19", 7)).dueToday).toBe(true);
    });

    it("连续答对逐档前进，间隔自适应拉长", () => {
        const p1 = planFor("2026-11-18", ["correct"]);
        expect(p1.stage).toBe(1);
        expect(p1.dueToday).toBe(true);
        expect(daysFrom(at("2026-11-18"), p1.nextReviewAt!)).toBeGreaterThanOrEqual(1);

        const p3 = planFor("2026-11-18", ["correct", "correct", "correct"]);
        expect(p3.stage).toBe(3);
        expect(daysFrom(at("2026-11-18"), p3.nextReviewAt!)).toBeGreaterThan(daysFrom(at("2026-11-18"), p1.nextReviewAt!));
    });

    it("答错归零，答错后再对的间隔不比全对长", () => {
        const wrongThen = planFor("2026-11-18", ["correct", "wrong", "correct"]);
        const allGood = planFor("2026-11-18", ["correct", "correct", "correct"]);
        expect(wrongThen.stage).toBe(1);
        expect(daysFrom(at("2026-11-18"), wrongThen.nextReviewAt!)).toBeLessThanOrEqual(daysFrom(at("2026-11-18"), allGood.nextReviewAt!));
    });

    it("到期的词条当天可复习", () => {
        const records = [{ result: "correct", createdAt: at("2026-11-01", 11) }];
        const plan = getDictationPlan({ createdAt: at("2026-11-01"), records }, TZ, at("2026-11-05", 20));
        expect(plan.dueToday).toBe(true);
    });

    it("答错后次日才到期，不在当天反复出现", () => {
        const records = [
            { result: "correct", createdAt: at("2026-11-01", 11) },
            { result: "correct", createdAt: at("2026-11-02", 11) },
            { result: "wrong", createdAt: at("2026-11-05", 11) },
            { result: "wrong", createdAt: at("2026-11-06", 11) },
        ];
        const plan = getDictationPlan({ createdAt: at("2026-11-01"), records }, TZ, at("2026-11-06", 12));
        expect(plan.stage).toBe(0);
        expect(plan.dueToday).toBe(false);
        expect(plan.nextReviewAt!.getTime()).toBeGreaterThan(at("2026-11-06", 23).getTime());
    });

    it(`连对 ${DICTATION_GRADUATED_STREAK} 次毕业，不再安排复习`, () => {
        const results = Array.from({ length: DICTATION_GRADUATED_STREAK }, () => "correct" as const);
        const plan = planFor("2026-11-01", results);
        expect(plan.graduated).toBe(true);
        expect(plan.stage).toBe(DICTATION_GRADUATED_STREAK);
        expect(plan.nextReviewAt).toBeNull();
        expect(plan.dueToday).toBe(false);
    });

    it("毕业前最后一次答错退回起点，不毕业", () => {
        const results = [
            ...Array.from({ length: DICTATION_GRADUATED_STREAK - 1 }, () => "correct" as const),
            "wrong" as const,
        ];
        const plan = planFor("2026-11-01", results);
        expect(plan.graduated).toBe(false);
        expect(plan.stage).toBe(0);
    });
});

function daysFrom(from: Date, to: Date): number {
    return (to.getTime() - from.getTime()) / 86_400_000;
}
