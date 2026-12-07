import type { VisualFeatureVector } from '../shared/proctorFeatures.js';
import {
  analyzeWithCustomProctorModel,
  getProctorModelMetadata,
} from '../server/proctorAi.js';

interface VercelReq {
  method?: string;
  body?: {
    text?: string;
    ocrText?: string;
    urlBarText?: string;
    composerText?: string;
    bodyText?: string;
    visualFeatures?: Partial<VisualFeatureVector>;
  };
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (payload: unknown) => void;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method === 'GET') {
    res.status(200).json(getProctorModelMetadata());
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const result = await analyzeWithCustomProctorModel({
    text: req.body?.text,
    ocrText: req.body?.ocrText,
    urlBarText: req.body?.urlBarText,
    composerText: req.body?.composerText,
    bodyText: req.body?.bodyText,
    visualFeatures: req.body?.visualFeatures,
  });
  res.status(200).json(result);
}
