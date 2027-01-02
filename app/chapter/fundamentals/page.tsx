"use client"
import { useEffect, useState, useRef } from "react";
import { Chart, ChartConfiguration } from 'chart.js/auto';
import JsEditor, { type JsEditorHandle } from "@/components/JsEditor";
import NeuralNetGraph from "@/app/chapter/fundamentals/components/NeuralNetGraph";
import { useDoubleResizer } from '@/lib/hooks/useDoubleResizer';
import { type Tutorial } from "@/components/StageController";
import StageControllerPanel from "@/components/StageController";
import EditorToggleButtons from "@/components/EditorToggleButtons";
import { useTranslation } from "@/components/TranslationProvider";


const tutorial: Tutorial = {
  stages: [
    {
      description: "パラメータを変更して、ネットワーク出力が教師データを通るようにする",
      guide: [
        {
          element: "#parameter-control", popover: {
            title: "操作パネル（左上）",
            description: "スライダーを動かすとグラフが動きます。"
          }
        },
        {
          element: "#graph-area-top", popover: {
            title: "個別のグラフ（右上）",
            description: "動くグラフの1つは、この個別グラフです。"
          }
        },
        {
          element: "#graph-area-bottom", popover: {
            title: "合成グラフ（右下）",
            description: "さらに個別グラフの足し合わせによる合成グラフも動きます。"
          }
        },
        {
          element: "#graph-area-bottom", popover: {
            title: "課題",
            description: "まず、緑の線がすべての黄色を通るよう調整してみましょう。"
          }
        },
        {
          element: "#target-select", popover: {
            title: "教師データ",
            description: "また、黄色の点（教師データ）は4種類あり、変更することができます。"
          }
        },
        { element: () => ((document.querySelector('#quiz-container') as HTMLElement)?.offsetParent && document.querySelector('#quiz-container'))! || document.querySelector('#start-quiz')!, popover: { title: 'クイズ', description: '色々と試してから、クイズに挑戦してみてください！' } },
      ],
      quiz: {
        title: "問題", problems: [
          { question: "リセットボタンを押した後、重みw1だけを変更してみてください。個別グラフはどのように変化しますか？（グラフ1でもグラフ2でも同じ動きをします）", choices: ["左右にスライドする", "S字カーブの曲がり方が変わる（マイナスで逆になる）", "グラフが上下に伸び縮みする（マイナスで逆になる）"], correctIndex: 1 },
          { question: "リセットボタンを押した後、バイアスbだけを変更してみてください。個別グラフはどのように変化しますか？", choices: ["左右にスライドする", "S字カーブの曲がり方が変わる（マイナスで逆になる）", "グラフが上下に伸び縮みする（マイナスで逆になる）"], correctIndex: 0 },
          { question: "リセットボタンを押した後、重みw2だけを変更してみてください。個別グラフはどのように変化しますか？", choices: ["左右にスライドする", "S字カーブの曲がり方が変わる（マイナスで逆になる）", "グラフが上下に伸び縮みする（マイナスで逆になる）"], correctIndex: 2 },
          { question: "右下のネットワーク出力のグラフ(G1+G2)は何を表しているのでしょうか？", choices: ["2つの個別グラフ(G1,G2)の同じxの位置にあるyの値を足し合わせたグラフ", "2つの個別グラフ(G1,G2)の同じxの位置にあるyの値を掛け合わせたグラフ", "2つの個別グラフ(G1,G2)の重なっている部分を抽出したグラフ"], correctIndex: 0 },
          { question: "教師データが「原点を通る直線」のとき、個別グラフを調整してすべての教師データに重ねることはできますか？", choices: ["可能である（パラメータを適切に選べば直線として近似できる）", "不可能である（S字グラフの組み合わせでは直線は近似できない）"], correctIndex: 0 },
          { question: "教師データが「折れ線」のとき、個別グラフが1つだけのときにはすべての点を通ることができません。その理由として正しいものは？", choices: ["折れ線には上がる部分と下がる部分があるが、個別グラフは単調な動き（上がるだけ、または下がるだけ）しかできないから", "必ず原点(x=0, y=0)を通るため、折れ線を表現できないから"], correctIndex: 0 },
          { question: "教師データが原点を通らない場合、バイアスを0に固定すると、すべての点を通ることができません。その理由として正しいものは？", choices: ["バイアスが0の場合、折れ線を表現することができないため、原点を通らないグラフを表現できない", "バイアスが0の場合、ネットワーク出力は必ず原点(x=0,y=0)を通るため、原点を通らないグラフを表現できない"], correctIndex: 1 },
          { question: "ニューラルネットワークの構造で、ニューロン（ノード）を1つ増やして計3個にすると、画面上のグラフはどう変わりますか？", choices: ["グラフ1のパラメータが1つ増える", "グラフ2のパラメータが1つ増える", "個別のグラフが1つ増える", "ネットワーク出力のグラフが1つ増える"], correctIndex: 2 },
        ]
      },
    },
    {
      description: "パラメータ設定をAIにやってもらう",
      guide: [
        {
          element: '#programming-mode-toggle', popover: {
            title: 'プログラムモードへの変更',
            description: 'ここを押してプログラムを表示してください。',
            onNextClick: (element, step, options) => {
              if (!document.getElementById("ai-learning-start")) {
                if (options.state.popover) {
                  const curText = options.state.popover.description.textContent;
                  options.state.popover.description.textContent = curText.includes("進めません") ?
                    "プログラムのボタンを押してみてください。" : "プログラムのボタンを押さないと進めません。";
                }
              } else {
                options.driver.moveNext()
              }
            }
          }
        },
        {
          element: '.editor_panel', popover: {
            title: 'プログラムの編集',
            description: 'プログラムは編集することができます。'
          }
        },
        {
          element: '#ai-learning-start', popover: {
            title: 'AIが学習を開始する',
            description: 'ここを押してAIの学習を開始してください。'
          }
        },
        {
          element: '#mse-value', popover: {
            title: '学習の評価',
            description: '誤差が0に近づくと学習が成功し、ここが緑色に変わります。'
          }
        },
      ],
      quiz: {
        title: "問題", problems: [
          { question: "configという変数によってニューラルネットワークの構造を決定しています。最初に表示されているプログラムでニューロン数はいくつでしょうか？", choices: ["0", "1", "2", "3"], correctIndex: 2 },
          { question: "バイアスは使用していますか？", choices: ["使用している", "使用していない"], correctIndex: 0 },
          { question: "教師データを「原点を通る直線」としたとき、ニューロン数2、バイアスありで学習を繰り返すと、成功することが多いでしょうか？", choices: ["成功することが多い", "失敗することが多い"], correctIndex: 0 },
          {
            question: "学習が必ず失敗するパターンをすべて選んでください。", choices: [
              "原点通る直線, ニューロン数1, バイアスなし",
              "原点通る折れ線, ニューロン数1, バイアスあり",
              "原点通らない直線, ニューロン数2, バイアスなし",
              "原点通らない折れ線, ニューロン数2, バイアスなし",
            ], correctIndex: [1, 2, 3]
          },
          {
            question: "ニューロン数2、バイアスありで 原点を通る折れ線 は理論的には学習可能です。しかし実際に実行してみると、まれに失敗することがあります。その理由として妥当なものをすべて選んでください。", choices: [
              "2つのニューロンが同じ方向（両方とも右上がり、または右下がり）に学習してしまい、折れ線を表現できないことがあるから",
              "学習率が小さいため、計算結果が途中で四捨五入されてしまうから",
              "入力データの順番が、常に小さい順に並んでいないから",
              "学習回数(epochs)が足りないから"
            ], correctIndex: [0, 3]
          },
        ]
      },
    },
  ]
}

// グラフ描画の設定
const DATA_POINTS = 300;
// プロットする散布図データ（教師データセット）
const TARGET_POINT_DATASETS: Record<string, [number, number][]> = {
  原点通る直線: [[-1, -1], [0, 0], [1, 1], [2, 2]],
  原点通る折れ線: [[-1, -2], [0, 0], [1, 2], [2, 1]],
  原点通らない直線: [[-1, -2], [0, -1], [1, 0], [2, 1]],
  原点通らない折れ線: [[-1, -3], [0, -1], [1, 1], [2, 0]],
};
// 教師データ選択ドロップダウンのID
const TARGET_SELECT_ID = 'target-select';

// グラフデータ生成のためのX座標データ
function generateXData(X_MIN: number, X_MAX: number): number[] {
  const xData = [];
  const step = (X_MAX - X_MIN) / DATA_POINTS;
  for (let i = 0; i < DATA_POINTS; i++) {
    xData.push(X_MIN + i * step);
  }
  return xData;
}

// 活性化関数の定義: y = w_out * tanh(w_in * x + b)
function activation(x: number, w_in: number, b: number, w_out: number) {
  return w_out * Math.tanh(w_in * x + b);
}

// Y軸データを計算 (X軸データも依存するため引数に追加)
function generateYData(weights: Record<string, number>, xData: number[]): {
  y0Data: number[],
  y1Data: number[],
  ySumData: { x: number, y: number }[]
} {
  // y = w2 * tanh(w1 * x + b) を計算
  const y0Data = xData.map(x => activation(x, weights.wIn0, weights.b0, weights.wOut0));
  const y1Data = xData.map(x => activation(x, weights.wIn1, weights.b1, weights.wOut1));

  // 合成グラフ (y1 + y2)
  const ySumData = y0Data.map((y0, i) => y0 + y1Data[i]);

  // Chart.jsはX軸をラベルとして扱えないため、X-Yペアの形式に変換
  const ySumChartData = xData.map((x, i) => ({ x: x, y: ySumData[i] }));

  return { y0Data, y1Data, ySumData: ySumChartData };
}

// Chart.jsの共通設定を取得する関数（範囲設定を動的に反映）
function getCommonChartOptions(range: Record<string, number>): ChartConfiguration['options'] {
  return {
    animation: false,
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      x: {
        type: 'linear',
        position: 'bottom',
        min: range.X_MIN,
        max: range.X_MAX,
        title: { display: true, text: 'x', color: '#cbd5e1' },
        // X軸のティックを調整（0.1単位で表示）
        ticks: { callback: (val: string | number) => Number(val).toFixed(1), color: '#cbd5e1' },
        grid: { color: 'rgba(148, 163, 184, 0.25)' }
      },
      y: {
        min: range.Y_MIN,
        max: range.Y_MAX,
        title: { display: true, text: 'y', color: '#cbd5e1' },
        ticks: { color: '#cbd5e1' },
        grid: { color: 'rgba(148, 163, 184, 0.25)' }
      }
    },
    plugins: {
      legend: { display: true, labels: { color: '#e2e8f0' } },
      tooltip: { enabled: false }
    },
    elements: {
      point: { radius: 0 }
    }
  };
}


// 合成グラフと教師データの平均二乗誤差（MSE）を計算
function calculateMSE(currentScatterPoints: Record<string, number>[], weights: Record<string, number>) {

  if (!currentScatterPoints.length) return 0;

  const totalSquaredError = currentScatterPoints.reduce((acc, point) => {
    const predicted = activation(point.x, weights.wIn0, weights.b0, weights.wOut0)
      + activation(point.x, weights.wIn1, weights.b1, weights.wOut1);
    const diff = predicted - point.y;
    return acc + diff * diff;
  }, 0);

  return totalSquaredError / currentScatterPoints.length;
}

function updateMSEDisplay(currentScatterPoints: Record<string, number>[], weights: Record<string, number>) {
  const mseElement = document.getElementById('mse-value');
  if (!mseElement) return;
  const mse = calculateMSE(currentScatterPoints, weights);
  mseElement.textContent = mse.toFixed(4);

  // 学習するデータは折れ線の場合にはy軸の幅が 2 , 直線では 3 あります。
  // その小さい方の 5% の誤差を許容すると仮定すると 損失関数である mse(平均二乗誤差)は、(2 * 0.05)^2 = 0.01となります。
  // そこで、今回は 0.01 よりも平均二乗誤差が小さい場合には学習できた、としています。
  if (mse < 0.01) {
    mseElement.classList.add('text-green-600');
  } else {
    mseElement.classList.remove('text-green-600');
  }
}

function updateChartScales(individualChart: Chart, sumChart: Chart, range: Record<string, number>) {
  // 範囲の更新 (両方のグラフに適用)
  const updateScales = (chart: Chart) => {
    chart.options.scales!.x!.min = range.X_MIN;
    chart.options.scales!.x!.max = range.X_MAX;
    chart.options.scales!.y!.min = range.Y_MIN;
    chart.options.scales!.y!.max = range.Y_MAX;
  };

  updateScales(individualChart);
  updateScales(sumChart);
}

// グラフ全体を更新する関数
function updateCharts(individualChart: Chart, sumChart: Chart, weights: Record<string, number>, range: Record<string, number>, currentScatterPoints: Record<string, number>[]) {
  const xData: number[] = generateXData(range.X_MIN, range.X_MAX);
  const { y0Data, y1Data, ySumData } = generateYData(weights, xData);

  // Individual Chart (Line Chart): labelsとy-value配列で更新
  individualChart.data.labels = xData.map(x => x.toFixed(2));
  individualChart.data.datasets[0].data = y0Data;
  individualChart.data.datasets[1].data = y1Data;

  // Sum Chart (Line + Scatter): x-yペアで更新
  sumChart.data.datasets[0].data = ySumData;
  // Scatterデータ (教師データ) は currentScatterPoints を参照しているため、別途更新する必要はない

  // グラフを更新
  individualChart.update();
  sumChart.update();

  updateMSEDisplay(currentScatterPoints, weights);
}

const MAIN_SCRIPT_NAME = 'main.js';
const SCRIPT_BASE_PATH = '/chapter/fundamentals/';

export default function Home() {
  console.log("HOME")
  const translated = useTranslation();

  // 教師データ
  const trainingDataTypeRef = useRef<HTMLSelectElement>(null);
  const currentScatterPoints = useRef<{ x: number; y: number }[]>(null);
  function onChangeScatterPoints(datatype: string) {
    currentScatterPoints.current = TARGET_POINT_DATASETS[datatype].map(p => ({ x: p[0], y: p[1] }));
    updateCharts(individualChart.current!, sumChart.current!, weights.current, getRangeParams(), currentScatterPoints.current);
    sumChart.current!.data.datasets[1].data = currentScatterPoints.current;
    sumChart.current!.update();
    updateMSEDisplay(currentScatterPoints.current, weights.current);
  }
  function getCurrentTrainingData(): [number, number][] {
    return TARGET_POINT_DATASETS[trainingDataTypeRef.current!.selectedOptions[0].text];
  }

  // 重み
  const weightInits = [{ wIn0: 5.0, b0: 0.0, wOut0: 1.0 }, { wIn1: 5.0, b1: -1.0, wOut1: 1.0 }];
  const weights = useRef<{ [key: string]: number }>(Object.assign({}, ...weightInits));
  function onChangeWeightAll(w: Record<string, number>): void {
    Object.keys(w).forEach(e => {
      weights.current[e] = w[e];
      (document.getElementById(e) as HTMLInputElement)!.value = weights.current[e].toFixed(3);
      (document.getElementById(`${e}-input`) as HTMLInputElement)!.value = weights.current[e].toFixed(3);
    });
    updateCharts(individualChart.current!, sumChart.current!, weights.current, getRangeParams(), currentScatterPoints.current!);
  }
  function onChangeWeight(id: string, value: string): void {
    const attr = id.split('-')[0] as keyof typeof weights.current & string;
    weights.current[attr] = parseFloat(value) || 0;
    const other = id.includes('-input') ? attr : `${attr}-input`;
    (document.getElementById(other) as HTMLInputElement)!.value = weights.current[attr].toFixed(3);
    updateCharts(individualChart.current!, sumChart.current!, weights.current, getRangeParams(), currentScatterPoints.current!);
  }
  function onWeightInit(id: string) {
    const no = parseInt(id.replace(/[^0-9]/g, "")) || 0;
    Object.assign(weights.current, weightInits[no]);
    ["wIn", "b", "wOut"].forEach(e => {
      const attr = `${e}${no}`;
      (document.getElementById(attr) as HTMLInputElement)!.value = weights.current[attr].toString();
      (document.getElementById(attr + "-input") as HTMLInputElement)!.value = weights.current[attr].toFixed(3);
    })
    updateCharts(individualChart.current!, sumChart.current!, weights.current, getRangeParams(), currentScatterPoints.current!);
  }

  // Chart
  const individualChart = useRef<Chart>(null);
  const sumChart = useRef<Chart>(null);

  // ネットワーク出力のグラフ表示範囲設定
  const rangeParams = useRef<{ x0: number; x1: number; y0: number, y1: number }>({ x0: -1.5, x1: 2.5, y0: -4, y1: 4 });
  function getRangeParams(): Record<string, number> {
    return {
      X_MIN: Math.min(rangeParams.current.x0, rangeParams.current.x1), X_MAX: Math.max(rangeParams.current.x0, rangeParams.current.x1),
      Y_MIN: Math.min(rangeParams.current.y0, rangeParams.current.y1), Y_MAX: Math.max(rangeParams.current.y0, rangeParams.current.y1)
    };
  }
  function onToggleGraphSetting(elem: HTMLButtonElement) {
    const isExpanded = elem.getAttribute('aria-expanded') === 'true';
    const contentDiv = document.getElementById('range-settings-content');
    const toggleIcon = document.getElementById('toggle-icon');
    if (isExpanded) {
      contentDiv?.classList.add('hidden');
      if (toggleIcon) toggleIcon.style.transform = 'rotate(0deg)';
      elem.setAttribute('aria-expanded', 'false');
    } else {
      contentDiv?.classList.remove('hidden');
      if (toggleIcon) toggleIcon.style.transform = 'rotate(90deg)';
      elem.setAttribute('aria-expanded', 'true');
    }
  }
  function onChangeGraphSetting(id: keyof typeof rangeParams.current, value: string): void {
    rangeParams.current[id] = parseFloat(value) || 0.0;
    updateChartScales(individualChart.current!, sumChart.current!, getRangeParams());
    updateCharts(individualChart.current!, sumChart.current!, weights.current, getRangeParams(), currentScatterPoints.current!);
  }

  // 手動学習、自動（プログラム）学習の切り替え (manual / programming)
  const [programmingMode, setProgrammingMode] = useState<'manual' | 'programming'>('manual');
  // iframe->カスタムタグのEditor->経由で受け取るプログラムでアップデートした重み
  function onUpdateWeight(weights: Record<string, any>) {
    onChangeWeightAll(weights as Record<string, number>)
  }

  // クイズパネル
  const [isQuizVisible, setIsQuizVisible] = useState(false);
  const toggleQuiz = () => {
    setIsQuizVisible(!isQuizVisible);
  };
  const quizPanelRef = useRef<HTMLDivElement | null>(null);
  const { leftWidth, rightWidth, containerRef, handleLeftMouseDown, handleRightMouseDown } =
    useDoubleResizer({ initialLeft: 40, initialRight: 25, minLeft: 20, minRight: 10, minCenter: 30, isRightVisible: isQuizVisible });

  // JsEditorに与えるコードの初期値
  const [mainScript, setMainScript] = useState<string | null>(null);
  const jsEditorRef = useRef<JsEditorHandle>(null);
  function onChangeProgrammingMode(mode: 'manual' | 'programming') {
    setProgrammingMode(mode);
  }
  function onProgramReset() {
    jsEditorRef.current?.resetCode();
  }


  // 初期表示
  useEffect(() => {
    const range: Record<string, number> = getRangeParams();
    const xData = generateXData(range.X_MIN, range.X_MAX);
    const { y0Data, y1Data, ySumData } = generateYData(weights.current, xData);
    const commonOptions: ChartConfiguration['options'] = getCommonChartOptions(range);

    // Chart.jsではLine Chartのデータラベル（xData）とデータポイントのインデックスが紐づくため、
    // 個別グラフはこれまで通りの配列形式を維持
    const y1Only: number[] = y0Data.map((d: number) => d);
    const y2Only: number[] = y1Data.map((d: number) => d);

    // 上部の個別グラフ
    const ctxIndividual: CanvasRenderingContext2D = (document.getElementById('individual-graphs-canvas') as HTMLCanvasElement)?.getContext('2d')!;
    if (individualChart.current) {
      individualChart.current.destroy();
    }
    individualChart.current = new Chart(ctxIndividual, {
      type: 'line',
      data: {
        labels: xData.map(x => x.toFixed(2)), // X軸ラベルは表示用に固定
        datasets: [
          {
            label: translated ? 'Graph 1 (G1)' : 'グラフ1 (G1)',
            data: y1Only, // Y値の配列
            borderColor: '#f472b6',
            tension: 0.2,
            borderWidth: 2,
            fill: false
          },
          {
            label: translated ? 'Graph 2 (G2)' : 'グラフ2 (G2)',
            data: y2Only, // Y値の配列
            borderColor: '#38bdf8',
            tension: 0.2,
            borderWidth: 2,
            fill: false
          }
        ]
      },
      options: commonOptions
    });

    // 下部の合成グラフ
    const ctxSum: CanvasRenderingContext2D = (document.getElementById('sum-graph-canvas') as HTMLCanvasElement).getContext('2d')!;
    if (sumChart.current) {
      sumChart.current.destroy();
    }
    sumChart.current = new Chart(ctxSum, {
      type: 'line', // 合成関数はLine Chart
      data: {
        // 合成関数のLine Chartデータセット
        datasets: [
          {
            label: translated ? 'Sum Result (G1 + G2)' : '加算結果 (G1 + G2)',
            data: ySumData, // {x: X, y: Y} の配列
            borderColor: '#22c55e',
            borderWidth: 3,
            tension: 0.2,
            fill: false,
            // Line Chartでもx-y形式のデータを扱うために'x'の型を指定
            parsing: false,
          },
          // Scatterプロットのデータセット
          {
            label: translated ? 'Target Label' : '教師データ',
            data: currentScatterPoints.current!, // 動的に更新される変数を使用
            type: 'scatter', // 散布図として描画
            backgroundColor: '#facc15', // オレンジ色
            pointRadius: 5, // 点のサイズ
            pointBorderWidth: 1,
            // pointBorderColor: '#0f172a',
            showLine: false, // 線は描画しない
          }
        ]
      },
      options: commonOptions
    });

    (Object.keys(weights.current) as (keyof typeof weights.current & string)[]).forEach(e => {
      (document.getElementById(e) as HTMLInputElement)!.value = weights.current[e].toString();
      (document.getElementById(`${e}-input`) as HTMLInputElement)!.value = weights.current[e].toFixed(3);
    });

    // 教師データの初期値をselectタグから文字を取得してセット
    onChangeScatterPoints(trainingDataTypeRef.current!.selectedOptions[0].text);
    updateMSEDisplay(currentScatterPoints.current!, weights.current);

    fetch(`${SCRIPT_BASE_PATH}${MAIN_SCRIPT_NAME}`)
      .then(res => res.text())
      .then(text => {
        setMainScript(text);
      })
      .catch(error => {
        console.error('Error loading scripts:', error);
      })
  }, [translated]);


  // 重み部分のinput
  const weight_input_css = "no-spin font-bold w-12 text-right p-0 bg-transparent text-sm rounded border border-[#1f2a44] border-solid";

  return (
    <div className="h-full min-h-0 grid grid-rows-[auto_1fr_auto] gap-1 bg-inherit">
      <style>{`
        .no-spin::-webkit-inner-spin-button,
        .no-spin::-webkit-outer-spin-button {
          -webkit-appearance: none;
        }
        .no-spin {
          -moz-appearance: textfield;
        }
        .range-input {
            width: 50px;
            font-size: 0.75rem;
            background: #0d162d;
            border: 1px solid #1f2a44;
        }
        .auto-inherit {
          appearance: none;
          background: inherit;
          color: inherit;
        }
      `}</style>

      {/* 指令エリア */}
      <StageControllerPanel tutorial={tutorial} quizPanelRef={quizPanelRef} onStartQuiz={toggleQuiz} />

      {/* 操作と可視化 */}
      <main className="flex min-w-0 min-h-0 w-full bg-inherit">
        <div ref={containerRef} id="container" className="container-panel h-full min-w-0 min-h-0 bg-inherit overflow-hidden p-2">

          {/* 左パネル */}
          <div className="left-panel flex flex-col overflow-hidden min-h-0" style={{ width: `${leftWidth}%`, flexShrink: 0 }}>

            {/* パラメータ設定 */}
            <div id="parameter-control" className="mb-2">
              <h3 className="text-base font-bold mb-3">パラメータ設定</h3>

              {[
                { borderColor: "border-red-300", textFocusColor: "ring-red-400", sliderColor: "accent-pink-400" },
                { borderColor: "border-blue-300", textFocusColor: "ring-blue-400", sliderColor: "accent-sky-400" },
              ].map((e, i) => (
                <div className={`${e.borderColor} @container mb-2 p-2 border-8 rounded-lg`} key={i}>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-base font-semibold">{`グラフ${i + 1}: `}<span className="text-gray-300">y =
                      w2 * tanh(w1 * x + b)</span></h3>
                    <button id={`weight${i}-init`}
                      className="shrink-0 whitespace-nowrap px-3 py-1 text-xs font-semibold bg-slate-800 border border-slate-600 rounded hover:bg-slate-700"
                      onClick={e => onWeightInit(e.currentTarget.id)}>リセット</button>
                  </div>

                  <div className="flex gap-3">
                    <div className="w-1/3 pr-1">
                      <label htmlFor={`wIn${i}-input`} className="text-xs font-medium block">
                        <div className="flex flex-col items-start @sm:flex-row @sm:items-center whitespace-nowrap">
                          <span className="flex-shrink">重み w1:</span>
                          <input type="number" id={`wIn${i}-input`} min="-10.0" max="10.0" step="0.001"
                            className={`${weight_input_css} focus:outline-none focus:ring-1 focus:${e.textFocusColor}`}
                            onChange={e => onChangeWeight(e.target.id, e.target.value)} />
                        </div>
                      </label>
                      <input type="range" id={`wIn${i}`} min="-10.0" max="10.0" step="0.001"
                        className={`w-full h-[6px] cursor-pointer my-[3px] ${e.sliderColor}`}
                        onChange={e => onChangeWeight(e.target.id, e.target.value)} />
                    </div>

                    <div className="w-1/3 pr-1">
                      <label htmlFor={`b${i}-input`} className="text-xs font-medium block">
                        <div className="flex flex-col items-start @sm:flex-row @sm:items-center whitespace-nowrap">
                          <span className="flex-shrink">バイアス b:</span>
                          <input type="number" id={`b${i}-input`} min="-10.0" max="10.0" step="0.001"
                            className={`${weight_input_css} focus:outline-none focus:ring-1 focus:${e.textFocusColor}`}
                            onChange={e => onChangeWeight(e.target.id, e.target.value)} />
                        </div>
                      </label>
                      <input type="range" id={`b${i}`} min="-10.0" max="10.0" step="0.001"
                        className={`w-full h-[6px] cursor-pointer my-[3px] ${e.sliderColor}`}
                        onChange={e => onChangeWeight(e.target.id, e.target.value)} />
                    </div>

                    <div className="w-1/3 pr-1">
                      <label htmlFor={`wOut${i}-input`} className="text-xs font-medium block">
                        <div className="flex flex-col items-start @sm:flex-row @sm:items-center whitespace-nowrap">
                          <span className="flex-shrink">重み w2:</span>
                          <input type="number" id={`wOut${i}-input`} min="-10.0" max="10.0" step="0.001"
                            className={`${weight_input_css} focus:outline-none focus:ring-1 focus:${e.textFocusColor}`}
                            onChange={e => onChangeWeight(e.target.id, e.target.value)} />
                        </div>
                      </label>
                      <input type="range" id={`wOut${i}`} min="-10.0" max="10.0" step="0.001"
                        className={`w-full h-[6px] cursor-pointer my-[3px] ${e.sliderColor}`}
                        onChange={e => onChangeWeight(e.target.id, e.target.value)} />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* ニューラルネットワークの構造 */}
            <div id="drawing-area" className="flex-1 min-h-0 flex flex-col">
              <div className="flex justify-between items-center">
                <div className="text-base font-semibold m-0">ニューラルネットワークの構造</div>
                <EditorToggleButtons
                  programmingMode={programmingMode}
                  onChangeMode={onChangeProgrammingMode}
                  onReset={onProgramReset}
                />
              </div>
              {programmingMode === 'manual' ? <NeuralNetGraph /> :
                <JsEditor
                  path="chapter/fundamentals/main.js"
                  updateHandler={[{ onUpdate: onUpdateWeight, messageType: 'weights' }]}
                  externalScripts={() => ({ 'trainingData.js': `export const trainingData=${JSON.stringify(getCurrentTrainingData())};` })}
                  defaultValue={mainScript}
                  ref={jsEditorRef}
                />}
            </div>
          </div>

          {/* リサイザー */}
          <div
            onMouseDown={handleLeftMouseDown}
            className="w-1.5 flex-shrink-0 cursor-col-resize hover:bg-blue-900 active:bg-blue-500 transition-colors duration-150 rounded"
          />

          {/* 中央パネル */}
          <div className="flex flex-col gap-4 min-w-0 min-h-0 flex-1 bg-inherit" >
            {/* 個別のグラフ */}
            < div id="graph-area-top" className="right-panel">
              <div className="flex items-center justify-between w-full mb-3">
                <h3 className="text-base font-semibold m-0">個別のグラフ<span className="text-xs">(G1, G2)</span></h3>
              </div>
              <div className="chart-container w-full flex-1 min-h-0">
                <canvas id="individual-graphs-canvas" className="h-0 min-h-full"></canvas>
              </div>
            </div>

            {/* ネットワーク出力 */}
            <div id="graph-area-bottom" className="right-panel">
              <div className="flex items-center justify-between w-full mb-1 bg-inherit">
                <div className="text-base font-semibold m-0">ネットワーク出力のグラフ<span className="text-xs">(G1+G2)</span></div>

                <div className="target-settings mb-1 p-2 border-none rounded-lg shadow-sm text-xs bg-inherit">
                  <div id="target-settings" className="flex items-center bg-inherit">
                    <label htmlFor="target-select"
                      className="mr-2 font-medium whitespace-nowrap">教師データ:</label>
                    <select id="target-select" defaultValue="0"
                      className="p-1 border-8 border-amber-200 rounded text-xs bg-inherit text-inherit appearance-none"
                      ref={trainingDataTypeRef}
                      onChange={e => onChangeScatterPoints(e.target.selectedOptions[0].text)}>
                      <option value="0">原点通る直線</option>
                      <option value="1">原点通る折れ線</option>
                      <option value="2">原点通らない直線</option>
                      <option value="3">原点通らない折れ線</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-0.5 text-xs">
                  <span className="font-semibold">誤差(MSE):</span><span id="mse-value">0.0000</span>
                </div>
              </div>


              <div className="chart-container w-full flex-1 min-h-0">
                <canvas id="sum-graph-canvas" className="h-0 min-h-full"></canvas>
              </div>

              <div className="range-settings p-1 border border-gray-300/20 rounded-lg bg-opacity-50 shadow-sm text-xs w-full">
                <div className="flex justify-between items-center mb-1">
                  <div className="font-semibold m-0">グラフ表示範囲設定</div>
                  <button id="toggle-range-settings"
                    className="p-1 rounded-full text-gray-600 hover:bg-gray-200 transition"
                    aria-expanded="false" aria-controls="range-settings-content"
                    onClick={e => onToggleGraphSetting(e.currentTarget)}>
                    <svg id="toggle-icon"
                      className="w-4 h-4 transform rotate-0 transition-transform duration-300" fill="none"
                      stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                        d="M9 5l7 7-7 7"></path>
                    </svg>
                  </button>
                </div>

                <div id="range-settings-content" className="hidden flex flex-wrap justify-start gap-x-4 gap-y-2">

                  <div className="flex items-center">
                    <span className="mr-1 font-medium">X軸:</span>
                    <input type="number" id="x0" defaultValue="-1.5" step="0.5"
                      className="no-spin range-input text-center border border-gray-300 rounded p-1"
                      onChange={e => onChangeGraphSetting(e.target.id as keyof typeof rangeParams.current, e.target.value)} />
                    <span className="mx-1">〜</span>
                    <input type="number" id="x1" defaultValue="2.5" step="0.5"
                      className="no-spin range-input text-center border border-gray-300 rounded p-1"
                      onChange={e => onChangeGraphSetting(e.target.id as keyof typeof rangeParams.current, e.target.value)} />
                  </div>

                  <div className="flex items-center">
                    <span className="mr-1 font-medium">Y軸:</span>
                    <input type="number" id="y0" defaultValue="-5" step="1"
                      className="no-spin range-input text-center border border-gray-300 rounded p-1"
                      onChange={e => onChangeGraphSetting(e.target.id as keyof typeof rangeParams.current, e.target.value)} />
                    <span className="mx-1">〜</span>
                    <input type="number" id="y1" defaultValue="4" step="1"
                      className="no-spin range-input text-center border border-gray-300 rounded p-1"
                      onChange={e => onChangeGraphSetting(e.target.id as keyof typeof rangeParams.current, e.target.value)} />
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* リサイザー */}
          <div
            onMouseDown={handleRightMouseDown}
            className={(isQuizVisible ? "block" : "hidden") + " w-1.5 flex-shrink-0 cursor-col-resize hover:bg-blue-900 active:bg-blue-500 transition-colors duration-150 rounded"}
          />

          {/* 右パネル */}
          <div id="quiz-container" ref={quizPanelRef} className={(isQuizVisible ? "block" : "hidden") + " h-auto flex flex-col min-h-0 overflow-y-auto rounded-lg shadow-xl ring-4 ring-offset-2 ring-indigo-400/10 ring-offset-transparent"} style={{ width: `${rightWidth}%`, flexShrink: 0 }}>
          </div>
        </div>
      </main >

    </div >
  );
}

