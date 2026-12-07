import {
  DEFAULT_VISUAL_FEATURES,
  predictWithTrainedModel,
  sigmoid,
  vectorizeInput,
  type MlPredictionResult,
  type RegionOcrInput,
  type VisualFeatureVector,
} from '../../shared/proctorFeatures.js';
import { TRAINED_PROCTOR_MODEL } from './trainedProctorModel.js';

const ONLINE_DELTAS_KEY = 'case404_ml_v2_online_deltas';

interface OnlineDeltaStore {
  weightDeltas: Record<number, number>;
  biasDelta: number;
  feedbackCount: number;
}

export interface LocalProctorScanResult extends MlPredictionResult {
  configured: boolean;
  regions: {
    urlBarText: string;
    composerText: string;
    bodyText: string;
  };
  ocrText: string;
  ocrSnippet: string;
  visualFeatures: VisualFeatureVector;
  inferenceMs: number;
  fastPathUsed: boolean;
}

function loadOnlineDeltas(): OnlineDeltaStore {
  if (typeof localStorage === 'undefined') {
    return { weightDeltas: {}, biasDelta: 0, feedbackCount: 0 };
  }
  try {
    const raw = localStorage.getItem(ONLINE_DELTAS_KEY);
    if (!raw) return { weightDeltas: {}, biasDelta: 0, feedbackCount: 0 };
    const parsed = JSON.parse(raw) as Partial<OnlineDeltaStore>;
    return {
      weightDeltas: parsed.weightDeltas ?? {},
      biasDelta: typeof parsed.biasDelta === 'number' ? parsed.biasDelta : 0,
      feedbackCount: typeof parsed.feedbackCount === 'number' ? parsed.feedbackCount : 0,
    };
  } catch {
    return { weightDeltas: {}, biasDelta: 0, feedbackCount: 0 };
  }
}

function saveOnlineDeltas(store: OnlineDeltaStore): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(ONLINE_DELTAS_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota
  }
}

export function getOnlineTrainingStats(): { feedbackCount: number } {
  return { feedbackCount: loadOnlineDeltas().feedbackCount };
}

export function resetOnlineFeedback(): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(ONLINE_DELTAS_KEY);
}

/**
 * Fine-tunes the V2 Ensemble online using Human Chief Inspector
 * Confirm AI / Mark Safe corrections, persisted locally in the Admin browser.
 */
export function trainOnlineFeedback(
  input: string | RegionOcrInput,
  visualFeatures: VisualFeatureVector | undefined,
  isViolation: boolean
): { feedbackCount: number } {
  const store = loadOnlineDeltas();
  const vec = vectorizeInput(input, visualFeatures, TRAINED_PROCTOR_MODEL);
  const y = isViolation ? 1 : 0;
  const lr = 0.42;
  const steps = 14;

  for (let step = 0; step < steps; step++) {
    let z = TRAINED_PROCTOR_MODEL.binaryBias + store.biasDelta;
    for (const [idx, val] of vec.entries()) {
      const w =
        (TRAINED_PROCTOR_MODEL.binaryWeights[idx] ?? 0) +
        (store.weightDeltas[idx] ?? 0);
      z += w * val;
    }
    const p = sigmoid(z);
    const err = p - y;
    store.biasDelta -= lr * 0.35 * err;
    for (const [idx, val] of vec.entries()) {
      const nextDelta = (store.weightDeltas[idx] ?? 0) * 0.99 - lr * err * val;
      store.weightDeltas[idx] = Number(nextDelta.toFixed(5));
    }
  }

  store.biasDelta = Number(store.biasDelta.toFixed(5));
  store.feedbackCount += 1;
  saveOnlineDeltas(store);
  return { feedbackCount: store.feedbackCount };
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode screenshot image.'));
    img.src = dataUrl;
  });
}

/**
 * Computes all 16 structural layout & brand-color visual signature features
 * on a fast 160x90 downsample (<4ms).
 */
export function extractVisualFeaturesFromImage(
  img: HTMLImageElement
): { visual: VisualFeatureVector; meanLuma: number } {
  const w = 160;
  const h = 90;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { visual: { ...DEFAULT_VISUAL_FEATURES }, meanLuma: 128 };
  }

  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  let darkPixels = 0;
  let totalLuma = 0;
  let leftSum = 0;
  let leftCnt = 0;
  let rightSum = 0;
  let rightCnt = 0;
  let mainSum = 0;
  let mainCnt = 0;
  let topSum = 0;
  let topCnt = 0;
  let bottomBoxSum = 0;
  let bottomBoxCnt = 0;

  let centerSeamEdges = 0;
  let centerLeftLuma = 0;
  let centerLeftCnt = 0;
  let centerRightLuma = 0;
  let centerRightCnt = 0;
  let alternatingRowBands = 0;
  let prevRowMean = -1;
  let codeCardPixels = 0;

  let chatgptTeal = 0;
  let geminiVioletBlue = 0;
  let claudeWarm = 0;
  let perplexityCyan = 0;
  let deepseekBlue = 0;
  let cursorPurple = 0;
  let case404Amber = 0;
  let edgeHits = 0;

  const totalPixels = w * h;

  for (let y = 0; y < h; y++) {
    let rowSum = 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;

      totalLuma += luma;
      rowSum += luma;
      if (luma < 90) darkPixels++;

      if (y < h * 0.13) {
        topSum += luma;
        topCnt++;
      } else if (x < w * 0.18) {
        leftSum += luma;
        leftCnt++;
      } else if (x > w * 0.8) {
        rightSum += luma;
        rightCnt++;
      } else {
        mainSum += luma;
        mainCnt++;
      }

      if (y > h * 0.72 && x > w * 0.24 && x < w * 0.84) {
        bottomBoxSum += luma;
        bottomBoxCnt++;
      }

      // Split-screen seam detection near center column (x in 45%..55%)
      if (x >= w * 0.44 && x <= w * 0.50) {
        centerLeftLuma += luma;
        centerLeftCnt++;
      } else if (x > w * 0.50 && x <= w * 0.56) {
        centerRightLuma += luma;
        centerRightCnt++;
      }
      if (x >= w * 0.47 && x <= w * 0.53 && y > h * 0.15 && y < h * 0.92 && x > 0) {
        const prevIdx = i - 4;
        const pLuma =
          0.299 * data[prevIdx] + 0.587 * data[prevIdx + 1] + 0.114 * data[prevIdx + 2];
        if (Math.abs(luma - pLuma) > 30) centerSeamEdges++;
      }

      // Syntax-tinted card / rounded dark-card pixels inside main body
      if (y > h * 0.2 && x > w * 0.2 && x < w * 0.8 && luma > 18 && luma < 45) {
        codeCardPixels++;
      }

      // Brand hue buckets
      if (g > 125 && b > 105 && r < 70 && Math.abs(g - b) < 55) chatgptTeal++;
      if (b > 155 && (r > 95 || g > 110) && r < 185) geminiVioletBlue++;
      if (r > 175 && g > 105 && g < 185 && b < 130) claudeWarm++;
      if (g > 155 && b > 165 && r < 75) perplexityCyan++;
      if (b > 165 && r < 95 && g > 85 && g < 175) deepseekBlue++;
      if (r > 120 && b > 175 && g < 110) cursorPurple++;
      if (r > 195 && g > 135 && g < 200 && b < 75) case404Amber++;

      if (x > 0) {
        const prevIdx = i - 4;
        const prevLuma =
          0.299 * data[prevIdx] + 0.587 * data[prevIdx + 1] + 0.114 * data[prevIdx + 2];
        if (Math.abs(luma - prevLuma) > 28) edgeHits++;
      }
    }

    if (y > h * 0.15 && y < h * 0.85) {
      const rowMean = rowSum / w;
      if (prevRowMean >= 0 && Math.abs(rowMean - prevRowMean) > 10) {
        alternatingRowBands++;
      }
      prevRowMean = rowMean;
    }
  }

  const meanLuma = totalLuma / totalPixels;
  const meanLeft = leftSum / Math.max(1, leftCnt);
  const meanRight = rightSum / Math.max(1, rightCnt);
  const meanMain = mainSum / Math.max(1, mainCnt);
  const meanTop = topSum / Math.max(1, topCnt);
  const meanBottom = bottomBoxSum / Math.max(1, bottomBoxCnt);
  const centerContrast = Math.abs(
    centerLeftLuma / Math.max(1, centerLeftCnt) -
      centerRightLuma / Math.max(1, centerRightCnt)
  );
  const splitSeamScore = Math.min(
    1,
    centerContrast / 38 * 0.55 + (centerSeamEdges / Math.max(1, h * 0.77)) * 0.45
  );

  const clamp01 = (v: number) => Number(Math.max(0, Math.min(1, v)).toFixed(3));

  const visual: VisualFeatureVector = {
    darkMode: clamp01((darkPixels / totalPixels) * 1.2),
    leftSidebarContrast: clamp01(Math.abs(meanLeft - meanMain) / 42),
    rightSidebarContrast: clamp01(Math.abs(meanRight - meanMain) / 42),
    bottomComposerContrast: clamp01(Math.abs(meanBottom - meanMain) / 36),
    topTabBarContrast: clamp01(Math.abs(meanTop - meanMain) / 38),
    splitScreenSeam: clamp01(splitSeamScore),
    chatBubbleRhythm: clamp01(alternatingRowBands / 18),
    codeBlockCardRatio: clamp01((codeCardPixels / totalPixels) * 3.2),
    chatgptTeal: clamp01((chatgptTeal / totalPixels) * 28),
    geminiVioletBlue: clamp01((geminiVioletBlue / totalPixels) * 18),
    claudeWarm: clamp01((claudeWarm / totalPixels) * 18),
    perplexityCyan: clamp01((perplexityCyan / totalPixels) * 24),
    deepseekBlue: clamp01((deepseekBlue / totalPixels) * 20),
    cursorPurple: clamp01((cursorPurple / totalPixels) * 26),
    case404Amber: clamp01((case404Amber / totalPixels) * 26),
    textEdgeDensity: clamp01((edgeHits / totalPixels) * 3.5),
  };

  return { visual, meanLuma };
}

/**
 * Crops an exact Region of Interest (e.g. URL/Tab Bar, Composer, or Body),
 * upscales small UI fonts cleanly, and applies adaptive dark-mode inversion
 * based on that specific region's local luminance.
 */
function preprocessRoiForOcr(
  img: HTMLImageElement,
  roi: { sx: number; sy: number; sw: number; sh: number },
  targetWidth: number
): HTMLCanvasElement {
  const sx = Math.round(img.naturalWidth * roi.sx);
  const sy = Math.round(img.naturalHeight * roi.sy);
  const sw = Math.max(8, Math.round(img.naturalWidth * roi.sw));
  const sh = Math.max(8, Math.round(img.naturalHeight * roi.sh));

  const scale = targetWidth / sw;
  const dw = Math.max(16, Math.round(sw * scale));
  const dh = Math.max(16, Math.round(sh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = dw;
  canvas.height = dh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);

  const imgData = ctx.getImageData(0, 0, dw, dh);
  const px = imgData.data;

  // Measure ROI local luminance (handles dark browser header + white web body!)
  let lumaSum = 0;
  const lumas = new Float32Array(px.length / 4);
  for (let i = 0, p = 0; i < px.length; i += 4, p++) {
    const l = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    lumas[p] = l;
    lumaSum += l;
  }
  const localMean = lumaSum / Math.max(1, lumas.length);
  const invert = localMean < 128;

  for (let i = 0, p = 0; i < px.length; i += 4, p++) {
    let g = lumas[p];
    if (invert) g = 255 - g;
    const stretched = Math.max(0, Math.min(255, (g - 128) * 1.5 + 128));
    px[i] = stretched;
    px[i + 1] = stretched;
    px[i + 2] = stretched;
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

type TesseractWorkerLike = {
  recognize: (image: HTMLCanvasElement | string) => Promise<{ data: { text: string } }>;
};

let workerPromise: Promise<TesseractWorkerLike> | null = null;

async function getOcrWorker(): Promise<TesseractWorkerLike> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const mod = await import('tesseract.js');
      const createWorkerFn = mod.createWorker ?? mod.default?.createWorker;
      if (!createWorkerFn) {
        throw new Error('Tesseract createWorker unavailable.');
      }
      const worker = await createWorkerFn('eng');
      return worker as unknown as TesseractWorkerLike;
    })();
  }
  return workerPromise;
}

/**
 * Runs 3-Zone Cascaded ROI OCR + 16-Feature Vision + V2 Linear/MLP Ensemble.
 * Zone 1 (Top URL & Browser Tabs) runs first as a Fast-Path early-exit if probability >= 0.90.
 */
export async function analyzeScreenLocally(
  imageDataUrl: string
): Promise<LocalProctorScanResult> {
  const started = performance.now();
  const img = await loadImage(imageDataUrl);
  const { visual } = extractVisualFeaturesFromImage(img);
  const deltas = loadOnlineDeltas();

  let urlBarText = '';
  let composerText = '';
  let bodyText = '';
  let fastPathUsed = false;

  try {
    const worker = await getOcrWorker();

    // Zone 1: Top Browser Tabs & Address Bar (upscaled cleanly for tiny 11px tab titles)
    const topCanvas = preprocessRoiForOcr(
      img,
      { sx: 0, sy: 0, sw: 1, sh: 0.14 },
      Math.min(1800, Math.max(1280, Math.round(img.naturalWidth * 1.5)))
    );
    const topRes = await worker.recognize(topCanvas);
    urlBarText = (topRes.data?.text || '').replace(/\s+/g, ' ').trim();

    const quickPred = predictWithTrainedModel(
      { urlBarText, composerText: '', bodyText: '' },
      visual,
      TRAINED_PROCTOR_MODEL,
      deltas.weightDeltas,
      deltas.biasDelta
    );

    if (quickPred.violation && quickPred.probability >= 0.90 && quickPred.detectedTool !== 'Clean') {
      fastPathUsed = true;
      const inferenceMs = Math.max(1, Math.round(performance.now() - started));
      const ocrText = urlBarText;
      return {
        configured: true,
        ...quickPred,
        regions: { urlBarText, composerText: '', bodyText: '' },
        ocrText,
        ocrSnippet: `[FAST-PATH URL/TAB] ${ocrText.slice(0, 200)}`,
        visualFeatures: visual,
        inferenceMs,
        fastPathUsed,
      };
    }

    // Zone 2: Bottom Prompt / Chat Composer Bar (y = 74%..96%)
    const cmpCanvas = preprocessRoiForOcr(
      img,
      { sx: 0.14, sy: 0.74, sw: 0.78, sh: 0.22 },
      1200
    );
    const cmpRes = await worker.recognize(cmpCanvas);
    composerText = (cmpRes.data?.text || '').replace(/\s+/g, ' ').trim();

    // Zone 3: Main Page Body (y = 14%..76%)
    const bodyCanvas = preprocessRoiForOcr(
      img,
      { sx: 0, sy: 0.14, sw: 1, sh: 0.62 },
      Math.min(1280, img.naturalWidth)
    );
    const bodyRes = await worker.recognize(bodyCanvas);
    bodyText = (bodyRes.data?.text || '').replace(/\s+/g, ' ').trim();
  } catch (err) {
    console.warn('[localProctorEngine] ROI OCR skipped/failed:', err);
  }

  const pred = predictWithTrainedModel(
    { urlBarText, composerText, bodyText },
    visual,
    TRAINED_PROCTOR_MODEL,
    deltas.weightDeltas,
    deltas.biasDelta
  );

  const ocrText = [urlBarText, composerText, bodyText].filter(Boolean).join(' | ');
  const inferenceMs = Math.max(1, Math.round(performance.now() - started));
  const ocrSnippet =
    ocrText.length > 240 ? `${ocrText.slice(0, 240)}…` : ocrText || '(no readable text in frame)';

  return {
    configured: true,
    ...pred,
    regions: { urlBarText, composerText, bodyText },
    ocrText,
    ocrSnippet,
    visualFeatures: visual,
    inferenceMs,
    fastPathUsed,
  };
}

export function analyzeTextLocally(
  text: string,
  urlBarText = ''
): MlPredictionResult {
  const deltas = loadOnlineDeltas();
  return predictWithTrainedModel(
    urlBarText ? { urlBarText, bodyText: text } : text,
    undefined,
    TRAINED_PROCTOR_MODEL,
    deltas.weightDeltas,
    deltas.biasDelta
  );
}
