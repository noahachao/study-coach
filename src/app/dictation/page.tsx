"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CalendarClock, Check, CheckCircle2, GraduationCap, ListChecks, Loader2, PenLine, Plus, Printer, RotateCw, Trash2, Volume2, X, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useTimeZone } from "@/contexts/TimeZoneContext";
import { apiClient } from "@/lib/api-client";
import { formatDateTime } from "@/lib/date-time";
import { confirmDialog, toast } from "@/lib/feedback";
import { frontendLogger } from "@/lib/frontend-logger";
import { browserSpeak } from "@/lib/dictation/browser-tts";
import { DICTATION_GRADUATED_STREAK } from "@/lib/dictation/dictation-schedule";
import type { DictationResult } from "@/lib/dictation/types";
import { useDictationTranslations } from "@/lib/hooks/use-dictation-translations";
import { usePageTitle } from "@/lib/page-title";
import type { DictationItem, DictationListResponse, DictationSummary } from "@/types/api";

type StatusFilter = "all" | "due" | "active" | "graduated";
type LangFilter = "all" | "chinese" | "english";

function formatDate(iso: string | null, timeZone: string): string {
    return iso ? formatDateTime(iso, "yyyy-MM-dd", timeZone) : "";
}

export default function DictationPage() {
    const { t, fmt } = useDictationTranslations();
    const { timeZone } = useTimeZone();
    usePageTitle(t.title);

    const [items, setItems] = useState<DictationItem[] | null>(null);
    const [summary, setSummary] = useState<DictationSummary | null>(null);
    const [status, setStatus] = useState<StatusFilter>("all");
    const [lang, setLang] = useState<LangFilter>("all");
    const [loading, setLoading] = useState(true);

    const requestSeq = useRef(0);

    const fetchList = useCallback(async () => {
        const seq = ++requestSeq.current;
        setLoading(true);
        try {
            const params = new URLSearchParams({ status });
            if (lang !== "all") params.set("lang", lang);
            const data = await apiClient.get<DictationListResponse>(`/api/dictation/items?${params.toString()}`);
            if (seq !== requestSeq.current) return;
            setItems(data.items);
            setSummary(data.summary);
        } catch (error) {
            if (seq !== requestSeq.current) return;
            frontendLogger.error("[Dictation]", "Failed to fetch dictation items", { error });
            toast.error(t.list.loadFailed);
        } finally {
            if (seq === requestSeq.current) setLoading(false);
        }
    }, [status, lang, t.list.loadFailed]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- 数据请求：筛选变化时重新拉取默写列表
        void fetchList();
    }, [fetchList]);

    const dueCount = useMemo(
        () => (summary ? summary.chinese.dueToday + summary.english.dueToday : 0),
        [summary],
    );

    const [pendingKey, setPendingKey] = useState<string | null>(null);

    const runAction = useCallback(
        async (key: string, request: () => Promise<unknown>, failureMessage: string) => {
            setPendingKey(key);
            try {
                await request();
                await fetchList();
            } catch (error) {
                frontendLogger.error("[Dictation]", "Dictation list action failed", { error, key });
                toast.error(failureMessage);
            } finally {
                setPendingKey(null);
            }
        },
        [fetchList],
    );

    const markResult = useCallback(
        async (item: DictationItem, result: DictationResult) => {
            await runAction(`${item.id}:${result}`, () => apiClient.post(`/api/dictation/items/${item.id}/record`, { result }), t.actions.recordFailed);
        },
        [runAction, t.actions.recordFailed],
    );

    const removeItem = useCallback(
        async (item: DictationItem) => {
            await runAction(`${item.id}:delete`, () => apiClient.delete(`/api/dictation/items/${item.id}`), t.actions.deleteFailed);
        },
        [runAction, t.actions.deleteFailed],
    );

    return (
        <div className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-6">
            <PageHeader
                title={t.title}
                description={t.subtitle}
                actions={
                    <>
                        <Button variant="outline" size="sm" asChild className="hidden sm:inline-flex">
                            <Link href="/dictation/print">
                                <Printer className="h-4 w-4" />
                                {t.actions.print}
                            </Link>
                        </Button>
                        <Button size="sm" asChild>
                            <Link href="/dictation/add">
                                <Plus className="h-4 w-4" />
                                {t.actions.add}
                            </Link>
                        </Button>
                    </>
                }
            />

            {summary && (
                <div className="grid grid-cols-2 gap-3">
                    {[summary.chinese, summary.english].map((bucket, index) => (
                        <Card key={index} className="gap-3 py-4">
                            <CardContent className="px-4">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-medium">{index === 0 ? t.summary.chinese : t.summary.english}</span>
                                    <Badge variant={bucket.dueToday > 0 ? "default" : "secondary"}>
                                        <CalendarClock className="h-3 w-3" />
                                        {fmt(t.summary.dueToday, { count: bucket.dueToday })}
                                    </Badge>
                                </div>
                                <div className="mt-2 flex items-end gap-4">
                                    <div>
                                        <div className="text-2xl font-bold">{bucket.total}</div>
                                        <div className="text-xs text-muted-foreground">{t.summary.total}</div>
                                    </div>
                                    <div>
                                        <div className="text-2xl font-bold text-emerald-600">{bucket.graduated}</div>
                                        <div className="text-xs text-muted-foreground">{t.summary.graduated}</div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
                <SegmentedControl
                    value={lang}
                    onChange={setLang}
                    options={[
                        { value: "all", label: t.lang.all },
                        { value: "chinese", label: t.lang.chinese },
                        { value: "english", label: t.lang.english },
                    ]}
                />
                <SegmentedControl
                    value={status}
                    onChange={setStatus}
                    options={[
                        { value: "all", label: t.filter.all },
                        { value: "due", label: t.filter.due },
                        { value: "active", label: t.filter.active },
                        { value: "graduated", label: t.filter.graduated },
                    ]}
                />
                <Button variant="ghost" size="icon" onClick={() => void fetchList()} disabled={loading} aria-label="refresh">
                    <RotateCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
                </Button>
            </div>

            {items !== null && items.length === 0 && !loading && (
                <EmptyState
                    icon={PenLine}
                    title={status === "all" && lang === "all" ? t.list.empty : t.list.emptyFiltered}
                    action={
                        <Button asChild size="sm">
                            <Link href="/dictation/add">
                                <Plus className="h-4 w-4" />
                                {t.actions.add}
                            </Link>
                        </Button>
                    }
                />
            )}

            <div className="space-y-2">
                {items?.map((item) => (
                    <DictationRow key={item.id} item={item} busy={pendingKey !== null} pendingKey={pendingKey} onRemove={removeItem} onMarkResult={markResult} />
                ))}
            </div>

            {dueCount > 0 && (
                <Button asChild className="w-full" size="lg">
                    <Link href="/dictation/practice">
                        <ListChecks className="h-5 w-5" />
                        {fmt(t.practice.prompt, { count: dueCount })}
                    </Link>
                </Button>
            )}
        </div>
    );

    function DictationRow({ item, busy, pendingKey, onRemove, onMarkResult }: { item: DictationItem; busy: boolean; pendingKey: string | null; onRemove: (item: DictationItem) => Promise<void>; onMarkResult: (item: DictationItem, result: DictationResult) => Promise<void> }) {
        const itemTypeLabels = t.itemType;
        const sourceLabels = t.source;
        const actionIcon = (action: string, Icon: LucideIcon) =>
            pendingKey === `${item.id}:${action}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />;

        return (
            <Card className="gap-2 py-4">
                <CardContent className="flex items-center justify-between gap-2 px-4">
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                className="text-lg font-semibold hover:underline"
                                onClick={() => browserSpeak(item.text, item.lang)}
                                title={t.practice.play}
                            >
                                {item.text}
                                <Volume2 className="ml-1 inline h-4 w-4 text-muted-foreground" />
                            </button>
                            <Badge variant="outline">{itemTypeLabels[item.itemType]}</Badge>
                            <Badge variant="secondary">{sourceLabels[item.source as keyof typeof sourceLabels] ?? item.source}</Badge>
                            {item.dueToday && !item.graduated && (
                                <Badge>
                                    <CalendarClock className="h-3 w-3" />
                                    {t.list.dueNow}
                                </Badge>
                            )}
                            {item.graduated && (
                                <Badge variant="secondary" className="text-emerald-600">
                                    <GraduationCap className="h-3 w-3" />
                                    {t.list.graduatedLabel}
                                </Badge>
                            )}
                        </div>
                        {(item.pinyin || item.meaning) && (
                            <div className="mt-1 text-sm text-muted-foreground">
                                {item.lang === "chinese" ? item.pinyin : item.meaning}
                            </div>
                        )}
                        {item.lastWrongForm && (
                            <div className="mt-1 text-xs text-destructive">{fmt(t.list.lastWrong, { form: item.lastWrongForm })}</div>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                                <CheckCircle2 className="h-3 w-3" />
                                {fmt(t.list.stageProgress, { stage: item.stage, total: DICTATION_GRADUATED_STREAK })}
                            </span>
                            {item.errorCount > 0 && <span>{fmt(t.list.errorCount, { count: item.errorCount })}</span>}
                            {item.nextReviewAt && <span>{fmt(t.list.nextReview, { date: formatDate(item.nextReviewAt, timeZone) })}</span>}
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                        <div className="flex w-20 flex-col items-stretch gap-4 md:w-24">
                            {!item.graduated && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="justify-start text-emerald-600"
                                    disabled={busy}
                                    onClick={() => void onMarkResult(item, "correct")}
                                    title={t.actions.markCorrect}
                                >
                                    {actionIcon("correct", Check)}
                                    <span className="hidden md:inline">{t.actions.markCorrect}</span>
                                </Button>
                            )}
                            <Button
                                variant="ghost"
                                size="sm"
                                className="justify-start text-red-600"
                                disabled={busy}
                                onClick={() => void onMarkResult(item, "wrong")}
                                title={t.actions.markWrong}
                            >
                                {actionIcon("wrong", X)}
                                <span className="hidden md:inline">{t.actions.markWrong}</span>
                            </Button>
                        </div>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="ml-8 md:ml-12"
                            disabled={busy}
                            onClick={async () => {
                                if (await confirmDialog(t.list.deleteConfirm, { destructive: true })) {
                                    await onRemove(item);
                                }
                            }}
                            title={t.actions.delete}
                        >
                            {actionIcon("delete", Trash2)}
                            <span className="hidden md:inline">{t.actions.delete}</span>
                        </Button>
                    </div>
                </CardContent>
            </Card>
        );
    }
}
