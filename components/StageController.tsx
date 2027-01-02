"use client";
/*
用語整理
chapter: 学習項目で2025.03.05時点ではfundamentals, image-generation, llmがある。
stage: 1つのchapter内での学習単位であり、例えば、fundamentalsには(1)手動で重みを調整、(2)プログラムで重みを調整などがある。
quiz: stageごとに用意されるクイズである。quizに正解できなくても次のstageやchapterに移動できる。
guide: stageごとに用意される画面説明である。guideを見ながら画面を操作し、quizに回答することを想定している。
tutorial: chapter全体のユーザへの指令文、stageごとのquiz, guideをまとめたもの。
*/
import { useRef, forwardRef, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import Swal from 'sweetalert2';
import { driver, type Config, type Popover } from "driver.js";
import "driver.js/dist/driver.css";
import Confetti from '@/components/Confetti';
import UnreadBadge from "@/lib/UnreadBadge";
import { CHAPTERS, CHAPTER_CLEARED_EVENT } from "@/constants/chapters";

// 画面説明のための情報
export type Guide = {
    element: Element | string | (() => Element);
    popover: Popover;
}[];

// クイズのための情報
export type Quiz = {
    title: string,
    problems: {
        question: string,
        choices: string[],
        correctIndex: number | number[],
    }[],
};

// クイズの回答結果
export type QuizResponse = {
    isAllCorrect: boolean,
};

// クイズの回答結果を渡すためのコールバック関数
export type QuizResponseCallback = (result: QuizResponse) => void;

// チュートリアルの構成、このデータを受け取ってStage管理を行う
export type Tutorial = {
    stages: { description: string, quiz: Quiz, guide: Guide }[];
    checkElements?: { [checkerName: string]: () => boolean };
};

// StageControllerのProps
interface StageControllerProps {
    tutorial: Tutorial;
    quizPanelRef?: React.RefObject<HTMLDivElement | null>;
    onStartQuiz?: () => void;
}
// 親コンポーネントからStageControllerを操作するためのハンドル
export interface StageControllerHandle {
    // 未使用
}
// 未読バッチの表示状態
interface BadgeState {
    guide: boolean;
    quiz: boolean;
}

// クイズ1つの回答状態
interface QuizStatus {
    selectedAnswer: number[];
    status: 'unanswered' | 'submitted' | 'incorrect' | 'correct';
    incorrectCount: number;
    inputType: 'radio' | 'checkbox';
}

// StageControllerPanelカスタムタグ
const StageControllerPanel = forwardRef<StageControllerHandle, StageControllerProps>(({ tutorial, quizPanelRef, onStartQuiz }, ref) => {
    console.log("StageControllerPanel");
    const pathname = usePathname();
    const missionDescriptionRef = useRef<HTMLSpanElement>(null);
    const stagePanelRef = useRef<HTMLSpanElement>(null);
    const stageButtonRef = useRef<HTMLButtonElement[]>([]);
    const quizProblemRefs = useRef<(HTMLDivElement | null)[]>([]);
    const newStageNoticeRef = useRef<ReturnType<typeof driver> | null>(null);
    const shouldNoticeNewStageRef = useRef(false);
    const [showConfetti, setShowConfetti] = useState(false);
    const [confettiKey, setConfettiKey] = useState(0);

    function startConfetti() {
        setShowConfetti(true);
        setConfettiKey(prev => prev + 1);
    }

    function getCurrentStageIndex(): number {
        if (typeof window === 'undefined') return -1;
        return Number(localStorage.getItem(getStorageKey('stage')) ?? 0);
    }
    function getBadgeStatuses(): BadgeState[] {
        if (typeof window === 'undefined') return [];
        const value = localStorage.getItem(getStorageKey('badge'));
        if (value === null) {
            return tutorial.stages.map(() => ({ guide: false, quiz: false }))
        }
        return JSON.parse(value);
    }

    const [currentStageIndex, setCurrentStageIndex] = useState<number>(getCurrentStageIndex());
    const [badgeState, setBadgeState] = useState<BadgeState[]>(getBadgeStatuses());
    const [quizStatuses, setQuizStatuses] = useState<QuizStatus[]>(() => getQuizStatuses(currentStageIndex));
    // 直前の回答チェックの結果。checkCountは、同じ結果が続いても表示を更新するために使用する。
    const [checkResult, setCheckResult] = useState<{ correctCount: number, checkCount: number } | null>(null);
    const isAllCorrect = quizStatuses.length > 0 && quizStatuses.every((s) => s.status === 'correct');
    const isLastStage = currentStageIndex === tutorial.stages.length - 1;

    function changeStage(stageIndex: number) {
        setCurrentStageIndex(stageIndex);
        setQuizStatuses(getQuizStatuses(stageIndex));
        setCheckResult(null);
        quizPanelRef?.current?.scrollTo({ top: 0 });
    }

    function getStorageKey(type: 'badge' | 'stage' | 'quiz_statuses', stageIndex?: number) {
        return `tutorial_${type}_${pathname}${stageIndex !== undefined ? `_${stageIndex}` : ''}`;
    }

    function saveStateToStorage(newBadgeState: BadgeState[], newStageIndex: number) {
        if (typeof window === 'undefined') return;
        localStorage.setItem(getStorageKey('badge'), JSON.stringify(newBadgeState));
        localStorage.setItem(getStorageKey('stage'), newStageIndex.toString());
    }
    function saveQuizStatuses(stageIndex: number, statuses: QuizStatus[]) {
        if (typeof window === 'undefined') return;
        localStorage.setItem(getStorageKey('quiz_statuses', stageIndex), JSON.stringify(statuses));
    }
    function getQuizStatuses(stageIndex: number): QuizStatus[] {
        if (typeof window === 'undefined') return [];
        const item = localStorage.getItem(getStorageKey('quiz_statuses', stageIndex));
        return item ? JSON.parse(item) : tutorial.stages[stageIndex].quiz.problems.map((problem) => ({
            selectedAnswer: [],
            status: 'unanswered',
            incorrectCount: 0,
            inputType: Array.isArray(problem.correctIndex) ? 'checkbox' : 'radio'
        }));
    }
    function clearQuizStatuses() {
        if (typeof window === 'undefined') return;
        tutorial.stages.forEach((_, i) => {
            localStorage.removeItem(getStorageKey('quiz_statuses', i));
        });
    }

    function syncBadgeState(stageIndex: number, currentBadgeState: BadgeState[]) {
        const state = currentBadgeState[stageIndex];
        if (state.guide) UnreadBadge.detach('#start-guide');
        else UnreadBadge.attach('#start-guide', { autoRemove: false });
        if (state.quiz) UnreadBadge.detach('#start-quiz');
        else UnreadBadge.attach('#start-quiz', { autoRemove: false });
    }

    function markAsBadgeState(stageIndex: number, key: keyof BadgeState) {
        setBadgeState(prev => {
            prev[stageIndex][key] = true;
            saveStateToStorage(prev, currentStageIndex);
            syncBadgeState(stageIndex, prev);
            return prev;
        })
    }

    function drawStagePanel(stageIndex: number) {
        if (missionDescriptionRef.current && stageIndex < tutorial.stages.length) {
            missionDescriptionRef.current.innerText = tutorial.stages[stageIndex].description;
        }
        if (stagePanelRef.current && stageButtonRef.current) {
            if (stageButtonRef.current.length === 0) {
                stageButtonRef.current = tutorial.stages.map((_, i) => {
                    const btn = document.createElement("button");
                    btn.innerText = (i + 1).toString();
                    btn.onclick = () => {
                        changeStage(i);
                    };
                    stagePanelRef.current!.appendChild(btn);
                    return btn;
                });
            }
            stageButtonRef.current.forEach((e, i) => {
                const isActive = i === stageIndex;
                const isCompleted = i < stageIndex;
                const baseClass = "px-3 py-0.5 mx-0.5 rounded border transition-colors cursor-pointer text-xs font-bold";
                const stateClass = isActive
                    ? "bg-blue-600 border-blue-400 text-white shadow-sm"
                    : isCompleted
                        ? "bg-slate-800 border-slate-700 text-gray-400 hover:bg-slate-700"
                        : "bg-transparent border-slate-800 text-gray-600 hover:border-slate-700";
                e.className = `${baseClass} ${stateClass}`;
            })
        }
    }

    // 次の課題に移動した直後に、説明が新しくなったことを知らせる
    function noticeNewStage() {
        const notice = driver();
        newStageNoticeRef.current = notice;
        notice.highlight({
            element: '#start-guide',
            popover: {
                title: '新しい課題になりました',
                description: 'まず説明を見てみましょう。',
                showButtons: ['previous', 'next'],
                prevBtnText: 'あとで',
                nextBtnText: '説明を見る',
                onPrevClick: () => notice.destroy(),
                onNextClick: () => handleStartGuide(),
            },
        });
    }

    function handleStartGuide() {
        newStageNoticeRef.current?.destroy();
        newStageNoticeRef.current = null;
        markAsBadgeState(currentStageIndex, 'guide');
        const driverObj = driver({
            steps: tutorial.stages[currentStageIndex].guide,
            onHighlightStarted: (element) => {
                // driver.jsはパネル内のスクロールで隠れた要素を表示しないため、隠れている場合はパネルの中央に移動する
                const panel = element?.parentElement?.closest('.overflow-y-auto');
                if (!element || !panel) return;
                const e = element.getBoundingClientRect();
                const p = panel.getBoundingClientRect();
                if (e.top < p.top || e.bottom > p.bottom) {
                    panel.scrollTop += (e.top + e.bottom) / 2 - (p.top + p.bottom) / 2;
                }
            },
        });
        driverObj.drive();
    }

    function handleReset() {
        Swal.fire({
            title: '進捗をリセットしますか？',
            text: '現在のチュートリアルの進行状況（ガイド閲覧、クイズクリア）が初期化されます。',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#475569',
            confirmButtonText: 'リセットする',
            cancelButtonText: 'キャンセル'
        }).then((result) => {
            if (result.isConfirmed) {
                localStorage.removeItem(getStorageKey('badge'));
                localStorage.removeItem(getStorageKey('stage'));
                clearQuizStatuses();
                window.location.reload();
            }
        });
    }

    function updateQuizStatuses(statuses: QuizStatus[]) {
        setQuizStatuses(statuses);
        saveQuizStatuses(currentStageIndex, statuses);
    }

    // 回答を変更した問題は未チェックに戻す（間違いの赤色も消える）
    function handleQuizAnswerChange(problemIndex: number, choiceIndex: number, checked: boolean) {
        updateQuizStatuses(quizStatuses.map((s, i) => {
            if (i !== problemIndex) return s;
            const isMultiple = Array.isArray(tutorial.stages[currentStageIndex].quiz.problems[i].correctIndex);
            const others = isMultiple ? s.selectedAnswer.filter(e => e !== choiceIndex) : [];
            const selectedAnswer = (checked ? [...others, choiceIndex] : others).sort((a, b) => a - b);
            return { ...s, selectedAnswer, status: 'submitted' };
        }));
    }

    function handleCheckQuiz() {
        const eq = (a: number[], b: number[]): boolean => a.length === b.length && a.every((e, i) => e === b[i]);
        const newStatuses = tutorial.stages[currentStageIndex].quiz.problems.map(({ correctIndex }, i): QuizStatus => {
            const s = quizStatuses[i];
            return eq(s.selectedAnswer, Array.isArray(correctIndex) ? correctIndex : [correctIndex])
                ? { ...s, status: 'correct' }
                : { ...s, status: 'incorrect', incorrectCount: s.incorrectCount + 1 };
        });
        updateQuizStatuses(newStatuses);
        const correctCount = newStatuses.filter(s => s.status === 'correct').length;
        setCheckResult(prev => ({ correctCount, checkCount: (prev?.checkCount ?? 0) + 1 }));

        if (correctCount === newStatuses.length) {
            markAsBadgeState(currentStageIndex, 'quiz');
            startConfetti();
            return;
        }
        // 続けて間違えた場合でもチェックしたことが伝わるように、間違えた問題を揺らす
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        newStatuses.forEach((s, i) => {
            if (s.status !== 'incorrect') return;
            quizProblemRefs.current[i]?.animate(
                [0, -6, 6, -4, 4, 0].map(x => ({ transform: `translateX(${x}px)` })),
                { duration: 400, easing: 'ease-in-out' }
            );
        });
    }

    function handleNextStage() {
        if (!isLastStage) {
            shouldNoticeNewStageRef.current = true;
            changeStage(currentStageIndex + 1);
            return;
        }
        const isLastChapter = pathname.split('/').pop() === CHAPTERS[CHAPTERS.length - 1].id;
        Swal.fire({
            title: 'すべての課題をクリアしました。',
            text: isLastChapter ? 'これで、すべての章が終わりました。お疲れさまでした。' : '右上の「次へ」を押して、次の画面に進んでください。',
            icon: 'success',
            confirmButtonColor: '#3b82f6',
            confirmButtonText: 'OK'
        }).then(() => {
            if (!isLastChapter) window.dispatchEvent(new Event(CHAPTER_CLEARED_EVENT));
        });
    }

    useEffect(() => {
        saveStateToStorage(badgeState, currentStageIndex);
        drawStagePanel(currentStageIndex);
        syncBadgeState(currentStageIndex, badgeState);
        if (shouldNoticeNewStageRef.current) {
            shouldNoticeNewStageRef.current = false;
            // 説明をすでに見ている課題では知らせない
            if (!badgeState[currentStageIndex].guide) noticeNewStage();
        }
    }, [currentStageIndex]);

    useEffect(() => {
        if (showConfetti) {
            const handleWindowClick = () => {
                setShowConfetti(false);
            };
            const timer = setTimeout(() => {
                window.addEventListener('click', handleWindowClick);
            }, 100);
            return () => {
                window.removeEventListener('click', handleWindowClick);
                clearTimeout(timer);
            };
        }
    }, [showConfetti]);

    const mainContent = (
        <section className="action-section flex justify-between items-center">
            {showConfetti && <Confetti key={confettiKey} />}
            <div className="flex gap-1 items-start">
                指令<span ref={missionDescriptionRef}></span>
                <button id="start-guide" onClick={handleStartGuide}
                    className="px-3 py-1 text-xs font-semibold bg-slate-800 border border-slate-600 rounded hover:bg-slate-700"
                >説明を見る</button>
                <button id="start-quiz" onClick={() => onStartQuiz?.()}
                    className="px-3 py-1 text-xs font-semibold bg-slate-800 border border-slate-600 rounded hover:bg-slate-700"
                >クイズに挑戦</button>
            </div>
            <div className="flex items-center">
                <span className="text-sm font-medium">Stage:</span>
                <span ref={stagePanelRef} className="inline-flex items-center p-1 rounded-md border border-slate-800 ml-2"></span>
                <button
                    onClick={handleReset}
                    className="ml-3 p-1 text-slate-500 hover:text-slate-300 transition-colors"
                    title="進捗をリセット"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                        <path d="M3 3v5h5" />
                    </svg>
                </button>
            </div>
        </section>
    );
    const portalContent = quizPanelRef?.current ? createPortal(
        <div className="flex flex-col relative">
            {/* Chromeの翻訳機能はテキストノードを置き換えるため、文字が変わる要素はkeyで作り直して表示を更新する */}
            <div className="sticky top-0 z-10 px-1 pb-1 bg-slate-900">
                <button
                    onClick={isAllCorrect ? handleNextStage : handleCheckQuiz}
                    className={`w-full px-3 py-2 text-sm font-semibold border rounded transition ${isAllCorrect
                        ? 'bg-blue-600 border-blue-400 text-white hover:bg-blue-500'
                        : 'bg-slate-800 border-slate-600 hover:bg-slate-700'}`}>
                    {isAllCorrect
                        ? (isLastStage ? <span key="finish">この章を終える</span> : <span key="next">次の課題へ</span>)
                        : <span key="check">回答チェック</span>}
                </button>
                <div role="status" className="text-center text-sm font-semibold">
                    {isAllCorrect
                        ? <p key="all-correct" className="mt-1 text-green-400">全問正解！</p>
                        : checkResult && <p key={checkResult.checkCount} className="mt-1 text-amber-300">
                            {`${quizStatuses.length}問中${checkResult.correctCount}問正解。あと${quizStatuses.length - checkResult.correctCount}問です`}
                        </p>}
                </div>
            </div>
            <fieldset disabled={isAllCorrect} className="flex flex-col gap-2 p-1 mt-1">
                {tutorial.stages[currentStageIndex].quiz.problems.map((problem, i) => {
                    const savedAns = quizStatuses[i].selectedAnswer;
                    const correctIndex = problem.correctIndex;
                    const choiceType = Array.isArray(correctIndex) ? "checkbox" : "radio";
                    return (
                        <div key={`${currentStageIndex}_${i}`} ref={(e) => { quizProblemRefs.current[i] = e }} className="flex flex-col bg-slate-800 p-2 rounded border border-slate-700">
                            <p className="my-2 font-medium text-sky-300 text-sm leading-relaxed">{tutorial.stages[currentStageIndex].quiz.problems[i].question}</p>
                            <div className={`${quizStatuses[i].status === 'incorrect' ? 'bg-red-900' : ''} flex flex-col gap-1.5 mt-1 mb-1`}>
                                {tutorial.stages[currentStageIndex].quiz.problems[i].choices.map((c, ci) => (
                                    <label key={ci} className="flex items-start gap-2 cursor-pointer">
                                        <input name={i.toString()} value={ci.toString()}
                                            className={"mt-1"}
                                            type={choiceType}
                                            checked={savedAns.includes(ci)}
                                            onChange={(e) => handleQuizAnswerChange(i, ci, e.target.checked)} />
                                        <span className={`text-sm ${!isAllCorrect ? 'text-slate-200'
                                            : savedAns.includes(ci) ? 'text-green-400 font-semibold' : 'text-slate-400'}`}>{c}</span>
                                    </label>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </fieldset>
        </div>,
        quizPanelRef?.current!) : null;

    return (<>{mainContent}{portalContent}</>);
});

StageControllerPanel.displayName = 'StageControllerPanel';
export default StageControllerPanel;