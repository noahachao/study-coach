import { describe, expect, it } from "vitest";
import { parseDictationResponse, parseStoredDictationDrafts } from "@/lib/ai/dictation-parser";

const response = (items: string) => `<items>${items}</items>`;

const item = (fields: Record<string, string>) =>
    Object.entries(fields)
        .map(([tag, value]) => `<${tag}>${value}</${tag}>`)
        .map((line) => `${line}`)
        .join("\n");

describe("parseDictationResponse", () => {
    it("解析完整条目", () => {
        const text = response(`
<item>
${item({ mark_type: "circle", text: "美丽", pinyin: "měi lì", meaning: "好看的", item_type: "word", wrong_form: "美利", error_note: "同音字混淆", confidence: "0.9" })}
</item>
`);
        const drafts = parseDictationResponse(text);
        expect(drafts).toEqual([
            {
                text: "美丽",
                pinyin: "měi lì",
                meaning: "好看的",
                itemType: "word",
                wrongForm: "美利",
                note: "同音字混淆",
                confidence: 0.9,
            },
        ]);
    });

    it("无条目时返回空数组", () => {
        expect(parseDictationResponse(response(""))).toEqual([]);
        expect(parseDictationResponse("模型闲聊没有标签")).toEqual([]);
    });

    it("confidence 非法时回退为 1", () => {
        const text = response(`<item>${item({ text: "默写", item_type: "char", confidence: "abc", mark_type: "circle" })}</item>`);
        expect(parseDictationResponse(text)[0].confidence).toBe(1);
    });

    it("item_type 非法时按长度推断", () => {
        const text = response(`<item>${item({ text: "美丽", item_type: "nonsense", confidence: "0.8", mark_type: "circle" })}</item>`);
        expect(parseDictationResponse(text)[0].itemType).toBe("word");
    });

    it("未带 mark_type 的条目一律丢弃，只有写明标记类型的条目才录入", () => {
        const marked = response(`
<item>${item({ text: "美丽", item_type: "word", confidence: "0.9", mark_type: "circle" })}</item>
<item>${item({ text: "全部", item_type: "word", confidence: "0.9", mark_type: "none" })}</item>
<item>${item({ text: "漏标", item_type: "word", confidence: "0.9" })}</item>
`);
        expect(parseDictationResponse(marked).map((draft) => draft.text)).toEqual(["美丽"]);

        const legacy = response(`<item>${item({ text: "美丽", item_type: "word", confidence: "0.9" })}</item>`);
        expect(parseDictationResponse(legacy)).toEqual([]);
    });

    it("任务记录里的草稿原样读出，兼容旧字段 errorNote，坏数据返回空数组", () => {
        const stored = JSON.stringify([
            { text: "美丽", itemType: "word", confidence: 0.9, note: "同音字混淆" },
            { text: "黙写", itemType: "word", confidence: 0.8, errorNote: "多横" },
        ]);
        expect(parseStoredDictationDrafts(stored)).toEqual([
            { text: "美丽", itemType: "word", confidence: 0.9, note: "同音字混淆" },
            { text: "黙写", itemType: "word", confidence: 0.8, note: "多横" },
        ]);
        expect(parseStoredDictationDrafts("not json")).toEqual([]);
        expect(parseStoredDictationDrafts(JSON.stringify({ text: "美丽" }))).toEqual([]);
        expect(parseStoredDictationDrafts(null)).toEqual([]);
    });

    it("缺少 text 的条目被丢弃，重复条目去重", () => {
        const text = response(`
<item>${item({ pinyin: "mò xiě", item_type: "word", confidence: "0.9" })}</item>
<item>${item({ text: "默写", item_type: "char", confidence: "0.9", mark_type: "circle" })}</item>
<item>${item({ text: "默写", item_type: "char", confidence: "0.8", mark_type: "cross" })}</item>
`);
        const drafts = parseDictationResponse(text);
        expect(drafts).toHaveLength(1);
        expect(drafts[0].text).toBe("默写");
    });
});
