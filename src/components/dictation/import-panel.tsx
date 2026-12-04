"use client";

import { useState } from "react";
import { ClipboardPaste, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { DictationCreateResult } from "@/lib/dictation/types";
import { useDictationTranslations } from "@/lib/hooks/use-dictation-translations";
import { apiClient } from "@/lib/api-client";

interface ImportPanelProps {
    lang: string;
    onSaved: (result: DictationCreateResult) => void;
}

export function ImportPanel({ lang, onSaved }: ImportPanelProps) {
    const { t } = useDictationTranslations();
    const [content, setContent] = useState("");
    const [saving, setSaving] = useState(false);

    const save = async () => {
        if (!content.trim()) return;
        setSaving(true);
        try {
            const result = await apiClient.post<DictationCreateResult, unknown>("/api/dictation/import", { lang, content });
            onSaved(result);
            setContent("");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-4">
            <div className="space-y-1">
                <Label>{t.add.import}</Label>
                <Textarea rows={10} value={content} placeholder={t.add.importPlaceholder} onChange={(event) => setContent(event.target.value)} />
            </div>
            <Button onClick={() => void save()} disabled={saving || !content.trim()}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ClipboardPaste className="h-4 w-4" />}
                {t.add.importButton}
            </Button>
        </div>
    );
}
