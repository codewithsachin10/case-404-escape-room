export const AI_TOOL_CLASSES = [
  'Clean',
  'ChatGPT',
  'Gemini',
  'Claude',
  'Copilot',
  'Perplexity',
  'DeepSeek',
  'Grok',
  'AI Overview',
  'AI IDE / Agent',
  'AI Extension',
  'AI Coding Prompt',
] as const;

export type AiToolClass = (typeof AI_TOOL_CLASSES)[number];

export interface VisualFeatureVector {
  darkMode: number;
  leftSidebarContrast: number;
  rightSidebarContrast: number;
  bottomComposerContrast: number;
  topTabBarContrast: number;
  splitScreenSeam: number;
  chatBubbleRhythm: number;
  codeBlockCardRatio: number;
  chatgptTeal: number;
  geminiVioletBlue: number;
  claudeWarm: number;
  perplexityCyan: number;
  deepseekBlue: number;
  cursorPurple: number;
  case404Amber: number;
  textEdgeDensity: number;
}

export const VISUAL_FEATURE_NAMES: readonly (keyof VisualFeatureVector)[] = [
  'darkMode',
  'leftSidebarContrast',
  'rightSidebarContrast',
  'bottomComposerContrast',
  'topTabBarContrast',
  'splitScreenSeam',
  'chatBubbleRhythm',
  'codeBlockCardRatio',
  'chatgptTeal',
  'geminiVioletBlue',
  'claudeWarm',
  'perplexityCyan',
  'deepseekBlue',
  'cursorPurple',
  'case404Amber',
  'textEdgeDensity',
];

export const DEFAULT_VISUAL_FEATURES: VisualFeatureVector = {
  darkMode: 0,
  leftSidebarContrast: 0,
  rightSidebarContrast: 0,
  bottomComposerContrast: 0,
  topTabBarContrast: 0,
  splitScreenSeam: 0,
  chatBubbleRhythm: 0,
  codeBlockCardRatio: 0,
  chatgptTeal: 0,
  geminiVioletBlue: 0,
  claudeWarm: 0,
  perplexityCyan: 0,
  deepseekBlue: 0,
  cursorPurple: 0,
  case404Amber: 0,
  textEdgeDensity: 0,
};

export interface RegionOcrInput {
  urlBarText?: string;
  composerText?: string;
  bodyText?: string;
  fullText?: string;
}

export interface TrainedModelMetrics {
  accuracy: number;
  linearAccuracy: number;
  mlpAccuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  falsePositiveRate: number;
  toolAccuracy: number;
  confusionMatrix: {
    tp: number;
    fp: number;
    tn: number;
    fn: number;
  };
  totalSamples: number;
  featureCount: number;
  folds: number;
  trainedAt: string;
}

export interface TrainedProctorModel {
  version: string;
  classes: AiToolClass[];
  vocab: string[];
  idf: number[];
  // Model A: L2 Logistic Regression + Multinomial Softmax
  binaryWeights: number[];
  binaryBias: number;
  classWeights: number[][];
  classBiases: number[];
  // Model B: 2-Layer ReLU MLP (input -> hidden -> binary + 12-class)
  mlpHiddenSize: number;
  mlpW1: number[][];
  mlpB1: number[];
  mlpW2Bin: number[];
  mlpB2Bin: number;
  mlpW2Class: number[][];
  mlpB2Class: number[];
  visualWeightScale: number;
  metrics: TrainedModelMetrics;
}

export interface MlPredictionResult {
  violation: boolean;
  probability: number;
  linearProbability: number;
  mlpProbability: number;
  ensembleAgreement: 'unanimous' | 'split';
  confidence: 'low' | 'medium' | 'high';
  detectedTool: AiToolClass;
  topClasses: Array<{ tool: AiToolClass; probability: number }>;
  toolScores: Record<AiToolClass, number>;
  matchedSignals: string[];
  reason: string;
}

const CHAR_GRAM_TRIGGER_HINTS = [
  'gpt',
  'chat',
  'gemi',
  'qemi',
  'clau',
  'copi',
  'perp',
  'deep',
  'grok',
  'aist',
  'open',
  'anth',
  'phind',
  'blac',
  'poe',
  'curs',
  'wind',
  'moni',
  'sider',
  'merl',
  'harp',
  'qwen',
  'kimi',
  'bolt',
  'lova',
];

const FRIENDLY_VISUAL_LABELS: Record<keyof VisualFeatureVector, string> = {
  darkMode: 'visual:dark-ui',
  leftSidebarContrast: 'visual:left-chat-sidebar',
  rightSidebarContrast: 'visual:right-ai-panel',
  bottomComposerContrast: 'visual:bottom-prompt-bar',
  topTabBarContrast: 'visual:browser-tab-chrome',
  splitScreenSeam: 'visual:split-screen-seam',
  chatBubbleRhythm: 'visual:chat-bubble-layout',
  codeBlockCardRatio: 'visual:ai-code-cards',
  chatgptTeal: 'visual:chatgpt-teal',
  geminiVioletBlue: 'visual:gemini-gradient',
  claudeWarm: 'visual:claude-warm-ui',
  perplexityCyan: 'visual:perplexity-cyan',
  deepseekBlue: 'visual:deepseek-blue',
  cursorPurple: 'visual:cursor-purple-accent',
  case404Amber: 'visual:case404-amber',
  textEdgeDensity: 'visual:dense-code-text',
};

function tokenizeSegment(raw: string, prefix?: 'url' | 'cmp'): string[] {
  const cleaned = raw
    .toLowerCase()
    .replace(/https?:\/\//g, ' ')
    .replace(/[/_\\|,:;!?()[\]{}"'`~@#$%^&*+=<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return [];

  const words = cleaned
    .split(' ')
    .map((w) => w.replace(/^\.+|\.+$/g, ''))
    .filter((w) => w.length >= 2 && w.length <= 44);

  const tokens: string[] = [];

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    tokens.push(w);
    if (prefix) tokens.push(`${prefix}:${w}`);

    if (w.includes('.')) {
      for (const part of w.split('.')) {
        if (part.length >= 2) {
          tokens.push(part);
          if (prefix) tokens.push(`${prefix}:${part}`);
        }
      }
    }

    if (i + 1 < words.length) {
      const bi = `${w}_${words[i + 1]}`;
      tokens.push(bi);
      if (prefix) tokens.push(`${prefix}:${bi}`);
    }

    const looksDomainOrAi =
      w.includes('.') ||
      CHAR_GRAM_TRIGGER_HINTS.some((hint) => w.includes(hint)) ||
      w.length >= 6;
    if (looksDomainOrAi && w.length >= 4 && w.length <= 24) {
      for (let j = 0; j <= w.length - 4; j++) {
        tokens.push(`#${w.slice(j, j + 4)}`);
      }
    }
  }

  return tokens;
}

export function extractTextTokens(input: string | RegionOcrInput): string[] {
  if (typeof input === 'string') {
    return tokenizeSegment(input);
  }
  const tokens: string[] = [];
  if (input.urlBarText) tokens.push(...tokenizeSegment(input.urlBarText, 'url'));
  if (input.composerText) tokens.push(...tokenizeSegment(input.composerText, 'cmp'));
  if (input.bodyText) tokens.push(...tokenizeSegment(input.bodyText));
  if (input.fullText && !input.bodyText) tokens.push(...tokenizeSegment(input.fullText));
  return tokens;
}

export function visualVectorToArray(v?: Partial<VisualFeatureVector>): number[] {
  return VISUAL_FEATURE_NAMES.map((key) => {
    const val = v?.[key];
    if (typeof val !== 'number' || Number.isNaN(val)) return 0;
    return Math.max(0, Math.min(1, val));
  });
}

export function buildSparseVector(
  input: string | RegionOcrInput,
  visual: Partial<VisualFeatureVector> | undefined,
  vocabIndex: Map<string, number>,
  idf: number[],
  visualWeightScale = 0.35
): Map<number, number> {
  const vec = new Map<number, number>();
  const tokens = extractTextTokens(input);

  const tf = new Map<number, number>();
  for (const tok of tokens) {
    const idx = vocabIndex.get(tok);
    if (idx !== undefined) {
      tf.set(idx, (tf.get(idx) ?? 0) + 1);
    }
  }

  let normSq = 0;
  for (const [idx, count] of tf.entries()) {
    const weight = (1 + Math.log(count)) * (idf[idx] ?? 1);
    vec.set(idx, weight);
    normSq += weight * weight;
  }

  if (normSq > 0) {
    const invNorm = 1 / Math.sqrt(normSq);
    for (const [idx, weight] of vec.entries()) {
      vec.set(idx, weight * invNorm);
    }
  }

  const visArr = visualVectorToArray(visual);
  const offset = idf.length;
  for (let k = 0; k < visArr.length; k++) {
    if (visArr[k] > 0.01) {
      vec.set(offset + k, visArr[k] * visualWeightScale);
    }
  }

  return vec;
}

const cachedVocabLookup = new WeakMap<TrainedProctorModel, Map<string, number>>();

function getVocabLookup(model: TrainedProctorModel): Map<string, number> {
  let map = cachedVocabLookup.get(model);
  if (!map) {
    map = new Map<string, number>();
    for (let i = 0; i < model.vocab.length; i++) {
      map.set(model.vocab[i], i);
    }
    cachedVocabLookup.set(model, map);
  }
  return map;
}

export function vectorizeInput(
  input: string | RegionOcrInput,
  visual: Partial<VisualFeatureVector> | undefined,
  model: TrainedProctorModel
): Map<number, number> {
  return buildSparseVector(
    input,
    visual,
    getVocabLookup(model),
    model.idf,
    model.visualWeightScale
  );
}

export function sigmoid(z: number): number {
  if (z >= 0) {
    const ez = Math.exp(-z);
    return 1 / (1 + ez);
  }
  const ez = Math.exp(z);
  return ez / (1 + ez);
}

export function softmax(logits: number[]): number[] {
  let maxVal = -Infinity;
  for (const v of logits) {
    if (v > maxVal) maxVal = v;
  }
  const exps = logits.map((v) => Math.exp(v - maxVal));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map((e) => e / sum);
}

export function predictWithTrainedModel(
  input: string | RegionOcrInput,
  visual: Partial<VisualFeatureVector> | undefined,
  model: TrainedProctorModel,
  weightDeltas?: Record<number, number>,
  biasDelta = 0
): MlPredictionResult {
  const vec = vectorizeInput(input, visual, model);

  // --- Model A: Linear Logistic Regression + Online Feedback Deltas ---
  let linLogit = model.binaryBias + biasDelta;
  let onlineShift = biasDelta;
  const contributions: Array<{ label: string; score: number }> = [];

  for (const [idx, val] of vec.entries()) {
    const deltaW = weightDeltas?.[idx] ?? 0;
    const w = (model.binaryWeights[idx] ?? 0) + deltaW;
    const contrib = w * val;
    linLogit += contrib;
    onlineShift += deltaW * val;

    if (contrib > 0.04) {
      const label =
        idx < model.vocab.length
          ? model.vocab[idx]
          : FRIENDLY_VISUAL_LABELS[VISUAL_FEATURE_NAMES[idx - model.vocab.length]] ??
            'visual-signal';
      contributions.push({ label, score: contrib });
    }
  }
  const linearProbability = sigmoid(linLogit);

  // --- Model B: 2-Layer ReLU MLP Forward Pass ---
  const hSize = model.mlpHiddenSize || 0;
  let mlpProbability = linearProbability;
  const hidden = new Array<number>(hSize);

  if (hSize > 0 && model.mlpW1?.length === hSize) {
    let mlpBinLogit = model.mlpB2Bin ?? 0;
    for (let j = 0; j < hSize; j++) {
      let act = model.mlpB1[j] ?? 0;
      const wRow = model.mlpW1[j];
      for (const [idx, val] of vec.entries()) {
        act += (wRow[idx] ?? 0) * val;
      }
      const relu = act > 0 ? act : 0;
      hidden[j] = relu;
      mlpBinLogit += (model.mlpW2Bin[j] ?? 0) * relu;
    }
    // Apply online feedback calibration shift so live Mentor training directly steers ensemble too
    mlpProbability = sigmoid(mlpBinLogit + onlineShift * 0.85);
  }

  // Ensemble Probability Blend (weighted slightly toward non-linear MLP + online feedback)
  const hasOnlineFeedback = Math.abs(biasDelta) > 0.01 || Boolean(weightDeltas && Object.keys(weightDeltas).length > 0);
  const probability = hasOnlineFeedback
    ? 0.55 * linearProbability + 0.45 * mlpProbability
    : 0.42 * linearProbability + 0.58 * mlpProbability;

  const ensembleAgreement: 'unanimous' | 'split' =
    (linearProbability >= 0.52) === (mlpProbability >= 0.52) ? 'unanimous' : 'split';

  // --- 12-Class Blended Softmax (Linear + MLP Multi-Class Heads) ---
  const linearClassLogits = model.classes.map((_, cIdx) => {
    let z = model.classBiases[cIdx] ?? 0;
    const cw = model.classWeights[cIdx] ?? [];
    for (const [idx, val] of vec.entries()) {
      z += (cw[idx] ?? 0) * val;
    }
    return z;
  });
  const linProbs = softmax(linearClassLogits);

  let mlpClassProbs = linProbs;
  if (hSize > 0 && model.mlpW2Class?.length === model.classes.length) {
    const mlpClassLogits = model.classes.map((_, cIdx) => {
      let z = model.mlpB2Class[cIdx] ?? 0;
      const cw = model.mlpW2Class[cIdx] ?? [];
      for (let j = 0; j < hSize; j++) {
        z += (cw[j] ?? 0) * hidden[j];
      }
      return z;
    });
    mlpClassProbs = softmax(mlpClassLogits);
  }

  const toolScores = {} as Record<AiToolClass, number>;
  const rankedTools: Array<{ tool: AiToolClass; probability: number }> = [];
  let bestClass: AiToolClass = 'Clean';
  let bestClassProb = -1;
  let bestAiClass: AiToolClass = 'AI Coding Prompt';
  let bestAiProb = -1;

  for (let i = 0; i < model.classes.length; i++) {
    const cls = model.classes[i];
    const blended = 0.45 * (linProbs[i] ?? 0) + 0.55 * (mlpClassProbs[i] ?? 0);
    const rounded = Number(blended.toFixed(4));
    toolScores[cls] = rounded;
    rankedTools.push({ tool: cls, probability: rounded });
    if (blended > bestClassProb) {
      bestClassProb = blended;
      bestClass = cls;
    }
    if (cls !== 'Clean' && blended > bestAiProb) {
      bestAiProb = blended;
      bestAiClass = cls;
    }
  }

  rankedTools.sort((a, b) => b.probability - a.probability);
  const topClasses = rankedTools.slice(0, 3);

  const violation = probability >= 0.52;
  const detectedTool: AiToolClass = violation
    ? bestClass === 'Clean'
      ? bestAiClass
      : bestClass
    : 'Clean';

  const confidence: 'low' | 'medium' | 'high' =
    probability >= 0.84 || probability <= 0.16
      ? 'high'
      : probability >= 0.62 || probability <= 0.35
      ? 'medium'
      : 'low';

  contributions.sort((a, b) => b.score - a.score);
  const matchedSignals: string[] = [];
  for (const item of contributions) {
    const cleanLbl = item.label.startsWith('#') ? `~${item.label.slice(1)}` : item.label;
    if (!matchedSignals.includes(cleanLbl)) {
      matchedSignals.push(cleanLbl);
    }
    if (matchedSignals.length >= 6) break;
  }

  const pct = Math.round(probability * 100);
  const reason = violation
    ? `Ensemble detected ${detectedTool} (${pct}% | Linear ${Math.round(linearProbability * 100)}% / MLP ${Math.round(mlpProbability * 100)}%) from ${
        matchedSignals.slice(0, 3).join(', ') || 'AI UI signature'
      }.`
    : `Ensemble verified Clean (${100 - pct}% safe; Linear ${Math.round((1 - linearProbability) * 100)}% / MLP ${Math.round((1 - mlpProbability) * 100)}%).`;

  return {
    violation,
    probability: Number(probability.toFixed(4)),
    linearProbability: Number(linearProbability.toFixed(4)),
    mlpProbability: Number(mlpProbability.toFixed(4)),
    ensembleAgreement,
    confidence,
    detectedTool,
    topClasses,
    toolScores,
    matchedSignals,
    reason,
  };
}

export function computeUnifiedThreatScore(input: {
  mlProbability: number;
  consecutiveFlags: number;
  recentTabSwitches: number;
  recentPasteBlocks: number;
  recentSplitScreens: number;
}): {
  score: number;
  level: 'SAFE' | 'ELEVATED' | 'HIGH' | 'CRITICAL';
} {
  const mlPoints = Math.min(55, Math.round(Math.max(0, input.mlProbability) * 55));
  const streakPoints = Math.min(20, Math.max(0, input.consecutiveFlags) * 10);
  const switchPoints = Math.min(18, Math.max(0, input.recentTabSwitches) * 6);
  const pastePoints = Math.min(10, Math.max(0, input.recentPasteBlocks) * 5);
  const splitPoints = Math.min(12, Math.max(0, input.recentSplitScreens) * 12);

  const score = Math.min(
    100,
    mlPoints + streakPoints + switchPoints + pastePoints + splitPoints
  );

  const level: 'SAFE' | 'ELEVATED' | 'HIGH' | 'CRITICAL' =
    score >= 78
      ? 'CRITICAL'
      : score >= 52
      ? 'HIGH'
      : score >= 28
      ? 'ELEVATED'
      : 'SAFE';

  return { score, level };
}
