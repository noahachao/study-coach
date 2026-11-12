"use client";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useLanguage } from "@/contexts/LanguageContext";
import { markedSplitTexts } from "@/lib/i18n/marked-split";

interface MarkedQuestionOnlySettingProps {
    value: boolean;
    onChange: (value: boolean) => void;
    disabled: boolean;
}

export function MarkedQuestionOnlySetting({ value, onChange, disabled }: MarkedQuestionOnlySettingProps) {
    const { language } = useLanguage();
    const texts = markedSplitTexts[language];
    return (
        <div className="space-y-2 pt-4 border-t">
            <div className="flex items-center justify-between gap-4">
                <Label htmlFor="marked-question-only">{texts.label}</Label>
                <Switch id="marked-question-only" checked={value} onCheckedChange={onChange} disabled={disabled} />
            </div>
            <p className="text-xs text-muted-foreground">{texts.desc}</p>
        </div>
    );
}
