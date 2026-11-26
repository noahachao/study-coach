"use client";

import type { DictationLang } from "@/lib/dictation/types";
import { findVoice, getSynth, unlockSpeech } from "@/lib/svg-narration/browser-speech";

const SPEAK_DELAY_MS = 120;

let speakTimer: number | undefined;

export function browserSpeak(text: string, lang: DictationLang): boolean {
    const synth = getSynth();
    if (!synth) return false;
    window.clearTimeout(speakTimer);
    synth.cancel();
    unlockSpeech();
    const language = lang === "english" ? "en" : "zh";
    const voice = findVoice(synth.getVoices(), language);
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = voice?.lang ?? (language === "en" ? "en-US" : "zh-CN");
    if (voice) utterance.voice = voice;
    utterance.rate = 0.8;
    utterance.volume = 1;
    speakTimer = window.setTimeout(() => synth.speak(utterance), SPEAK_DELAY_MS);
    return true;
}

export function stopSpeaking(): void {
    window.clearTimeout(speakTimer);
    getSynth()?.cancel();
}

export function isBrowserSpeechAvailable(): boolean {
    return getSynth() !== null;
}
