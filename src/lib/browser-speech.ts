const VOICE_LANG_PREFIXES: Record<"zh" | "en", string[]> = { zh: ["zh", "cmn"], en: ["en"] };
const NON_MANDARIN_PREFIXES = [/^zh[-_](tw|hk|mo)/i, /^yue\b/i];

export function getSynth(): SpeechSynthesis | null {
    return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined"
        ? window.speechSynthesis
        : null;
}

export function findVoice(voices: SpeechSynthesisVoice[], language: "zh" | "en"): SpeechSynthesisVoice | undefined {
    const prefixes = VOICE_LANG_PREFIXES[language];
    const isNonMandarin = (voice: SpeechSynthesisVoice) => NON_MANDARIN_PREFIXES.some((pattern) => pattern.test(voice.lang));
    const matches = voices.filter((voice) => prefixes.some((prefix) => voice.lang.toLowerCase().startsWith(prefix)));
    const usable = language === "zh" ? matches.filter((voice) => !isNonMandarin(voice)) : matches;
    const candidates = usable.length > 0 ? usable : matches;
    const preferred = language === "zh" ? /^(zh|cmn)[-_](cn|hans)/i : /^en[-_]us/i;
    return candidates.find((voice) => preferred.test(voice.lang) && voice.localService)
        ?? candidates.find((voice) => preferred.test(voice.lang))
        ?? candidates[0];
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
