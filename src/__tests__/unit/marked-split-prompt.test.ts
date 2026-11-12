import { describe, expect, it } from 'vitest';
import { generateQuestionSplitRequest } from '@/lib/ai/prompt-requests';
import { generateMarkedQuestionSplitPrompt, buildMarkedSplitPrompt } from '@/lib/ai/prompts/marked-split';
import { QUESTION_SPLIT_CONTRACT_TITLE } from '@/lib/ai/prompts/question-split';

const imageInput = {
    kind: 'image' as const,
    imageBase64: 'aW1hZ2U=',
    mimeType: 'image/jpeg',
    language: 'zh' as const,
};

describe('generateMarkedQuestionSplitPrompt', () => {
    it('复用上游分题输出协议并只保留被标记的题', () => {
        const prompt = generateMarkedQuestionSplitPrompt();

        expect(prompt).toContain(QUESTION_SPLIT_CONTRACT_TITLE);
        expect(prompt).toContain('"regions"');
        expect(prompt).toContain('"quality":"clear|blurry|partial"');
        expect(prompt).toContain('没有被标记的题一律不要输出');
        expect(prompt).toContain('"questions":[]');
        expect(prompt).toContain('圈、叉、勾、划线是家长或老师的筛选记号');
        expect(prompt).toContain('【语文题干转写规则】');
        expect(prompt).toContain('答案页、参考答案、得分栏');
        expect(prompt).toContain('没有印刷题号、但被标记');
        expect(prompt).not.toContain('找出图中的每一道题');
    });
});

describe('buildMarkedSplitPrompt', () => {
    it('契约标题缺失时显式报错，不退回整卷模板', () => {
        expect(() => buildMarkedSplitPrompt('没有协议段的分题模板')).toThrow('MARKED_SPLIT_CONTRACT_MISSING');
    });

    it('只拼接契约之后的内容，不带上游的角色任务段', () => {
        const prompt = buildMarkedSplitPrompt(`【角色与核心任务】\n找出图中的每一道题\n\n${QUESTION_SPLIT_CONTRACT_TITLE}\n{"questions":[]}`);

        expect(prompt).toContain('"questions":[]');
        expect(prompt).not.toContain('找出图中的每一道题');
    });
});

describe('generateQuestionSplitRequest', () => {
    it('markedOnly 为真时切换到圈题模板', () => {
        const request = generateQuestionSplitRequest({ ...imageInput, markedOnly: true });

        expect(request.system).toContain('没有被标记的题一律不要输出');
        expect(request.system).toContain(QUESTION_SPLIT_CONTRACT_TITLE);
        expect(request.user).toContain('只输出图片中被家长标记的题');
    });

    it('markedOnly 缺省时保持上游整卷分题', () => {
        const request = generateQuestionSplitRequest(imageInput);

        expect(request.system).toContain('找出图中的每一道题');
        expect(request.system).not.toContain('没有被标记的题一律不要输出');
        expect(request.user).toContain('找出图片中的每一道题');
    });

    it('文字分题不受开关影响', () => {
        const request = generateQuestionSplitRequest({ kind: 'text', lines: ['1. 一加一等于几'], language: 'zh' });

        expect(request.system).toContain('"lines"');
        expect(request.system).not.toContain('没有被标记的题一律不要输出');
    });
});
