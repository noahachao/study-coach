"use client";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { isDictationLang, type DictationLang } from "@/lib/dictation/types";
import { useDictationTranslations } from "@/lib/hooks/use-dictation-translations";

interface DictationLangPickerProps {
    value: DictationLang;
    onChange: (value: DictationLang) => void;
}

export function DictationLangPicker({ value, onChange }: DictationLangPickerProps) {
    const { t } = useDictationTranslations();
    return (
        <SegmentedControl
            value={value}
            onChange={(next) => onChange(isDictationLang(next) ? next : "chinese")}
            options={[
                { value: "chinese", label: t.lang.chinese },
                { value: "english", label: t.lang.english },
            ]}
        />
    );
}
