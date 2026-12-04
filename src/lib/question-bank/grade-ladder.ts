import { gradeFromGradeSemester } from "@/lib/question-bank/grade";

const MIN_GRADE = 1;
const MAX_GRADE = 12;

export function gradeLadder(gradeSemester: string | null | undefined): (number[] | undefined)[] {
    const targetGrade = gradeFromGradeSemester(gradeSemester);
    if (!targetGrade) return [undefined];
    return [
        [targetGrade],
        [targetGrade - 1, targetGrade, targetGrade + 1].filter((grade) => grade >= MIN_GRADE && grade <= MAX_GRADE),
        undefined,
    ];
}
