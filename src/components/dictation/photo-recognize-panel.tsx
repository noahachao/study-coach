"use client";

import { useRef } from "react";
import { AlertCircle, Camera, CheckCircle2, Circle, Images, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DictationLangPicker } from "@/components/dictation/dictation-lang-picker";
import type { DictationCreateResult, DictationLang } from "@/lib/dictation/types";
import { useDictationRecognizeTasks } from "@/lib/hooks/use-dictation-recognize-tasks";
import { useDictationTranslations } from "@/lib/hooks/use-dictation-translations";

interface PhotoRecognizePanelProps {
    lang: DictationLang;
    onLangChange: (lang: DictationLang) => void;
    active: boolean;
    onSaved: (result: DictationCreateResult) => void;
    onUploadStart: () => void;
}

export function PhotoRecognizePanel({ lang, onLangChange, active, onSaved, onUploadStart }: PhotoRecognizePanelProps) {
    const { t, fmt } = useDictationTranslations();
    const cameraInputRef = useRef<HTMLInputElement>(null);
    const albumInputRef = useRef<HTMLInputElement>(null);
    const { tasks, uploading, uploadFailed, saving, saveFailed, draftRows, includedRows, includedKeys, suspiciousDrafts, upload, retry, toggleRow, saveRecognized } =
        useDictationRecognizeTasks({ lang, active, onSaved, onUploadStart });

    const pickFiles = (files: File[]) => {
        if (files.length > 0) void upload(files);
    };

    return (
        <div className="space-y-4">
            <DictationLangPicker value={lang} onChange={onLangChange} />
            <p className="text-sm text-muted-foreground">{t.add.photoTip}</p>
            <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(event) => {
                    pickFiles(Array.from(event.target.files ?? []));
                    event.target.value = "";
                }}
            />
            <input
                ref={albumInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(event) => {
                    pickFiles(Array.from(event.target.files ?? []));
                    event.target.value = "";
                }}
            />
            <div className="grid grid-cols-2 gap-2">
                <Button onClick={() => cameraInputRef.current?.click()} disabled={uploading} size="lg">
                    {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
                    {uploading ? t.add.uploading : t.add.photoButton}
                </Button>
                <Button variant="outline" onClick={() => albumInputRef.current?.click()} disabled={uploading} size="lg">
                    {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Images className="h-5 w-5" />}
                    {t.add.albumButton}
                </Button>
            </div>
            {uploadFailed && <p className="text-sm text-destructive">{t.add.uploadFailed}</p>}

            {tasks.length > 0 && (
                <div className="space-y-2">
                    {tasks.map((task) => (
                        <Card key={task.id} className="gap-2 py-3">
                            <CardContent className="flex items-center justify-between gap-2 px-4">
                                <div className="flex min-w-0 items-center gap-2">
                                    {task.status === "analyzing" ? (
                                        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                                    ) : task.status === "review" ? (
                                        <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
                                    ) : (
                                        <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
                                    )}
                                    <span className="truncate text-sm">
                                        {task.status === "analyzing"
                                            ? t.add.taskAnalyzing
                                            : task.status === "review"
                                              ? task.drafts.length > 0
                                                  ? fmt(t.add.taskFoundItems, { count: task.drafts.length })
                                                  : t.add.recognizeEmpty
                                              : task.error === "AI_DAILY_LIMIT_EXCEEDED" || task.error === "AI_QUOTA_INSUFFICIENT"
                                                ? t.add.taskQuotaExceeded
                                                : task.error === "AI_CONSENT_REQUIRED"
                                                  ? t.add.taskConsentRequired
                                                  : t.add.taskFailed}
                                    </span>
                                </div>
                                {task.status === "failed" && (
                                    <Button variant="outline" size="sm" onClick={() => void retry(task.id)}>
                                        {t.add.taskRetry}
                                    </Button>
                                )}
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            {draftRows.length > 0 && (
                <div className="space-y-3">
                    {suspiciousDrafts && (
                        <div role="status" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
                            {t.add.suspiciousDrafts}
                        </div>
                    )}
                    <p className="text-sm text-muted-foreground">{t.add.draftHint}</p>
                    <p className="text-sm font-medium">{fmt(t.add.selectedCount, { count: includedRows.length })}</p>
                    {draftRows.map((row, index) => {
                        const key = `${row.taskId}:${row.draft.text}`;
                        const included = includedKeys[key];
                        return (
                            <Card key={index} className="gap-2 py-4">
                                <CardContent className="space-y-2 px-4">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="min-w-0">
                                            <div className="text-lg font-semibold">{row.draft.text}</div>
                                            <div className="text-xs text-muted-foreground">
                                                {row.draft.wrongForm ? `${t.add.wrongFormLabel}: ${row.draft.wrongForm}` : ""}
                                                {row.draft.note ? ` · ${row.draft.note}` : ""}
                                            </div>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-2">
                                            {row.draft.confidence < 0.7 && <span className="text-xs text-amber-600">{t.add.lowConfidence}</span>}
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                aria-label={included ? t.add.selectedCount.replace("{count}", "1") : t.add.draftHint}
                                                onClick={() => toggleRow(key, included)}
                                            >
                                                {included ? <CheckCircle2 className="h-6 w-6 text-emerald-600" /> : <Circle className="h-6 w-6 text-muted-foreground" />}
                                            </Button>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        );
                    })}
                    <Button onClick={() => void saveRecognized()} disabled={saving || includedRows.length === 0} className="w-full">
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        {fmt(t.add.saveSelected, { count: includedRows.length })}
                    </Button>
                    {saveFailed && <p className="text-sm text-destructive">{t.add.saveFailed}</p>}
                </div>
            )}
        </div>
    );
}
