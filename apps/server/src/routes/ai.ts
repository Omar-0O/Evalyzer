import { Router } from 'express';
import { MEDICAL_DISCLAIMER } from '@evalyzer/shared';
import { analyzeSkinAwarenessImage, createGeminiSessionToken } from '../services/integrations.js';

export const aiRouter = Router();

// Mint short-lived Gemini Live ephemeral token so client never receives raw GEMINI_API_KEY
aiRouter.post('/token', async (_req, res) => {
  const tokenInfo = await createGeminiSessionToken();
  res.json({
    ...tokenInfo,
    disclaimer: MEDICAL_DISCLAIMER,
  });
});

// Transient educational skin awareness check (NFR-05: Image processed in memory and immediately discarded; never persisted!)
aiRouter.post('/awareness-check', async (req, res) => {
  const { imageBase64, selectedSkinType } = req.body || {};
  const hadImage = typeof imageBase64 === 'string' && imageBase64.length > 32;

  const analysis = await analyzeSkinAwarenessImage({
    imageBase64: hadImage ? imageBase64 : undefined,
    selectedSkinType,
  });

  res.json({
    processedTransiently: hadImage,
    imageStoredOnServer: false,
    analysisMode: analysis.analysisMode,
    educationalObservations: analysis.educationalObservations,
    disclaimer: MEDICAL_DISCLAIMER,
  });
});
