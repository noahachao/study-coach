const VOICE_LANG_PREFIXES: Record<"zh" | "en", string[]> = { zh: ["zh", "cmn"], en: ["en"] };

export function getSynth(): SpeechSynthesis | null {
    return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined"
        ? window.speechSynthesis
        : null;
}

export function findVoice(voices: SpeechSynthesisVoice[], language: "zh" | "en"): SpeechSynthesisVoice | undefined {
    const prefixes = VOICE_LANG_PREFIXES[language];
    const matches = voices.filter((voice) => prefixes.some((prefix) => voice.lang.toLowerCase().startsWith(prefix)));
    const preferred = language === "zh" ? /^(zh|cmn)[-_](cn|hans)/i : /^en[-_]us/i;
    return matches.find((voice) => preferred.test(voice.lang) && voice.localService)
        ?? matches.find((voice) => preferred.test(voice.lang))
        ?? matches[0];
}

let speechUnlocked = false;

export function unlockSpeech() {
    const synth = getSynth();
    if (!synth || speechUnlocked) return;
    speechUnlocked = true;
    const utterance = new SpeechSynthesisUtterance(" ");
    utterance.volume = 0;
    synth.speak(utterance);
}

export function resetSpeechUnlockForTest() {
    speechUnlocked = false;
}

export function isSpeechUnlocked() {
    return speechUnlocked;
}
