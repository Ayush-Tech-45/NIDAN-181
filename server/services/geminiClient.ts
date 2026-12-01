import { GoogleGenAI } from '@google/genai';

export const ROOT_CAUSE_GEMINI_MODEL = 'gemini-4-hydrogen';
export const FALLBACK_GEMINI_MODEL = 'gemini-3.1-flash-lite';

/**
 * Server-side Gemini client for Phase 4 Root Cause Intelligence Engine.
 * Never exposed to browser code; API keys remain strictly server-side.
 */
export function createServerGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function getIntelligenceEngineStatus(): {
  geminiConfigured: boolean;
  stageLabel: string;
  note: string;
  recommendedModel: string;
} {
  const client = createServerGeminiClient();
  return {
    geminiConfigured: client !== null,
    stageLabel: 'Phase 4 · Gemini AI Root Cause Engine',
    note:
      client !== null
        ? 'Server-side Gemini API is connected for structured root-cause synthesis, competing hypotheses, and preventive recommendations with human verification.'
        : 'Server-side Gemini integration is active, but GEMINI_API_KEY is not currently set in server secrets. Configure it in Settings > Secrets to run live cluster analysis.',
    recommendedModel: ROOT_CAUSE_GEMINI_MODEL,
  };
}
