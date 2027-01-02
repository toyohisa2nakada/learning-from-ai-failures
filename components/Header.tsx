"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { CHAPTERS, CHAPTER_CLEARED_EVENT } from "@/constants/chapters";

export default function Header() {
    const [isSectionListOpen, setIsSectionListOpen] = useState(false);
    const router = useRouter();
    const pathname = usePathname();
    const currentId = pathname.split("/").pop();
    const basePath = pathname.substring(0, pathname.lastIndexOf("/"));
    const currentIndex = CHAPTERS.map(e => e.id).indexOf(currentId ?? "");

    const isFirst = currentIndex === 0;
    const isLast = currentIndex === CHAPTERS.length - 1;

    // 章をクリアした直後だけ「次へ」を目立たせる。別の章に移動したら元に戻す。
    const [isNextHighlighted, setIsNextHighlighted] = useState(false);
    useEffect(() => {
        const highlightNext = () => setIsNextHighlighted(true);
        window.addEventListener(CHAPTER_CLEARED_EVENT, highlightNext);
        return () => {
            window.removeEventListener(CHAPTER_CLEARED_EVENT, highlightNext);
            setIsNextHighlighted(false);
        };
    }, [pathname]);

    const handleSelect = (chapter: string) => {
        console.log(`${chapter} が選択されました`);
        setIsSectionListOpen(false);
        router.push(`${basePath}/${chapter}`)
    };

    return (
        <header className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-1 flex justify-between items-center">
            <div className="flex items-center gap-3 relative">
                <button
                    onClick={() => setIsSectionListOpen(!isSectionListOpen)}
                    className="text-xs px-3 py-1 rounded-full border border-slate-800 text-slate-300 hover:bg-slate-800 transition-colors"
                >
                    {CHAPTERS[currentIndex]?.name}
                </button>

                {isSectionListOpen && (
                    <>
                        <div
                            className="fixed inset-0 z-10"
                            onClick={() => setIsSectionListOpen(false)}
                        />
                        <div className="absolute top-full left-0 mt-2 w-48 bg-slate-900 border border-slate-800 rounded-lg shadow-xl z-10 py-1">
                            {CHAPTERS.map((chapter) => (
                                <button
                                    key={chapter.id}
                                    onClick={() => handleSelect(chapter.id)}
                                    className="w-full text-left px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                                >
                                    {chapter.name}
                                </button>
                            ))}
                        </div>
                    </>
                )}
                <div className="text-sm text-slate-400">
                    Chapter {currentIndex + 1} / {CHAPTERS.length}
                </div>
            </div>

            <div className="flex items-center gap-3">
                <Link href={isFirst ? "#" : `${basePath}/${CHAPTERS[currentIndex - 1]?.id}`}
                    onClick={(e) => isFirst && e.preventDefault()} // JSでクリックを完全防止
                    title={isFirst ? "前のセクションはありません" : ""}
                    className={`px-3 py-1 text-sm rounded-lg border border-slate-800 
                        ${isFirst
                            ? "opacity-30 cursor-not-allowed"
                            : "hover:bg-slate-800"
                        }`}
                >戻る</Link>
                <Link href={isLast ? "#" : `${basePath}/${CHAPTERS[currentIndex + 1]?.id}`}
                    onClick={(e) => isLast && e.preventDefault()} // JSでクリックを完全防止
                    title={isLast ? "次のセクションはありません" : ""}
                    className={`px-3 py-1 text-sm rounded-lg border 
                        ${isLast
                            ? "border-slate-800 opacity-30 cursor-not-allowed"
                            : isNextHighlighted
                                ? "border-blue-400 bg-blue-600 text-white font-semibold ring-4 ring-blue-400/50 animate-pulse motion-reduce:animate-none hover:bg-blue-500"
                                : "border-slate-800 hover:bg-slate-800"
                        }`}
                >次へ</Link>
            </div>
        </header>
    );
}
