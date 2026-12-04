"use client";

import { useState } from "react";
import { Loader2, Plus, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { inferItemType } from "@/lib/dictation/import-parser";
import type { DictationCreateResult, DictationLang } from "@/lib/dictation/types";
import { useDictationTranslations } from "@/lib/hooks/use-dictation-translations";
import { apiClient } from "@/lib/api-client";
import { DictationLangPicker } from "@/components/dictation/dictation-lang-picker";

interface ManualEntry {
    text: string;
    pinyin: string;
    meaning: string;
    wrongForm: string;
}

const emptyEntry: ManualEntry = { text: "", pinyin: "", meaning: "", wrongForm: "" };

interface ManualEntryPanelProps {
    lang: DictationLang;
    onLangChange: (lang: DictationLang) => void;
    onSaved: (result: DictationCreateResult) => void;
}

export function ManualEntryPanel({ lang, onLangChange, onSaved }: ManualEntryPanelProps) {
    const { t } = useDictationTranslations();
    const [entries, setEntries] = useState<ManualEntry[]>([{ ...emptyEntry }]);
    const [saving, setSaving] = useState(false);

    const save = async () => {
        const valid = entries.filter((entry) => entry.text.trim());
        if (valid.length === 0) return;
        setSaving(true);
        try {
            const result = await apiClient.post<DictationCreateResult, unknown>("/api/dictation/items", {
                lang,
                source: "manual",
                items: valid.map((entry) => ({
                    itemType: inferItemType(lang, entry.text.trim()),
                    text: entry.text.trim(),
                    pinyin: entry.pinyin.trim() || undefined,
                    meaning: entry.meaning.trim() || undefined,
                    wrongForm: entry.wrongForm.trim() || undefined,
                })),
            });
            onSaved(result);
            setEntries([{ ...emptyEntry }]);
        } finally {
            setSaving(false);
        }
    };

    const updateEntry = (index: number, field: keyof ManualEntry, value: string) =>
        setEntries((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));

    return (
        <div className="space-y-4">
            <DictationLangPicker value={lang} onChange={onLangChange} />
            {entries.map((entry, index) => (
                <Card key={index} className="gap-3 py-4">
                    <CardContent className="grid gap-3 px-4 sm:grid-cols-2">
                        <div className="space-y-1 sm:col-span-2">
                            <Label>{t.add.textLabel}</Label>
                            <Input value={entry.text} placeholder={t.add.textPlaceholder} onChange={(event) => updateEntry(index, "text", event.target.value)} />
                        </div>
                        {lang === "chinese" && (
                            <div className="space-y-1">
                                <Label>{t.add.pinyinLabel}</Label>
                                <Input value={entry.pinyin} placeholder={t.add.pinyinPlaceholder} onChange={(event) => updateEntry(index, "pinyin", event.target.value)} />
                            </div>
                        )}
                        {lang === "english" && (
                            <div className="space-y-1">
                                <Label>{t.add.meaningLabel}</Label>
                                <Input value={entry.meaning} placeholder={t.add.meaningPlaceholder} onChange={(event) => updateEntry(index, "meaning", event.target.value)} />
                            </div>
                        )}
                        <div className="space-y-1">
                            <Label>{t.add.wrongFormLabel}</Label>
                            <Input value={entry.wrongForm} placeholder={t.add.wrongFormPlaceholder} onChange={(event) => updateEntry(index, "wrongForm", event.target.value)} />
                        </div>
                    </CardContent>
                </Card>
            ))}
            <div className="flex gap-2">
                <Button variant="outline" onClick={() => setEntries((prev) => [...prev, { ...emptyEntry }])}>
                    <Plus className="h-4 w-4" />
                    {t.add.addItem}
                </Button>
                <Button onClick={() => void save()} disabled={saving || !entries.some((entry) => entry.text.trim())}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    {t.actions.save}
                </Button>
            </div>
        </div>
    );
}
