import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    getAppConfig: vi.fn(() => ({ markedQuestionOnly: false })),
}));

vi.mock('@/lib/config', () => ({ getAppConfig: mocks.getAppConfig }));

import { applyMarkedSplitSetting } from '@/lib/import/marked-split';

const imageInput = {
    kind: 'image' as const,
    imageBase64: 'aW1hZ2U=',
    mimeType: 'image/jpeg',
    language: 'zh' as const,
};

describe('applyMarkedSplitSetting', () => {
    beforeEach(() => {
        mocks.getAppConfig.mockReturnValue({ markedQuestionOnly: false });
    });

    it('默认关闭时原样返回图片分题输入', () => {
        expect(applyMarkedSplitSetting(imageInput)).toBe(imageInput);
    });

    it('开启时只给图片分题加标记', () => {
        mocks.getAppConfig.mockReturnValue({ markedQuestionOnly: true });

        const result = applyMarkedSplitSetting(imageInput);

        expect(result).toEqual({ ...imageInput, markedOnly: true });
        expect(imageInput).not.toHaveProperty('markedOnly');
    });

    it('文字粘贴分题不受开关影响', () => {
        mocks.getAppConfig.mockReturnValue({ markedQuestionOnly: true });
        const textInput = { kind: 'text' as const, lines: ['1. 一加一等于几'], language: 'zh' as const };

        expect(applyMarkedSplitSetting(textInput)).toBe(textInput);
    });
});
