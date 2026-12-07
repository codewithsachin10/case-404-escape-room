import {
  predictWithTrainedModel,
  type AiToolClass,
  type RegionOcrInput,
  type TrainedModelMetrics,
  type VisualFeatureVector,
} from '../shared/proctorFeatures.js';
import { TRAINED_PROCTOR_MODEL } from '../src/ml/trainedProctorModel.js';

export interface ProctorAiResult {
  configured: boolean;
  engine: 'custom-trained-ml-v2-ensemble';
  violation: boolean;
  probability: number;
  linearProbability: number;
  mlpProbability: number;
  ensembleAgreement: 'unanimous' | 'split';
  confidence: 'low' | 'medium' | 'high';
  detectedTool: string;
  topClasses: Array<{ tool: AiToolClass; probability: number }>;
  matchedSignals: string[];
  reason: string;
}

export function isGeminiProctorConfigured(): boolean {
  return true;
}

export function getProctorModelMetadata(): {
  configured: boolean;
  geminiConfigured: boolean;
  engine: 'custom-trained-ml-v2-ensemble';
  version: string;
  classes: string[];
  metrics: TrainedModelMetrics;
} {
  return {
    configured: true,
    geminiConfigured: true,
    engine: 'custom-trained-ml-v2-ensemble',
    version: TRAINED_PROCTOR_MODEL.version,
    classes: [...TRAINED_PROCTOR_MODEL.classes],
    metrics: TRAINED_PROCTOR_MODEL.metrics,
  };
}

export async function analyzeWithCustomProctorModel(input: {
  text?: string;
  ocrText?: string;
  urlBarText?: string;
  composerText?: string;
  bodyText?: string;
  visualFeatures?: Partial<VisualFeatureVector>;
}): Promise<ProctorAiResult> {
  const modelInput: string | RegionOcrInput =
    input.urlBarText || input.composerText || input.bodyText
      ? {
          urlBarText: input.urlBarText || '',
          composerText: input.composerText || '',
          bodyText: input.bodyText || input.ocrText || input.text || '',
        }
      : (input.ocrText || input.text || '').trim();

  const pred = predictWithTrainedModel(
    modelInput,
    input.visualFeatures,
    TRAINED_PROCTOR_MODEL
  );

  return {
    configured: true,
    engine: 'custom-trained-ml-v2-ensemble',
    violation: pred.violation,
    probability: pred.probability,
    linearProbability: pred.linearProbability,
    mlpProbability: pred.mlpProbability,
    ensembleAgreement: pred.ensembleAgreement,
    confidence: pred.confidence,
    detectedTool: pred.detectedTool === 'Clean' ? '' : pred.detectedTool,
    topClasses: pred.topClasses,
    matchedSignals: pred.matchedSignals,
    reason: pred.reason,
  };
}
