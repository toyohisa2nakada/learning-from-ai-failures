// constants/chapters.ts (別ファイルに分けると管理しやすいです)
export const CHAPTERS: { id: string, name: string }[] = [
    { id: "fundamentals", name: "基礎" },
    { id: "image-generation", name: "画像生成" },
    { id: "language", name: "言語モデル" },
];

// 章の最後の課題をクリアしたことをHeaderに知らせるイベント名
export const CHAPTER_CLEARED_EVENT = "chapter-cleared";
