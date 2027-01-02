"use client";

import { useEffect, useRef, useState, forwardRef, useImperativeHandle } from 'react';
import { ReturnIcon } from "@/components/ReturnIcon";

type PredictionResult = { modelName: string, result: string } | string;
interface DatasetPanelProps {
    onDatasetChange: (dataset: Readonly<Dataset>) => void;
    onPredict: (input: string) => Promise<PredictionResult>;
    modelIcons: { [modelName: string]: string };
}
type DatasetType = "Homonym" | "Favorite";
const paddingToken = '<P>';

declare namespace tf {
    type Tensor2D = any;
    type Tensor1D = any;
    function tensor2d(data: number[][], shape?: [number, number], dtype?: string): Tensor2D;
    function tensor1d(data: number[], dtype?: string): Tensor1D;
}

export interface Dataset {
    name: string;
    setTf: (tf: any) => void;
    train_x: () => tf.Tensor2D;
    train_y: () => tf.Tensor1D;
    toTensor: (data: number[][]) => tf.Tensor2D;
    maxLen: number;
    vocab: { [key: string]: number };
    encode: (words: string[]) => number[];
    decode: (code: number) => string;
    test_patterns: string[][];
    train_patterns: string[][];
    tokenize: (input: string) => { tokens: number[], errorMessage?: string };
}

export type EvaluationResult = {
    correct_answer: string;
    predicted: string;
    test_pattern: string[];
    topKIndices: number[];
    topKValues: number[];
    attentionScores: number[][][]; // head, query, key
    weights: number[][]; // neuron+bias, vocab
}

export interface DatasetPanelHandle {
    updatePredictions: (resultSet: { modelName: string, results: EvaluationResult[] }) => void;
    clearPredictions: () => void;
}

function generateDatasets({ name, train_patterns, test_patterns }: { name: string, train_patterns: string[][], test_patterns: string[][] }): Dataset {
    const maxLen = Math.max(...train_patterns.map(e => e.length));
    const sortedWords = [...new Set(train_patterns.flat().filter(e => e !== paddingToken))].sort();
    const allWords: string[] = [paddingToken, ...sortedWords];
    const vocab: { [key: string]: number } = allWords.reduce((a, e, i) => ({ ...a, [e]: i }), {});

    function encode(words: string[]): number[] {
        const inputPad = new Array(maxLen - words.length - 1).fill(vocab[paddingToken]);
        return [...inputPad, ...words.map(w => vocab[w])];
    }
    function decode(code: number): string {
        return allWords[code];
    }
    function tokenize(input: string): { tokens: number[], errorMessage?: string } {
        const words = Object.keys(vocab).sort((a, b) => b.length - a.length);
        const chunks = input.trim().split(/\s+/).filter(Boolean);
        const ids: number[] = [];
        for (const chunk of chunks) {
            let rest = chunk;
            while (rest.length > 0) {
                let matchedWord: string | null = null;
                for (const w of words) {
                    if (rest.startsWith(w)) {
                        matchedWord = w;
                        break;
                    }
                }
                if (!matchedWord) {
                    return { tokens: [], errorMessage: `未知の語(${rest[0]})が含まれています` };
                }
                ids.push(vocab[matchedWord]);
                rest = rest.slice(matchedWord.length);
            }
        }
        return { tokens: Array(Math.max(0, maxLen - 1 - ids.length)).fill(0).concat(ids) };
    }

    const sequences: { inputSeq: number[], targetWord: number }[] = [];
    train_patterns.forEach(words => {
        const n = words.length;
        sequences.push({ inputSeq: encode(words.slice(0, n - 1)), targetWord: vocab[words[n - 1]] });
    });

    let train_x_backup: any = null;
    let train_y_backup: any = null;
    let tf_backup: any = null;
    return {
        name,
        setTf: (tf: any) => { if (tf_backup !== null) { train_x_backup = null; train_y_backup = null; } tf_backup = tf; },
        train_x: () => train_x_backup ?? (train_x_backup = tf_backup.tensor2d(sequences.map(e => e.inputSeq), [sequences.length, maxLen - 1], 'int32')),
        train_y: () => train_y_backup ?? (train_y_backup = tf_backup.tensor1d(sequences.map(e => e.targetWord), 'float32')),
        toTensor: (seq: any) => tf_backup.tensor2d(seq, [seq.length, maxLen - 1], 'int32'),
        maxLen, vocab, encode, decode, train_patterns, test_patterns, tokenize
    };
}

function generateFavoriteDatasets() {
    const objects = [["ポケモン", "ゲーム", "カレー"], ["大学"]];
    const subjects: [string, string[]][] = [["私は", ["好きです", "嫌いです"]], ["俺は", ["好きだ", "嫌いだ"]]];
    const test_patterns: string[][] = [];

    const choice = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];
    objects.forEach((objs, objs_i) => {
        const obj = choice(objs);
        subjects.forEach(sub => {
            // 順列
            test_patterns.push([sub[0], obj, sub[1][objs_i]]);

            // 逆順
            test_patterns.push([obj, sub[0], sub[1][objs_i]]);
        })
    })

    const train_patterns: string[][] = [];
    objects.map((o, i) => o.map(oi => [oi, i] as [string, number])).flat().forEach(([oi, i]) => {
        subjects.forEach(([sub, verbs]) => {
            train_patterns.push([paddingToken, sub, oi]);
            train_patterns.push([sub, oi, verbs[i]]);
        })
    });
    return generateDatasets({ name: "Favorite", train_patterns, test_patterns });
}
function generateHomonymDatasets() {
    const numSlots = 4; // ハシの前の語数
    const numDataPerType = 64; // 各パターンのデータ数

    const contextGroups = [
        ["道路", "車道", "歩道"],
        ["食事", "食卓", "食器"]
    ];
    const lastWord = "ハシ";
    const targetWords = ["わたる", "たべる", "不明"];
    const contextNoise = ["山", "空", "海", "音", "光", "英", "国", "県", "東", "西", "南", "北"];
    const noContextNoise = ["右", "左", "壱", "弐", "参", "四", "五", "六", "七", "八", "九", "十"];

    const train_patterns: string[][] = [];
    const test_patterns: string[][] = [];

    const shuffle = <T,>(array: T[]): T[] => [...array].sort(() => Math.random() - 0.5);
    const slotIndices: number[] = Array.from({ length: numSlots - 1 }, (_, i) => i + 1);

    // 1. 有効なコンテキストを含むデータの生成
    for (let i = 0; i < numDataPerType * contextGroups.length; i++) {
        const words = shuffle(contextNoise).slice(0, numSlots);
        const ctxIdx = i % contextGroups.length;
        words[shuffle(slotIndices)[0]] = contextGroups[ctxIdx][i % contextGroups[ctxIdx].length];
        train_patterns.push([...words, lastWord, targetWords[ctxIdx]]);
    }
    // 2. ノイズのみのデータの生成 (128個)
    for (let i = 0; i < numDataPerType; i++) {
        let words = shuffle([...contextNoise, ...noContextNoise]).slice(0, numSlots);
        // 説明のために間に入れる
        train_patterns.splice(i * 3 + 2, 0, [...words, lastWord, targetWords[targetWords.length - 1]]);
        // train_patterns.push([...words, lastWord, targetWords[targetWords.length - 1]]);
    }

    // contextGroupsにある語を持つレコードを見つける
    const findAndExtract = (hasG0: boolean, hasG1: boolean, index = 0): string[] | null => {
        const results = train_patterns.filter(words => {
            const containsG0 = words.some(w => contextGroups[0].includes(w));
            const containsG1 = words.some(w => contextGroups[1].includes(w));
            return containsG0 === hasG0 && containsG1 === hasG1;
        });
        return results[index];
    };

    // noContextNoiseからテストデータを作成
    [...Array(3).keys()].forEach(i => {
        const words = shuffle(noContextNoise).slice(0, numSlots);
        const ctxIdx = i % contextGroups.length;
        words[Math.floor(Math.random() * numSlots)] = contextGroups[ctxIdx][Math.floor(Math.random() * contextGroups[ctxIdx].length)];
        test_patterns.push([...words, lastWord, targetWords[ctxIdx]]);
    });

    // 1語目にコンテキストを入れる
    [...Array(1).keys()].map(i => findAndExtract(i % 2 === 0, i % 2 === 1)).filter(e => e !== null).forEach(seq => {
        test_patterns.push([...seq.slice(0, numSlots + 1), seq[numSlots + 1]]);

        const ctxWord: string | undefined = seq.find(e => contextGroups.flat().includes(e))
        const ctxIdx = seq.indexOf(ctxWord!)
        const tagIdx = 0;
        [seq[tagIdx], seq[ctxIdx]] = [seq[ctxIdx], seq[tagIdx]];
        test_patterns.push([...seq.slice(0, numSlots + 1), seq[numSlots + 1]]);
    });

    return generateDatasets({ name: "Homonym", train_patterns, test_patterns })
}

function getDatasetHeader(col: string[], i: number) {
    if (i === col.length - 1) return <>期待される<br />出力</>; // 表の幅を抑えるために折り返す
    return `入力${i + 1}`;
}

const DatasetPanel = forwardRef<DatasetPanelHandle, DatasetPanelProps>(({ onDatasetChange, onPredict, modelIcons }, ref) => {
    const datasetRef = useRef<Dataset | null>(null);
    const predictionInputRef = useRef<HTMLInputElement | null>(null);
    const [selected, setSelected] = useState<DatasetType>("Favorite");
    const [predictResults, setPredictResults] = useState<PredictionResult>("");
    // モデルごとのテストデータの予測結果。実行したモデルだけがキーとして入る。
    const [evaluations, setEvaluations] = useState<{ [modelName: string]: EvaluationResult[] }>({});
    const evaluatedModelNames = Object.keys(modelIcons).filter(modelName => evaluations[modelName]);

    function clearPredictions() {
        setEvaluations({});
    }
    async function handlePredict() {
        if (predictionInputRef.current) {
            if (predictionInputRef.current.value.trim().length === 0) {
                predictionInputRef.current.focus();
                return;
            }
            setPredictResults("");
            const result = await onPredict(predictionInputRef.current.value.trim());
            if (typeof result === "string" && result.includes("not found")) {
                setPredictResults("AIの学習を完了させると予測できます");
            } else {
                setPredictResults(result);
            }
        }
    }

    useImperativeHandle(ref, () => ({
        updatePredictions: (resultSet: { modelName: string, results: EvaluationResult[] }) => {
            // 学習中にデータセットが変更された場合、変更前のデータセットの結果は表示しない
            const testPatterns = datasetRef.current?.test_patterns;
            const isCurrentDataset = testPatterns?.length === resultSet.results.length &&
                resultSet.results.every((result, i) => result.test_pattern.join() === testPatterns[i].slice(0, -1).join());
            if (!isCurrentDataset) return;
            setEvaluations(prev => ({ ...prev, [resultSet.modelName]: resultSet.results }));
        },
        clearPredictions
    }));

    useEffect(() => {
        // generateFavoriteDatasets, generateHomonymDatasets
        clearPredictions();
        datasetRef.current = selected === "Homonym" ? generateHomonymDatasets() : generateFavoriteDatasets();
        onDatasetChange(datasetRef.current);
        setPredictResults("");
    }, [selected]);

    return (
        <div className="bg-inherit">
            <div className="flex flex-row items-center gap-2 bg-inherit">
                <div className="font-semibold">データセットと予測結果</div>

                <div className="bg-inherit">
                    <label htmlFor="dataSelect">データセットの選択:</label>
                    <select className="border border-slate-500 bg-inherit" id="dataSelect" value={selected} onChange={(e) => setSelected(e.target.value as DatasetType)}>
                        <option value="Favorite">好き嫌いデータ</option>
                        <option value="Homonym">同音異義語データ</option>
                    </select>
                </div>
            </div>

            <div className="prediction-container flex flex-row">
                <div className="prediction-input-container">
                    <label>入力</label><input className="prediction-input w-28 px-0.5 border border-slate-500" type="text" ref={predictionInputRef} onKeyDown={e => { if (e.key === 'Enter') handlePredict() }} />
                    <button
                        onClick={handlePredict}
                        className="mx-1 p-1 text-slate-500 hover:text-slate-300 transition-colors"
                        title="次の文字を予測する">
                        <ReturnIcon />
                    </button>
                </div>
                <span className="prediction-results">{typeof predictResults === "string" ? predictResults :
                    Object.entries(predictResults).map(([modelName, result]) => `${modelIcons[modelName.match(/(.*)\(.*\)/)?.[1] ?? ""]}${result}`).join(" ")}</span>
            </div>

            <style jsx>{`
                table {
                    border: 2px solid rgb(140 140 140);
                    border-collapse: collapse;
                }
                
                th, td {
                    border: 1px solid rgb(140 140 140);
                    padding: 4px;
                }
            `}</style>
            {/* 予測結果の列が増えても幅に収まるように縦に並べる。行数の多い学習データは下に置く */}
            <div className="flex flex-col text-xs gap-2">
                <div>
                    <div className="test-data-label">テストデータ</div>
                    <table className="test-data inner-table">
                        <thead>
                            <tr>
                                {datasetRef.current?.test_patterns[0].map((_, i) => (
                                    <th key={i} rowSpan={2}>{getDatasetHeader(datasetRef.current?.test_patterns[0]!, i)}</th>
                                ))}
                                {evaluatedModelNames.length === 0 ? <th rowSpan={2}>予測結果</th> :
                                    <th colSpan={evaluatedModelNames.length}>予測結果</th>}
                            </tr>
                            <tr>
                                {evaluatedModelNames.map(modelName => (
                                    <th key={modelName} className="whitespace-nowrap">{modelName} {modelIcons[modelName]}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {datasetRef.current?.test_patterns.map((row, i) => (
                                <tr key={i} className={`test-data-row-${i}`}>
                                    {row.map((cell, j) => <td key={j}>{cell}</td>)}
                                    {evaluatedModelNames.length === 0 && <td></td>}
                                    {evaluatedModelNames.map(modelName => {
                                        const { predicted, correct_answer } = evaluations[modelName][i];
                                        return (
                                            <td key={modelName} className="whitespace-nowrap"
                                                style={{ color: predicted === correct_answer ? "#16a34a" : "#b91c1cbf", minWidth: "calc(4em + 10px)" }}>
                                                {predicted}
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                        {evaluatedModelNames.length > 0 && (
                            <tfoot>
                                <tr className="test-data-score font-bold">
                                    <td colSpan={datasetRef.current?.test_patterns[0].length} className="text-right">正解数</td>
                                    {evaluatedModelNames.map(modelName => (
                                        <td key={modelName}>
                                            {evaluations[modelName].filter(e => e.predicted === e.correct_answer).length}/{evaluations[modelName].length}
                                        </td>
                                    ))}
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
                <div>
                    <div className="training-data-label">学習データ</div>
                    <table className="training-data inner-table">
                        <thead>
                            <tr>
                                {datasetRef.current?.train_patterns[0].map((_, i) => (
                                    <th key={i}>{getDatasetHeader(datasetRef.current?.train_patterns[0]!, i)}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {datasetRef.current?.train_patterns.map((row, i) => (
                                <tr key={i} className={`training-data-row-${i}`}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div >
    );
});

DatasetPanel.displayName = 'DatasetPanel';
export default DatasetPanel;
