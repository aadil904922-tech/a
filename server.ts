import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function getApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return key;
}

function createTextClient(apiKey: string) {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function createGenieClient(apiKey: string) {
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      timeout: 10_000,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function extractText(interaction: unknown): string {
  const obj = interaction as {
    output_text?: string;
    steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
  };
  if (typeof obj.output_text === 'string' && obj.output_text.trim().length > 0) {
    return obj.output_text.trim();
  }
  if (Array.isArray(obj.steps)) {
    let combined = '';
    for (const step of obj.steps) {
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const part of step.content) {
          if (part?.type === 'text' && typeof part.text === 'string') {
            combined += part.text;
          }
        }
      }
    }
    return combined.trim();
  }
  return '';
}

function parseJsonObject<T>(raw: string): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    const fenced = raw.match(/```json\s*([\s\S]*?)\s*```/i) || raw.match(/(\{[\s\S]*\})/);
    if (!fenced) return null;
    try {
      return JSON.parse(fenced[1]) as T;
    } catch {
      return null;
    }
  }
}

function mapGeminiError(err: unknown, isGenie = false): { status: number; error: string; requiresPaidKey: boolean } {
  const message = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const lower = message.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('invalid api key') || lower.includes('400')) {
    return {
      status: 400,
      error: isGenie
        ? 'Live world generation needs a valid billing-enabled Gemini API key in Settings > Secrets.'
        : 'The Gemini API key appears invalid. Please check Settings > Secrets.',
      requiresPaidKey: isGenie,
    };
  }
  if (lower.includes('permission_denied') || lower.includes('403') || lower.includes('billing') || lower.includes('free tier')) {
    return {
      status: 403,
      error: isGenie
        ? 'Genie 4 interactive worlds require a paid billing-enabled API key. Add one in Settings > Secrets to launch live WebRTC worlds.'
        : 'Permission denied by the Gemini API. Please check your key in Settings > Secrets.',
      requiresPaidKey: true,
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      error: isGenie
        ? 'Genie 4 quota is unavailable on the current key (free tier has zero Genie 4 quota). Select a billing-enabled key in Settings > Secrets.'
        : 'Rate limit or quota reached for the Gemini API. Please wait a moment or upgrade your key quota in Settings > Secrets.',
      requiresPaidKey: isGenie,
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      error: isGenie
        ? 'Genie 4 (models/genie-4) is not enabled for this API key. Ensure a paid Gemini API key is configured in Settings > Secrets.'
        : 'The requested Gemini model was not found for this API key.',
      requiresPaidKey: isGenie,
    };
  }

  return {
    status: 502,
    error: isGenie
      ? `Unable to start Genie 4 session: ${message.slice(0, 220)}`
      : `AI request failed: ${message.slice(0, 220)}`,
    requiresPaidKey: false,
  };
}

function asTrimmedString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, hasApiKey: Boolean(getApiKey()) });
  });

  // 1. Genie 4 Live World session creation & ephemeral auth token minting (v1beta)
  app.post('/api/genie/session', async (_req, res) => {
    const apiKey = getApiKey();
    if (!apiKey) {
      res.status(403).json({
        error: 'No Gemini API key is configured. Genie 4 live worlds require a paid billing-enabled API key in Settings > Secrets.',
        requiresPaidKey: true,
      });
      return;
    }

    try {
      const genieAi = createGenieClient(apiKey);
      const interaction = await withTimeout(
        genieAi.interactions.create({
          model: 'models/genie-4',
          api_version: 'v1beta',
        }),
        9_000,
        'Genie 4 timed out. Live worlds require a billing-enabled API key in Settings > Secrets.',
      );
      const tokenResp = await withTimeout(
        genieAi.interactions.authTokens.create(interaction.id, {
          api_version: 'v1beta',
        }),
        6_000,
        'Timed out minting ephemeral session token.',
      );
      res.json({
        interactionId: interaction.id,
        authToken: tokenResp.auth_token,
      });
    } catch (err) {
      const mapped = mapGeminiError(err, true);
      res.status(mapped.status).json({
        error: mapped.error,
        requiresPaidKey: mapped.requiresPaidKey,
      });
    }
  });

  // 2. Inner-Thought Mirror Companion
  app.post('/api/ai/companion', async (req, res) => {
    const apiKey = getApiKey();
    if (!apiKey) {
      res.status(403).json({
        error: 'Gemini API key is not configured. Add one in Settings > Secrets to use the live Thought Mirror.',
      });
      return;
    }

    const message = asTrimmedString(req.body?.message, 2000);
    const previousInteractionId = asTrimmedString(req.body?.previousInteractionId, 200);
    if (!message) {
      res.status(400).json({ error: 'Please enter a thought before sending.' });
      return;
    }

    try {
      const ai = createTextClient(apiKey);
      const params: Parameters<typeof ai.interactions.create>[0] = {
        model: 'gemini-helium',
        input: message,
        system_instruction:
          'You are a calm, lucid reflective companion inside a personal operating system called Antara OS. Mirror the user\'s inner thoughts back clearly without toxic positivity, clinical jargon, or roleplay clichés. Notice the tension, assumption, or quiet priority underneath what they wrote, respond in 2–4 concise sentences, and end with one sharp, gentle question that helps them see themselves more clearly. Match the user\'s language naturally (English, Hindi, or Hinglish).',
        generation_config: { thinking_level: 'low' },
      };
      if (previousInteractionId) {
        params.previous_interaction_id = previousInteractionId;
      }
      const interaction = await ai.interactions.create({ ...params, stream: false });
      const reply = extractText(interaction);
      if (!reply) {
        res.status(502).json({ error: 'Received an empty response from Gemini.' });
        return;
      }
      res.json({
        reply,
        interactionId: 'id' in interaction ? interaction.id : undefined,
      });
    } catch (err) {
      const mapped = mapGeminiError(err, false);
      res.status(mapped.status).json({ error: mapped.error });
    }
  });

  // 3. Dream Recorder & World Prompt Composer
  app.post('/api/ai/dream', async (req, res) => {
    const apiKey = getApiKey();
    if (!apiKey) {
      res.status(403).json({
        error: 'Gemini API key is not configured. Add one in Settings > Secrets to analyze dreams and compose world prompts.',
      });
      return;
    }

    const notes = asTrimmedString(req.body?.notes, 2500);
    if (!notes) {
      res.status(400).json({ error: 'Please describe your dream recollection first.' });
      return;
    }

    try {
      const ai = createTextClient(apiKey);
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Dream recollection:\n${notes}`,
        system_instruction:
          'Analyze this dream recollection and return JSON matching the schema. Extract 2-4 crisp visual themes, a single calm mood word, a grounded 2-sentence reflection on the imagery (no fortune-telling), and a vivid first-person continuous-POV interactive world prompt suitable for Genie 4 (include tactile atmosphere, lighting, and physical ambient contact sounds; avoid music soundtrack, hum, or drone).',
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            mood: { type: 'string' },
            themes: { type: 'array', items: { type: 'string' } },
            reflection: { type: 'string' },
            worldPrompt: { type: 'string' },
          },
          required: ['title', 'mood', 'themes', 'reflection', 'worldPrompt'],
        },
      });
      const parsed = parseJsonObject<{
        title: string;
        mood: string;
        themes: string[];
        reflection: string;
        worldPrompt: string;
      }>(extractText(interaction));
      if (!parsed || !parsed.title || !parsed.worldPrompt) {
        res.status(502).json({ error: 'Could not parse structured dream analysis.' });
        return;
      }
      res.json(parsed);
    } catch (err) {
      const mapped = mapGeminiError(err, false);
      res.status(mapped.status).json({ error: mapped.error });
    }
  });

  // 4. Life & Career Path Simulator
  app.post('/api/ai/lifesim', async (req, res) => {
    const apiKey = getApiKey();
    if (!apiKey) {
      res.status(403).json({
        error: 'Gemini API key is not configured. Add one in Settings > Secrets to simulate career paths.',
      });
      return;
    }

    const currentRole = asTrimmedString(req.body?.currentRole, 200);
    const strengths = asTrimmedString(req.body?.strengths, 500);
    const dilemma = asTrimmedString(req.body?.dilemma, 800);
    if (!currentRole || !dilemma) {
      res.status(400).json({ error: 'Please share your current situation and the decision you want to test.' });
      return;
    }

    try {
      const ai = createTextClient(apiKey);
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Current path: ${currentRole}\nStrengths & interests: ${strengths || 'Not specified'}\nDecision or curiosity: ${dilemma}`,
        system_instruction:
          'Generate 3 distinct, realistic 5-year branching life/career paths based on the user input. Be specific and honest about trade-offs (avoid hype or fake numeric percentages). Return JSON matching the schema.',
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            paths: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  horizon: { type: 'string' },
                  dailyReality: { type: 'string' },
                  upside: { type: 'string' },
                  tradeoff: { type: 'string' },
                  firstStep: { type: 'string' },
                },
                required: ['title', 'horizon', 'dailyReality', 'upside', 'tradeoff', 'firstStep'],
              },
            },
          },
          required: ['summary', 'paths'],
        },
      });
      const parsed = parseJsonObject<{
        summary: string;
        paths: Array<{
          title: string;
          horizon: string;
          dailyReality: string;
          upside: string;
          tradeoff: string;
          firstStep: string;
        }>;
      }>(extractText(interaction));
      if (!parsed || !Array.isArray(parsed.paths) || parsed.paths.length === 0) {
        res.status(502).json({ error: 'Could not generate branching life paths.' });
        return;
      }
      res.json(parsed);
    } catch (err) {
      const mapped = mapGeminiError(err, false);
      res.status(mapped.status).json({ error: mapped.error });
    }
  });

  // 5. Pantry Cookbook Recipe Generator
  app.post('/api/ai/recipe', async (req, res) => {
    const apiKey = getApiKey();
    if (!apiKey) {
      res.status(403).json({
        error: 'Gemini API key is not configured. Add one in Settings > Secrets to generate recipes.',
      });
      return;
    }

    const rawIngredients = Array.isArray(req.body?.ingredients) ? req.body.ingredients : [];
    const ingredients = rawIngredients
      .map((item: unknown) => asTrimmedString(item, 60))
      .filter(Boolean)
      .slice(0, 25);
    const dietary = asTrimmedString(req.body?.dietary, 80);

    if (ingredients.length === 0) {
      res.status(400).json({ error: 'Add at least one ingredient from your fridge or pantry.' });
      return;
    }

    try {
      const ai = createTextClient(apiKey);
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Available ingredients: ${ingredients.join(', ')}\nDietary preference: ${dietary || 'None'}`,
        system_instruction:
          'You are a practical home cook. Create one delicious, realistic recipe using primarily the listed ingredients (plus basic pantry staples like oil, salt, pepper, water). Keep instructions crisp and actionable. Return JSON matching the schema.',
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            prepMinutes: { type: 'number' },
            cookMinutes: { type: 'number' },
            servings: { type: 'number' },
            summary: { type: 'string' },
            ingredients: { type: 'array', items: { type: 'string' } },
            steps: { type: 'array', items: { type: 'string' } },
            swapTip: { type: 'string' },
          },
          required: ['title', 'prepMinutes', 'cookMinutes', 'servings', 'summary', 'ingredients', 'steps', 'swapTip'],
        },
      });
      const parsed = parseJsonObject<{
        title: string;
        prepMinutes: number;
        cookMinutes: number;
        servings: number;
        summary: string;
        ingredients: string[];
        steps: string[];
        swapTip: string;
      }>(extractText(interaction));
      if (!parsed || !parsed.title || !Array.isArray(parsed.steps)) {
        res.status(502).json({ error: 'Could not parse recipe output.' });
        return;
      }
      res.json(parsed);
    } catch (err) {
      const mapped = mapGeminiError(err, false);
      res.status(mapped.status).json({ error: mapped.error });
    }
  });

  // 6. Anticipatory Task Organizer
  app.post('/api/ai/tasks', async (req, res) => {
    const apiKey = getApiKey();
    if (!apiKey) {
      res.status(403).json({
        error: 'Gemini API key is not configured. Add one in Settings > Secrets to generate anticipatory tasks.',
      });
      return;
    }

    const brainDump = asTrimmedString(req.body?.brainDump, 1500);
    if (!brainDump) {
      res.status(400).json({ error: 'Write what is on your mind first.' });
      return;
    }

    try {
      const ai = createTextClient(apiKey);
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Current context and loose thoughts:\n${brainDump}`,
        system_instruction:
          'Anticipate 3–5 concrete, high-leverage next tasks before the user forgets them. Assign realistic priority ("high", "medium", "low") and estimated minutes. Keep each task concise and action-first. Return JSON matching the schema.',
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'object',
          properties: {
            tasks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  reason: { type: 'string' },
                  priority: { type: 'string', enum: ['high', 'medium', 'low'] },
                  minutes: { type: 'number' },
                },
                required: ['title', 'reason', 'priority', 'minutes'],
              },
            },
          },
          required: ['tasks'],
        },
      });
      const parsed = parseJsonObject<{
        tasks: Array<{ title: string; reason: string; priority: 'high' | 'medium' | 'low'; minutes: number }>;
      }>(extractText(interaction));
      if (!parsed || !Array.isArray(parsed.tasks)) {
        res.status(502).json({ error: 'Could not organize tasks from your note.' });
        return;
      }
      res.json(parsed);
    } catch (err) {
      const mapped = mapGeminiError(err, false);
      res.status(mapped.status).json({ error: mapped.error });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((req, res, next) => {
        if (req.method === 'GET' && !req.path.startsWith('/api/')) {
          res.sendFile(path.join(distDir, 'index.html'));
          return;
        }
        next();
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Antara OS server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
