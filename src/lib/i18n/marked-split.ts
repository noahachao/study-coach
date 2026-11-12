import type { Language } from '@/lib/translations';

export const markedSplitTexts = {
    zh: {
        label: '自动分题只识别圈出的题',
        desc: '开启后，拍照自动分题只保留卷面上被圈出、打叉或划线标记的题；没标记的题不生成草稿，也不消耗逐题 AI 分析。适合先在纸质卷子上圈好错题再拍照。没有圈到任何题时会提示「没有识别到题目」，关闭后恢复整卷分题。',
    },
    en: {
        label: 'Split only marked questions',
        desc: 'When enabled, auto-split keeps only questions circled, crossed or underlined on the paper. Unmarked questions create no drafts and no per-question AI calls. If no mark is found, the batch reports that no question was found. Turning it off restores full-page splitting.',
    },
} satisfies Record<Language, { label: string; desc: string }>;
