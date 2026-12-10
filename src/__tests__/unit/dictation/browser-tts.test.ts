// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { browserSpeak, isBrowserSpeechAvailable, stopSpeaking } from '@/lib/dictation/browser-tts';
import { resetSpeechUnlockForTest } from '@/lib/svg-narration/browser-speech';

class FakeUtterance {
    text: string;
    lang = '';
    rate = 1;
    volume = 1;
    voice?: SpeechSynthesisVoice;

    constructor(text: string) {
        this.text = text;
    }
}

const zhVoice = { lang: 'zh-CN', localService: true } as SpeechSynthesisVoice;
const enVoice = { lang: 'en-US', localService: true } as SpeechSynthesisVoice;

type FakeSynth = {
    cancel: ReturnType<typeof vi.fn>;
    speak: ReturnType<typeof vi.fn>;
    getVoices: ReturnType<typeof vi.fn>;
};

describe('默写朗读 browserSpeak', () => {
    let synth: FakeSynth;

    beforeEach(() => {
        vi.useFakeTimers();
        resetSpeechUnlockForTest();
        synth = { cancel: vi.fn(), speak: vi.fn(), getVoices: vi.fn(() => [zhVoice]) };
        Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
        vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        delete (window as { speechSynthesis?: unknown }).speechSynthesis;
    });

    it('浏览器不支持语音合成时返回 false', () => {
        delete (window as { speechSynthesis?: unknown }).speechSynthesis;

        expect(browserSpeak('垂头丧气', 'chinese')).toBe(false);
        expect(isBrowserSpeechAvailable()).toBe(false);
    });

    it('点击时先解锁 iOS 语音，再延迟朗读词条', () => {
        expect(browserSpeak('垂头丧气', 'chinese')).toBe(true);

        expect(synth.cancel).toHaveBeenCalledTimes(1);
        expect(synth.speak).toHaveBeenCalledTimes(1);
        const unlocked = synth.speak.mock.calls[0][0] as FakeUtterance;
        expect(unlocked.text).toBe(' ');
        expect(unlocked.volume).toBe(0);

        vi.advanceTimersByTime(120);
        expect(synth.speak).toHaveBeenCalledTimes(2);
        const spoken = synth.speak.mock.calls[1][0] as FakeUtterance;
        expect(spoken.text).toBe('垂头丧气');
        expect(spoken.lang).toBe('zh-CN');
        expect(spoken.voice).toBe(zhVoice);
        expect(spoken.rate).toBe(0.8);
        expect(spoken.volume).toBe(1);
    });

    it('英文词条选用 en 语音', () => {
        synth.getVoices.mockReturnValue([enVoice]);
        browserSpeak('apple', 'english');
        vi.advanceTimersByTime(120);

        const spoken = synth.speak.mock.calls.at(-1)?.[0] as FakeUtterance;
        expect(spoken.lang).toBe('en-US');
        expect(spoken.voice).toBe(enVoice);
    });

    it('没有匹配语音时仍按语言标签朗读', () => {
        synth.getVoices.mockReturnValue([]);
        browserSpeak('apple', 'english');
        vi.advanceTimersByTime(120);

        const spoken = synth.speak.mock.calls.at(-1)?.[0] as FakeUtterance;
        expect(spoken.lang).toBe('en-US');
        expect(spoken.voice).toBeUndefined();
    });

    it('连点两次只读最后一个词条，且只解锁一次', () => {
        browserSpeak('聚会', 'chinese');
        browserSpeak('毅力', 'chinese');
        vi.advanceTimersByTime(120);

        expect(synth.speak).toHaveBeenCalledTimes(2);
        const spoken = synth.speak.mock.calls.at(-1)?.[0] as FakeUtterance;
        expect(spoken.text).toBe('毅力');
    });

    it('stopSpeaking 会取消还没开始的朗读', () => {
        browserSpeak('垂头丧气', 'chinese');
        stopSpeaking();
        vi.advanceTimersByTime(120);

        expect(synth.speak).toHaveBeenCalledTimes(1);
    });

    it('stopSpeaking 取消朗读', () => {
        stopSpeaking();

        expect(synth.cancel).toHaveBeenCalledTimes(1);
        expect(isBrowserSpeechAvailable()).toBe(true);
    });
});
