import { z } from "zod";
import { DICTATION_ITEM_TYPES, type DictationDraft, type DictationItemType } from "@/lib/dictation/types";

export const DictationDraftSchema: z.ZodType<DictationDraft> = z.object({
    text: z.string().trim().min(1).max(200),
    pinyin: z.string().trim().max(200).optional(),
    meaning: z.string().trim().max(300).optional(),
    itemType: z.enum(DICTATION_ITEM_TYPES),
    wrongForm: z.string().trim().max(200).optional(),
    note: z.string().trim().max(200).optional(),
    confidence: z.number().min(0).max(1),
});

export type { DictationDraft };

export function parseStoredDictationDrafts(raw: string | null | undefined): DictationDraft[] {
    if (!raw) return [];
    let json: unknown;
    try {
        json = JSON.parse(raw);
    } catch {
        return [];
    }
    if (!Array.isArray(json)) return [];
    const drafts: DictationDraft[] = [];
    for (const entry of json) {
        if (!entry || typeof entry !== "object") continue;
        const { errorNote, ...rest } = entry as Record<string, unknown>;
        const parsed = DictationDraftSchema.safeParse({
            ...rest,
            pinyin: rest.pinyin ?? undefined,
            meaning: rest.meaning ?? undefined,
            wrongForm: rest.wrongForm ?? undefined,
            note: rest.note || errorNote || undefined,
        });
        if (parsed.success) drafts.push(parsed.data);
    }
    return drafts;
}

function normalizeItemType(value: string | null, text: string): DictationItemType {
    const trimmed = value?.trim().toLowerCase();
    if (trimmed && (DICTATION_ITEM_TYPES as readonly string[]).includes(trimmed)) {
        return trimmed as DictationItemType;
    }
    const len = [...text].length;
    if (len === 1) return "char";
    if (len <= 8) return "word";
    return "sentence";
}

function extractItemBlock(block: string): { draft: DictationDraft; markType: string | null } | null {
    const pick = (tag: string): string | null => {
        const match = block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "i"));
        return match ? match[1].trim() : null;
    };

    const text = pick("text");
    if (!text) return null;

    const confidenceRaw = pick("confidence");
    let confidence = 1;
    if (confidenceRaw !== null) {
        const parsed = Number.parseFloat(confidenceRaw);
        if (Number.isFinite(parsed)) confidence = Math.min(1, Math.max(0, parsed));
    }

    const draft = DictationDraftSchema.safeParse({
        text,
        pinyin: pick("pinyin") || undefined,
        meaning: pick("meaning") || undefined,
        itemType: normalizeItemType(pick("item_type"), text),
        wrongForm: pick("wrong_form") || undefined,
        note: pick("error_note") || undefined,
        confidence,
    });
    return draft.success ? { draft: draft.data, markType: pick("mark_type")?.trim().toLowerCase() ?? null } : null;
}

export function parseDictationResponse(text: string): DictationDraft[] {
    const matches = text.match(/<item>([\s\S]*?)<\/item>/gi) ?? [];
    const parsed = matches.map(extractItemBlock).filter((entry): entry is { draft: DictationDraft; markType: string | null } => entry !== null);
    const hasMarkProtocol = parsed.some(({ markType }) => markType !== null);
    const drafts = parsed
        .filter(({ markType }) => !hasMarkProtocol || (markType !== null && markType !== "none" && markType !== ""))
        .map(({ draft }) => draft);

    const seen = new Set<string>();
    return drafts.filter((draft) => {
        const key = `${draft.text}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}
