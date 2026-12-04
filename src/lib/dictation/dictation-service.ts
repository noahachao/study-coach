import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAppTimeZone } from "@/lib/config/store";
import { getDictationPlan } from "@/lib/dictation/dictation-schedule";
import type {
    DictationCreateResult,
    DictationItem,
    DictationItemDraft,
    DictationItemType,
    DictationLang,
    DictationResult,
    DictationSource,
    DictationSummary,
} from "@/lib/dictation/types";

const ITEM_INCLUDE = { records: { orderBy: { createdAt: "asc" } } } as const;

type ItemRecord = Prisma.DictationItemGetPayload<{ include: typeof ITEM_INCLUDE }>;

export type DictationStatusFilter = "due" | "active" | "graduated" | "all";

export interface ListDictationOptions {
    userId: string;
    lang?: DictationLang;
    status?: DictationStatusFilter;
    timeZone?: string;
}

export interface UpdateDictationItemInput {
    text?: string;
    itemType?: DictationItemType;
    pinyin?: string | null;
    meaning?: string | null;
    note?: string | null;
    wrongForm?: string | null;
}

export interface RecordDictationInput {
    userId: string;
    itemId: string;
    result: DictationResult;
    wrongForm?: string | null;
}

function toView(item: ItemRecord, timeZone: string): DictationItem {
    const plan = getDictationPlan(item, timeZone);
    return {
        id: item.id,
        lang: item.lang as DictationLang,
        itemType: item.itemType as DictationItemType,
        text: item.text,
        pinyin: item.pinyin,
        meaning: item.meaning,
        note: item.note,
        source: item.source as DictationSource,
        lastWrongForm: item.lastWrongForm,
        errorCount: item.errorCount,
        createdAt: item.createdAt.toISOString(),
        records: item.records.map((r) => ({ result: r.result as DictationResult, wrongForm: r.wrongForm, createdAt: r.createdAt.toISOString() })),
        stage: plan.stage,
        nextReviewAt: plan.nextReviewAt ? plan.nextReviewAt.toISOString() : null,
        dueToday: plan.dueToday,
        graduated: plan.graduated,
    };
}

export async function listDictationItems(options: ListDictationOptions): Promise<DictationItem[]> {
    const timeZone = options.timeZone ?? getAppTimeZone();
    const items = await prisma.dictationItem.findMany({
        where: { userId: options.userId, ...(options.lang ? { lang: options.lang } : {}) },
        include: ITEM_INCLUDE,
        orderBy: { createdAt: "desc" },
    });

    let views = items.map((item) => toView(item, timeZone));
    const status = options.status ?? "all";
    if (status === "due") views = views.filter((v) => v.dueToday);
    else if (status === "active") views = views.filter((v) => !v.graduated);
    else if (status === "graduated") views = views.filter((v) => v.graduated);

    views.sort((a, b) => {
        if (a.dueToday !== b.dueToday) return a.dueToday ? -1 : 1;
        if (a.graduated !== b.graduated) return a.graduated ? 1 : -1;
        const na = a.nextReviewAt ?? "9999";
        const nb = b.nextReviewAt ?? "9999";
        if (na !== nb) return na < nb ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
    });
    return views;
}

export async function getDictationSummary(userId: string, timeZone?: string): Promise<DictationSummary> {
    const items = await prisma.dictationItem.findMany({
        where: { userId },
        include: ITEM_INCLUDE,
    });
    const tz = timeZone ?? getAppTimeZone();

    const summary: DictationSummary = {
        chinese: { total: 0, dueToday: 0, graduated: 0 },
        english: { total: 0, dueToday: 0, graduated: 0 },
    };
    for (const item of items) {
        const plan = getDictationPlan(item, tz);
        const bucket = item.lang === "english" ? summary.english : summary.chinese;
        bucket.total++;
        if (plan.dueToday) bucket.dueToday++;
        if (plan.graduated) bucket.graduated++;
    }
    return summary;
}

export async function createDictationItems(userId: string, drafts: DictationItemDraft[]): Promise<DictationCreateResult> {
    const timeZone = getAppTimeZone();
    const created: DictationItem[] = [];
    let skipped = 0;

    for (const draft of drafts) {
        const text = draft.text.trim();
        if (!text) continue;

        const existing = await prisma.dictationItem.findFirst({
            where: { userId, lang: draft.lang, text },
            include: ITEM_INCLUDE,
        });
        const existingPlan = existing ? getDictationPlan(existing, timeZone) : null;
        if (existing && existingPlan && !existingPlan.graduated) {
            skipped++;
            continue;
        }

        const item = await prisma.dictationItem.create({
            data: {
                userId,
                lang: draft.lang,
                itemType: draft.itemType,
                text,
                pinyin: draft.pinyin?.trim() || null,
                meaning: draft.meaning?.trim() || null,
                note: draft.note?.trim() || null,
                source: draft.source ?? "manual",
                ...(draft.wrongForm?.trim()
                    ? {
                          lastWrongForm: draft.wrongForm.trim(),
                          errorCount: 1,
                          records: { create: { result: "wrong", wrongForm: draft.wrongForm.trim() } },
                      }
                    : {}),
            },
            include: ITEM_INCLUDE,
        });
        created.push(toView(item, timeZone));
    }

    return { created, skipped };
}

export async function updateDictationItem(userId: string, itemId: string, input: UpdateDictationItemInput): Promise<DictationItem | null> {
    const existing = await prisma.dictationItem.findFirst({ where: { id: itemId, userId }, select: { id: true } });
    if (!existing) return null;
    const updated = await prisma.dictationItem.update({
        where: { id: itemId },
        include: ITEM_INCLUDE,
        data: {
            ...(input.text !== undefined ? { text: input.text } : {}),
            ...(input.itemType !== undefined ? { itemType: input.itemType } : {}),
            ...(input.pinyin !== undefined ? { pinyin: input.pinyin || null } : {}),
            ...(input.meaning !== undefined ? { meaning: input.meaning || null } : {}),
            ...(input.note !== undefined ? { note: input.note || null } : {}),
            ...(input.wrongForm !== undefined ? { lastWrongForm: input.wrongForm || null } : {}),
        },
    });
    return toView(updated, getAppTimeZone());
}

export async function deleteDictationItem(userId: string, itemId: string): Promise<boolean> {
    const deleted = await prisma.dictationItem.deleteMany({ where: { id: itemId, userId } });
    return deleted.count > 0;
}

export async function recordDictationResult(input: RecordDictationInput): Promise<DictationItem | null> {
    const item = await prisma.dictationItem.findFirst({
        where: { id: input.itemId, userId: input.userId },
    });
    if (!item) return null;

    const wrongForm = input.wrongForm?.trim() || null;
    await prisma.dictationRecord.create({
        data: { dictationItemId: item.id, result: input.result, wrongForm: input.result === "wrong" ? wrongForm : null },
    });
    if (input.result === "wrong") {
        await prisma.dictationItem.update({
            where: { id: item.id },
            data: { errorCount: { increment: 1 }, ...(wrongForm ? { lastWrongForm: wrongForm } : {}) },
        });
    }

    const refreshed = await prisma.dictationItem.findUniqueOrThrow({
        where: { id: item.id },
        include: ITEM_INCLUDE,
    });
    return toView(refreshed, getAppTimeZone());
}
