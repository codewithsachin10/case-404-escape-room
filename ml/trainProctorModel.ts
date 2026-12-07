import fs from 'node:fs';
import path from 'node:path';
import {
  AI_TOOL_CLASSES,
  type AiToolClass,
  buildSparseVector,
  extractTextTokens,
  predictWithTrainedModel,
  sigmoid,
  softmax,
  type TrainedModelMetrics,
  type TrainedProctorModel,
  VISUAL_FEATURE_NAMES,
} from '../shared/proctorFeatures.js';
import { buildTrainingDataset, type TrainingSample } from './dataset.js';

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function buildVocabulary(
  samples: TrainingSample[],
  maxVocab = 1100
): { vocab: string[]; idf: number[] } {
  const docFreq = new Map<string, number>();

  for (const s of samples) {
    const unique = new Set(extractTextTokens(s.regions));
    for (const tok of unique) {
      docFreq.set(tok, (docFreq.get(tok) ?? 0) + 1);
    }
  }

  const n = samples.length;
  const entries = Array.from(docFreq.entries())
    .filter(([tok, df]) => {
      if (df >= 2) return true;
      return (
        tok.startsWith('url:') ||
        tok.startsWith('cmp:') ||
        tok.includes('.') ||
        tok.includes('_')
      );
    })
    .sort((a, b) => {
      const regionBoostA = a[0].startsWith('url:') || a[0].startsWith('cmp:') ? 1.25 : 1;
      const regionBoostB = b[0].startsWith('url:') || b[0].startsWith('cmp:') ? 1.25 : 1;
      const scoreA = a[1] * (1 + Math.log((n + 1) / (a[1] + 1))) * regionBoostA;
      const scoreB = b[1] * (1 + Math.log((n + 1) / (b[1] + 1))) * regionBoostB;
      return scoreB - scoreA;
    })
    .slice(0, maxVocab);

  const vocab = entries.map(([tok]) => tok);
  const idf = entries.map(([, df]) => Math.log((n + 1) / (df + 1)) + 1);
  return { vocab, idf };
}

type TrainedCore = Omit<TrainedProctorModel, 'version' | 'classes' | 'metrics'>;

function fitEnsembleModels(trainSamples: TrainingSample[]): TrainedCore {
  const { vocab, idf } = buildVocabulary(trainSamples);
  const vocabIndex = new Map<string, number>(vocab.map((t, i) => [t, i]));
  const numVis = VISUAL_FEATURE_NAMES.length;
  const dim = vocab.length + numVis;
  const visualWeightScale = 0.38;

  const vectors = trainSamples.map((s) =>
    buildSparseVector(s.regions, s.visual, vocabIndex, idf, visualWeightScale)
  );
  const binLabels = trainSamples.map((s) => (s.label === 'Clean' ? 0 : 1));
  const classLabels = trainSamples.map((s) => AI_TOOL_CLASSES.indexOf(s.label));
  const numClasses = AI_TOOL_CLASSES.length;

  const posCount = binLabels.filter((y) => y === 1).length || 1;
  const negCount = binLabels.length - posCount || 1;
  const posWeight = binLabels.length / (2 * posCount);
  const negWeight = binLabels.length / (2 * negCount);

  const classCounts = new Array<number>(numClasses).fill(0);
  for (const c of classLabels) classCounts[c] += 1;
  const classSampleWeights = classCounts.map((cnt) =>
    Math.min(2.6, trainSamples.length / (numClasses * Math.max(1, cnt)))
  );

  // ==========================================================================
  // MODEL A: L2-Regularized Logistic Regression + 12-Class Multinomial Softmax
  // ==========================================================================
  const binaryWeights = new Array<number>(dim).fill(0);
  let binaryBias = 0;
  const classWeights: number[][] = Array.from({ length: numClasses }, () =>
    new Array<number>(dim).fill(0)
  );
  const classBiases = new Array<number>(numClasses).fill(0);

  const l2Lin = 1.2e-4;
  const linEpochs = 340;
  const rngLin = createRng(404);
  const order = trainSamples.map((_, i) => i);

  for (let epoch = 0; epoch < linEpochs; epoch++) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rngLin() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const lrBin = 0.28 / (1 + epoch * 0.008);
    const lrMulti = 0.25 / (1 + epoch * 0.008);

    for (const idxSample of order) {
      const x = vectors[idxSample];
      const yBin = binLabels[idxSample];
      const yCls = classLabels[idxSample];
      const wBin = yBin === 1 ? posWeight : negWeight;
      const wCls = classSampleWeights[yCls];

      // Binary step
      let z = binaryBias;
      for (const [k, v] of x.entries()) z += binaryWeights[k] * v;
      const errBin = (sigmoid(z) - yBin) * wBin;
      binaryBias -= lrBin * errBin;
      for (const [k, v] of x.entries()) {
        binaryWeights[k] = binaryWeights[k] * (1 - lrBin * l2Lin) - lrBin * errBin * v;
      }

      // Multinomial step
      const logits = new Array<number>(numClasses);
      for (let c = 0; c < numClasses; c++) {
        let lc = classBiases[c];
        const cw = classWeights[c];
        for (const [k, v] of x.entries()) lc += cw[k] * v;
        logits[c] = lc;
      }
      const probs = softmax(logits);
      for (let c = 0; c < numClasses; c++) {
        const target = c === yCls ? 1 : 0;
        const err = (probs[c] - target) * wCls;
        classBiases[c] -= lrMulti * err;
        const cw = classWeights[c];
        for (const [k, v] of x.entries()) {
          cw[k] = cw[k] * (1 - lrMulti * l2Lin) - lrMulti * err * v;
        }
      }
    }
  }

  // ==========================================================================
  // MODEL B: 2-Layer ReLU MLP (He Init + Mini-Batch Adam + Joint Binary/Class Loss)
  // ==========================================================================
  const hSize = 20;
  const rngMlp = createRng(2026);
  const heScale = Math.sqrt(2 / Math.max(16, dim * 0.12));

  const mlpW1: number[][] = Array.from({ length: hSize }, () =>
    Array.from({ length: dim }, () => (rngMlp() * 2 - 1) * heScale)
  );
  const mlpB1 = new Array<number>(hSize).fill(0.05);
  const mlpW2Bin = Array.from({ length: hSize }, () => (rngMlp() * 2 - 1) * 0.2);
  let mlpB2Bin = 0;
  const mlpW2Class: number[][] = Array.from({ length: numClasses }, () =>
    Array.from({ length: hSize }, () => (rngMlp() * 2 - 1) * 0.2)
  );
  const mlpB2Class = new Array<number>(numClasses).fill(0);

  // Adam state
  const mW1: number[][] = Array.from({ length: hSize }, () => new Array<number>(dim).fill(0));
  const vW1: number[][] = Array.from({ length: hSize }, () => new Array<number>(dim).fill(0));
  const mB1 = new Array<number>(hSize).fill(0);
  const vB1 = new Array<number>(hSize).fill(0);

  const mW2Bin = new Array<number>(hSize).fill(0);
  const vW2Bin = new Array<number>(hSize).fill(0);
  let mB2Bin = 0;
  let vB2Bin = 0;

  const mW2Cls: number[][] = Array.from({ length: numClasses }, () => new Array<number>(hSize).fill(0));
  const vW2Cls: number[][] = Array.from({ length: numClasses }, () => new Array<number>(hSize).fill(0));
  const mB2Cls = new Array<number>(numClasses).fill(0);
  const vB2Cls = new Array<number>(numClasses).fill(0);

  const mlpEpochs = 65;
  const batchSize = 24;
  const baseLr = 0.018;
  const beta1 = 0.9;
  const beta2 = 0.999;
  const eps = 1e-8;
  const l2Mlp = 2e-4;
  let adamStep = 0;

  const gW1: number[][] = Array.from({ length: hSize }, () => new Array<number>(dim).fill(0));
  const gB1 = new Array<number>(hSize).fill(0);
  const gW2Bin = new Array<number>(hSize).fill(0);
  const gW2Cls: number[][] = Array.from({ length: numClasses }, () => new Array<number>(hSize).fill(0));
  const gB2Cls = new Array<number>(numClasses).fill(0);

  for (let epoch = 0; epoch < mlpEpochs; epoch++) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rngMlp() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }

    for (let start = 0; start < order.length; start += batchSize) {
      const end = Math.min(order.length, start + batchSize);
      const bLen = end - start;
      adamStep += 1;

      // Reset accumulators
      const touchedIdx = new Set<number>();
      for (let h = 0; h < hSize; h++) {
        gB1[h] = 0;
        gW2Bin[h] = 0;
      }
      let gB2Bin = 0;
      for (let c = 0; c < numClasses; c++) {
        gB2Cls[c] = 0;
        for (let h = 0; h < hSize; h++) gW2Cls[c][h] = 0;
      }

      for (let bi = start; bi < end; bi++) {
        const sIdx = order[bi];
        const x = vectors[sIdx];
        const yBin = binLabels[sIdx];
        const yCls = classLabels[sIdx];
        const wBin = yBin === 1 ? posWeight : negWeight;
        const wCls = classSampleWeights[yCls] * 0.7;

        // Forward hidden
        const hPre = new Array<number>(hSize);
        const hAct = new Array<number>(hSize);
        for (let h = 0; h < hSize; h++) {
          let sum = mlpB1[h];
          const wRow = mlpW1[h];
          for (const [k, v] of x.entries()) sum += wRow[k] * v;
          hPre[h] = sum;
          hAct[h] = sum > 0 ? sum : 0;
        }

        // Forward heads
        let zBin = mlpB2Bin;
        for (let h = 0; h < hSize; h++) zBin += mlpW2Bin[h] * hAct[h];
        const dBin = (sigmoid(zBin) - yBin) * wBin;

        const zCls = new Array<number>(numClasses);
        for (let c = 0; c < numClasses; c++) {
          let s = mlpB2Class[c];
          const cw = mlpW2Class[c];
          for (let h = 0; h < hSize; h++) s += cw[h] * hAct[h];
          zCls[c] = s;
        }
        const pCls = softmax(zCls);

        // Backprop output -> hidden
        gB2Bin += dBin;
        const dH = new Array<number>(hSize).fill(0);
        for (let h = 0; h < hSize; h++) {
          gW2Bin[h] += dBin * hAct[h];
          dH[h] += dBin * mlpW2Bin[h];
        }

        for (let c = 0; c < numClasses; c++) {
          const dC = (pCls[c] - (c === yCls ? 1 : 0)) * wCls;
          gB2Cls[c] += dC;
          for (let h = 0; h < hSize; h++) {
            gW2Cls[c][h] += dC * hAct[h];
            dH[h] += dC * mlpW2Class[c][h];
          }
        }

        // Backprop ReLU -> input weights
        for (let h = 0; h < hSize; h++) {
          if (hPre[h] <= 0) continue;
          const dh = dH[h];
          gB1[h] += dh;
          const gwRow = gW1[h];
          for (const [k, v] of x.entries()) {
            if (!touchedIdx.has(k)) {
              for (let hh = 0; hh < hSize; hh++) gW1[hh][k] = 0;
              touchedIdx.add(k);
            }
            gwRow[k] += dh * v;
          }
        }
      }

      // Adam update
      const lrNow = baseLr / (1 + epoch * 0.02);
      const b1Corr = 1 - Math.pow(beta1, adamStep);
      const b2Corr = 1 - Math.pow(beta2, adamStep);
      const invB = 1 / bLen;

      const gB2B = gB2Bin * invB;
      mB2Bin = beta1 * mB2Bin + (1 - beta1) * gB2B;
      vB2Bin = beta2 * vB2Bin + (1 - beta2) * gB2B * gB2B;
      mlpB2Bin -= lrNow * (mB2Bin / b1Corr) / (Math.sqrt(vB2Bin / b2Corr) + eps);

      for (let h = 0; h < hSize; h++) {
        const gb = gB1[h] * invB;
        mB1[h] = beta1 * mB1[h] + (1 - beta1) * gb;
        vB1[h] = beta2 * vB1[h] + (1 - beta2) * gb * gb;
        mlpB1[h] -= lrNow * (mB1[h] / b1Corr) / (Math.sqrt(vB1[h] / b2Corr) + eps);

        const gw = gW2Bin[h] * invB + l2Mlp * mlpW2Bin[h];
        mW2Bin[h] = beta1 * mW2Bin[h] + (1 - beta1) * gw;
        vW2Bin[h] = beta2 * vW2Bin[h] + (1 - beta2) * gw * gw;
        mlpW2Bin[h] -= lrNow * (mW2Bin[h] / b1Corr) / (Math.sqrt(vW2Bin[h] / b2Corr) + eps);
      }

      for (let c = 0; c < numClasses; c++) {
        const gbc = gB2Cls[c] * invB;
        mB2Cls[c] = beta1 * mB2Cls[c] + (1 - beta1) * gbc;
        vB2Cls[c] = beta2 * vB2Cls[c] + (1 - beta2) * gbc * gbc;
        mlpB2Class[c] -= lrNow * (mB2Cls[c] / b1Corr) / (Math.sqrt(vB2Cls[c] / b2Corr) + eps);

        for (let h = 0; h < hSize; h++) {
          const gwc = gW2Cls[c][h] * invB + l2Mlp * mlpW2Class[c][h];
          mW2Cls[c][h] = beta1 * mW2Cls[c][h] + (1 - beta1) * gwc;
          vW2Cls[c][h] = beta2 * vW2Cls[c][h] + (1 - beta2) * gwc * gwc;
          mlpW2Class[c][h] -=
            lrNow * (mW2Cls[c][h] / b1Corr) / (Math.sqrt(vW2Cls[c][h] / b2Corr) + eps);
        }
      }

      for (const k of touchedIdx) {
        for (let h = 0; h < hSize; h++) {
          const gwk = gW1[h][k] * invB + l2Mlp * mlpW1[h][k];
          mW1[h][k] = beta1 * mW1[h][k] + (1 - beta1) * gwk;
          vW1[h][k] = beta2 * vW1[h][k] + (1 - beta2) * gwk * gwk;
          mlpW1[h][k] -=
            lrNow * (mW1[h][k] / b1Corr) / (Math.sqrt(vW1[h][k] / b2Corr) + eps);
        }
      }
    }
  }

  const round4 = (n: number) => Number(n.toFixed(4));

  return {
    vocab,
    idf: idf.map(round4),
    binaryWeights: binaryWeights.map(round4),
    binaryBias: round4(binaryBias),
    classWeights: classWeights.map((row) => row.map(round4)),
    classBiases: classBiases.map(round4),
    mlpHiddenSize: hSize,
    mlpW1: mlpW1.map((row) => row.map(round4)),
    mlpB1: mlpB1.map(round4),
    mlpW2Bin: mlpW2Bin.map(round4),
    mlpB2Bin: round4(mlpB2Bin),
    mlpW2Class: mlpW2Class.map((row) => row.map(round4)),
    mlpB2Class: mlpB2Class.map(round4),
    visualWeightScale,
  };
}

function evaluateStratifiedKFold(samples: TrainingSample[], kFolds = 5): Omit<
  TrainedModelMetrics,
  'totalSamples' | 'featureCount' | 'folds' | 'trainedAt'
> {
  const byClass = new Map<AiToolClass, TrainingSample[]>();
  for (const s of samples) {
    const arr = byClass.get(s.label) ?? [];
    arr.push(s);
    byClass.set(s.label, arr);
  }

  const rng = createRng(1337);
  const folds: TrainingSample[][] = Array.from({ length: kFolds }, () => []);

  for (const list of byClass.values()) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    copy.forEach((item, idx) => {
      folds[idx % kFolds].push(item);
    });
  }

  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  let linCorrect = 0;
  let mlpCorrect = 0;
  let toolCorrect = 0;
  let total = 0;

  for (let f = 0; f < kFolds; f++) {
    const valSet = folds[f];
    const trainSet = folds.flatMap((fold, idx) => (idx === f ? [] : fold));
    const core = fitEnsembleModels(trainSet);
    const foldModel: TrainedProctorModel = {
      version: 'cv',
      classes: [...AI_TOOL_CLASSES],
      ...core,
      metrics: {
        accuracy: 0,
        linearAccuracy: 0,
        mlpAccuracy: 0,
        precision: 0,
        recall: 0,
        f1Score: 0,
        falsePositiveRate: 0,
        toolAccuracy: 0,
        confusionMatrix: { tp: 0, fp: 0, tn: 0, fn: 0 },
        totalSamples: trainSet.length,
        featureCount: core.vocab.length + VISUAL_FEATURE_NAMES.length,
        folds: kFolds,
        trainedAt: '',
      },
    };

    for (const s of valSet) {
      const pred = predictWithTrainedModel(s.regions, s.visual, foldModel);
      const actualViolation = s.label !== 'Clean';
      if (pred.violation && actualViolation) tp++;
      else if (pred.violation && !actualViolation) fp++;
      else if (!pred.violation && !actualViolation) tn++;
      else fn++;

      if ((pred.linearProbability >= 0.52) === actualViolation) linCorrect++;
      if ((pred.mlpProbability >= 0.52) === actualViolation) mlpCorrect++;
      if (pred.detectedTool === s.label) toolCorrect++;
      total++;
    }
  }

  const accuracy = total ? (tp + tn) / total : 0;
  const linearAccuracy = total ? linCorrect / total : 0;
  const mlpAccuracy = total ? mlpCorrect / total : 0;
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;
  const f1Score = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  const falsePositiveRate = fp + tn ? fp / (fp + tn) : 0;
  const toolAccuracy = total ? toolCorrect / total : 0;

  return {
    accuracy: Number(accuracy.toFixed(4)),
    linearAccuracy: Number(linearAccuracy.toFixed(4)),
    mlpAccuracy: Number(mlpAccuracy.toFixed(4)),
    precision: Number(precision.toFixed(4)),
    recall: Number(recall.toFixed(4)),
    f1Score: Number(f1Score.toFixed(4)),
    falsePositiveRate: Number(falsePositiveRate.toFixed(4)),
    toolAccuracy: Number(toolAccuracy.toFixed(4)),
    confusionMatrix: { tp, fp, tn, fn },
  };
}

function main() {
  const dataset = buildTrainingDataset();
  console.log(`\n🧠 Training CASE #404 V2 Ensemble (Linear + 2-Layer ReLU MLP) on ${dataset.length} samples (12 classes)...`);

  const cvMetrics = evaluateStratifiedKFold(dataset, 5);
  const finalCore = fitEnsembleModels(dataset);

  const metrics: TrainedModelMetrics = {
    ...cvMetrics,
    totalSamples: dataset.length,
    featureCount: finalCore.vocab.length + VISUAL_FEATURE_NAMES.length,
    folds: 5,
    trainedAt: new Date().toISOString(),
  };

  const trainedModel: TrainedProctorModel = {
    version: '2.0.0-case404-ensemble',
    classes: [...AI_TOOL_CLASSES],
    ...finalCore,
    metrics,
  };

  const outPath = path.resolve(process.cwd(), 'src', 'ml', 'trainedProctorModel.ts');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const fileContent = `// AUTO-GENERATED by ml/trainProctorModel.ts — DO NOT EDIT BY HAND
import type { TrainedProctorModel } from '../../shared/proctorFeatures.js';

export const TRAINED_PROCTOR_MODEL: TrainedProctorModel = ${JSON.stringify(trainedModel)} as TrainedProctorModel;
`;
  fs.writeFileSync(outPath, fileContent, 'utf-8');

  console.log('📊 5-Fold Stratified Cross-Validation Metrics (Zero Data Leakage):');
  console.log(`   • Ensemble Accuracy:  ${(metrics.accuracy * 100).toFixed(2)}% (Linear ${(metrics.linearAccuracy * 100).toFixed(2)}% | 2-Layer MLP ${(metrics.mlpAccuracy * 100).toFixed(2)}%)`);
  console.log(`   • Precision / Recall: ${(metrics.precision * 100).toFixed(2)}% / ${(metrics.recall * 100).toFixed(2)}%`);
  console.log(`   • F1 Score:           ${(metrics.f1Score * 100).toFixed(2)}%`);
  console.log(`   • False Positive Rate:${(metrics.falsePositiveRate * 100).toFixed(2)}%`);
  console.log(`   • 12-Class Tool Acc:  ${(metrics.toolAccuracy * 100).toFixed(2)}%`);
  console.log(`   • Confusion Matrix:   TP=${metrics.confusionMatrix.tp} FP=${metrics.confusionMatrix.fp} TN=${metrics.confusionMatrix.tn} FN=${metrics.confusionMatrix.fn}`);
  console.log(`   • Architecture:       ${metrics.featureCount} features -> Linear + MLP(${finalCore.mlpHiddenSize} ReLU) -> 12 Classes\n`);
}

main();
