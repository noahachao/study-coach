import type { QuestionSplitInput } from '@/lib/ai/question-split';
import { getAppConfig } from '@/lib/config';

export function applyMarkedSplitSetting(input: QuestionSplitInput): QuestionSplitInput {
    return input.kind === 'image' && getAppConfig().markedQuestionOnly === true
        ? { ...input, markedOnly: true }
        : input;
}
