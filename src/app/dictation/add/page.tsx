"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, ClipboardPaste, Keyboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { DictationLangPicker } from "@/components/dictation/dictation-lang-picker";
import { ImportPanel } from "@/components/dictation/import-panel";
import { ManualEntryPanel } from "@/components/dictation/manual-entry-panel";
import { PhotoRecognizePanel } from "@/components/dictation/photo-recognize-panel";
import type { DictationCreateResult, DictationLang } from "@/lib/dictation/types";
import { useDictationTranslations } from "@/lib/hooks/use-dictation-translations";
import { usePageTitle } from "@/lib/page-title";

type AddTab = "manual" | "photo" | "import";

export default function DictationAddPage() {
    const { t, fmt } = useDictationTranslations();
    usePageTitle(t.add.title);
    const router = useRouter();

    const [tab, setTab] = useState<AddTab>("manual");
    const [lang, setLang] = useState<DictationLang>("chinese");
    const [savedMessage, setSavedMessage] = useState<string | null>(null);

    const reportSaved = useCallback(
        (result: DictationCreateResult) => setSavedMessage(fmt(t.add.savedResult, { created: result.created.length, skipped: result.skipped })),
        [fmt, t],
    );

    const closeAfterSave = useCallback(() => {
        if (savedMessage) router.push("/dictation");
    }, [savedMessage, router]);

    return (
        <div className="mx-auto w-full max-w-2xl space-y-6 p-4 sm:p-6">
            <PageHeader title={t.add.title} backHref="/dictation" />

            <div className="space-y-2">
                <SegmentedControl
                    value={tab}
                    onChange={setTab}
                    options={[
                        { value: "manual", label: t.add.manual, icon: Keyboard },
                        { value: "photo", label: t.add.photo, icon: Camera },
                        { value: "import", label: t.add.import, icon: ClipboardPaste },
                    ]}
                />
                {tab === "import" && <DictationLangPicker value={lang} onChange={setLang} />}
            </div>

            {savedMessage && (
                <Card className="border-emerald-300 py-3">
                    <CardContent className="flex items-center justify-between px-4">
                        <span className="text-sm">{savedMessage}</span>
                        <Button size="sm" variant="outline" onClick={closeAfterSave}>
                            {t.actions.viewList}
                        </Button>
                    </CardContent>
                </Card>
            )}

            <div hidden={tab !== "manual"}>
                <ManualEntryPanel lang={lang} onLangChange={setLang} onSaved={reportSaved} />
            </div>
            <div hidden={tab !== "photo"}>
                <PhotoRecognizePanel lang={lang} onLangChange={setLang} active={tab === "photo"} onSaved={reportSaved} onUploadStart={() => setSavedMessage(null)} />
            </div>
            <div hidden={tab !== "import"}>
                <ImportPanel lang={lang} onSaved={reportSaved} />
            </div>
        </div>
    );
}
