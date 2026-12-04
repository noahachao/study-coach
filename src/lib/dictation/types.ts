export const DICTATION_LANGS = ["chinese", "english"] as const;
export type DictationLang = (typeof DICTATION_LANGS)[number];

export const DICTATION_ITEM_TYPES = ["char", "word", "phrase", "sentence"] as const;
export type DictationItemType = (typeof DICTATION_ITEM_TYPES)[number];

export const DICTATION_SOURCES = ["manual", "photo", "import"] as const;
export type DictationSource = (typeof DICTATION_SOURCES)[number];

export const DICTATION_RESULTS = ["correct", "wrong"] as const;
export type DictationResult = (typeof DICTATION_RESULTS)[number];

export const DICTATION_RECOGNIZE_TASK_STATUSES = ["analyzing", "review", "failed"] as const;
export type DictationRecognizeTaskStatus = (typeof DICTATION_RECOGNIZE_TASK_STATUSES)[number];

export function isDictationLang(value: unknown): value is DictationLang {
    return typeof value === "string" && (DICTATION_LANGS as readonly string[]).includes(value);
}

export function isDictationItemType(value: unknown): value is DictationItemType {
    return typeof value === "string" && (DICTATION_ITEM_TYPES as readonly string[]).includes(value);
}

export function isDictationRecognizeTaskStatus(value: unknown): value is DictationRecognizeTaskStatus {
    return typeof value === "string" && (DICTATION_RECOGNIZE_TASK_STATUSES as readonly string[]).includes(value);
}

export interface DictationDraft {
    text: string;
    pinyin?: string;
    meaning?: string;
    itemType: DictationItemType;
    wrongForm?: string;
    note?: string;
    confidence: number;
}

export interface DictationItemDraft {
    lang: DictationLang;
    itemType: DictationItemType;
    text: string;
    pinyin?: string | null;
    meaning?: string | null;
    note?: string | null;
    source?: DictationSource;
    wrongForm?: string | null;
}

export interface DictationRecordView {
    result: DictationResult;
    wrongForm: string | null;
    createdAt: string;
}

export interface DictationItem {
    id: string;
    lang: DictationLang;
    itemType: DictationItemType;
    text: string;
    pinyin: string | null;
    meaning: string | null;
    note: string | null;
    source: DictationSource;
    lastWrongForm: string | null;
    errorCount: number;
    createdAt: string;
    records: DictationRecordView[];
    stage: number;
    nextReviewAt: string | null;
    dueToday: boolean;
    graduated: boolean;
}

export interface DictationLangSummary {
    total: number;
    dueToday: number;
    graduated: number;
}

export interface DictationSummary {
    chinese: DictationLangSummary;
    english: DictationLangSummary;
}

export interface DictationListResponse {
    items: DictationItem[];
    summary: DictationSummary;
}

export interface DictationCreateResult {
    created: DictationItem[];
    skipped: number;
    invalidLines?: number;
}

export interface DictationRecognizeTaskView {
    id: string;
    lang: DictationLang;
    status: DictationRecognizeTaskStatus;
    attempts: number;
    drafts: DictationDraft[];
    error: string | null;
    createdAt: string;
    finishedAt: string | null;
}

export interface DictationRecognizeTasksResponse {
    tasks: DictationRecognizeTaskView[];
}
