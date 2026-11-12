import { QUESTION_SPLIT_CONTRACT_TITLE, generateQuestionSplitPrompt } from './question-split';

const MARKED_SPLIT_RULES = `【角色与核心任务】
你是试卷整理助手。家长已经在试卷或作业照片上用笔圈出（或打叉、打勾、划线标出）需要录入错题本的题。请只找出这些被标记的题，给出每道题在图中的位置。

【什么算被标记】
- 人为的手写圈、叉、勾、下划线、荧光笔划记；印刷的题目边框、选项圆圈、表格线、批改印章不算标记。
- 标记在题号旁、题干旁、选项旁或作答区附近，都视为标记了这一整道题。
- 只圈了某道题的一个小问、一个错字或一处作答，仍然按标记了这道顶层题处理。
- 一道题 = 一个顶层题号（如 1．2．3．、第 1 题、Question 1）及其全部内容：题干、选项、小问、配图、表格、空格与单位；选项和小问永远留在所属题内。
- 公共材料（如「阅读下面的短文，完成 1～3 题」）若被标记的题需要用到，把它一起框进该题的区域，不单独成题。
- 大题分组标题（如「一、选择题」）只作为 section，不算题目。

【最重要的约束】
- 没有被标记的题一律不要输出，即使它清晰完整、即使学生答错了。
- 区域必须完整包含被标记题的题号、题干、选项、小问和配图，可略微留白；跨栏时可用多个矩形。
- 圈、叉、勾、划线是家长的筛选记号，不是学生作答，也不是需要转写的文字；text 里不要包含这些记号，不要把它们当成答案或批改结论。
- 看不清的文字不要猜测或编造，把 unclear 设为 true。
- 如果整张照片里没有任何可确认的人为标记，输出 "questions":[]。
- 按题目在试卷上的阅读顺序输出。`;

export function generateMarkedQuestionSplitPrompt(): string {
    const base = generateQuestionSplitPrompt('image');
    const contractIndex = base.indexOf(QUESTION_SPLIT_CONTRACT_TITLE);
    const outputContract = contractIndex >= 0 ? base.slice(contractIndex) : base;
    return `${MARKED_SPLIT_RULES}\n\n${outputContract}`;
}
