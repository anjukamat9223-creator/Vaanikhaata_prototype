import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { mockParseIntent } from './src/mockNlu';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 8080;
const HAS_GEMINI_KEY = Boolean(process.env.GEMINI_API_KEY);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const app = express();
app.use(express.json({ limit: '15mb' }));

interface ParseVoiceBody {
  audioBase64?: string;
  mimeType?: string;
  text?: string;
  languageMode: 'hinglish' | 'kanglish';
  todaySales?: number;
  customers: Array<{ id: string; name: string; balance: number; limit: number }>;
  inventory: Array<{
    sku: string;
    name: string;
    aliases: string[];
    stock: number;
    minThreshold: number;
    unitPrice: number;
    unitLabel: string;
    supplier: string;
  }>;
}

app.post('/api/voice/parse', async (req, res) => {
  try {
    const body = req.body as ParseVoiceBody;
    const languageMode = body.languageMode === 'kanglish' ? 'kanglish' : 'hinglish';
    let transcript = (body.text ?? '').trim();
    let transcribeMs = 0;
    let transcribeEngine: 'gemini' | 'client' | 'none' = transcript ? 'client' : 'none';

    if (body.audioBase64 && HAS_GEMINI_KEY) {
      try {
        const t0 = performance.now();
        const langHint =
          languageMode === 'kanglish'
            ? 'The speaker is an Indian grocery shopkeeper speaking Kanglish (Kannada + English) at a busy store counter. Pay close attention to Kannada words and grammar mixed with English/Hindi loanwords — do not mishear Kannada phonemes as Hindi or Tamil ones.'
            : 'The speaker is an Indian grocery shopkeeper speaking Hinglish (Hindi + English) at a busy store counter.';

        const transcribeResponse = await ai.models.generateContent({
          model: 'gemini-4-neon',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: body.mimeType || 'audio/webm',
                  data: body.audioBase64,
                },
              },
              {
                text: `${langHint} Transcribe the spoken command accurately into clean Romanized text (using familiar English/Latin script for Hindi/Kannada words like "khate mein", "account nalli", "kilo", "Biscuit"). Return only the transcribed sentence.`,
              },
            ],
          },
        });
        transcribeMs = Math.round(performance.now() - t0);
        const geminiTranscript = (transcribeResponse.text ?? '').trim();
        if (geminiTranscript) {
          transcript = geminiTranscript;
          transcribeEngine = 'gemini';
        }
      } catch (transcribeErr) {
        // Gemini transcription unavailable (no billing, rate limit, network, etc).
        // Fall through to body.text (captured client-side via the Web Speech API) if present.
        console.warn('Gemini transcription failed, falling back to client text:', transcribeErr);
      }
    }

    if (!transcript) {
      res.status(400).json({
        error: 'No speech or command text was captured. Please try speaking again, or type the command.',
      });
      return;
    }

    const t1 = performance.now();
    let parsed: ReturnType<typeof mockParseIntent> | null = null;
    let parseMs = 0;
    let parseEngine: 'gemini' | 'mock' = 'mock';

    if (HAS_GEMINI_KEY) {
      try {
        const systemInstruction = `You are the voice parser for KiranaVoice, an Indian Kirana store counter assistant at Shree Ganesh Kirana.
Given a Romanized ${languageMode === 'kanglish' ? 'Kanglish (Kannada+English)' : 'Hinglish (Hindi+English)'} utterance from the shopkeeper, extract the structured counter intent using the store's customer list and SKU catalog.

Rules:
- Match customer names fuzzily (e.g., "Ramesh bhai" / "Ramesh anna" -> "Ramesh Kumar", "Anjali didi" / "Anjali akka" -> "Anjali", "Suresh" -> "Suresh Sharma").
- Match inventory items fuzzily using SKU names and aliases. If an item has a known unitPrice in the catalog, compute item total = qty * unitPrice.
- If the speaker mentions a direct rupee amount (e.g. "500 rupaye jama kiye" or "200 rupees udhaar"), use that exact amount.
- Intent types:
  - "add_udhaar": Adding items or an amount onto a customer's credit (khata/udhaar) ledger.
  - "record_payment": Customer paying back / settling part of their udhaar balance ("jama kiye", "paid", "vaapas diya", "kottru").
  - "check_stock": Checking stock or requesting a supplier reorder ("kitna bacha hai", "estu ide", "order lagao", "reorder").
  - "cash_sale": Recording a direct cash/UPI sale without udhaar ("cash", "nagad", "gpay", "upi").
  - "daily_summary": Owner asks for an end-of-day recap ("aaj ka hisaab sunao", "business summary batao", "lekka heli"). No customer/amount needed — instead report today's total sales (₹${body.todaySales ?? 0}), total udhaar outstanding across all customers, how many customers are over their credit limit, and how many catalog items are below their stock threshold.
- Compose a crisp, natural ${languageMode === 'kanglish' ? 'Kanglish' : 'Hinglish'} spoken read-back confirmation sentence ending with "Confirm karein?" (Hinglish) or "Confirm maadona?" (Kanglish) — or for check_stock, stating stock left and any queued PO — or for daily_summary, a short spoken recap sentence with no confirm prompt.
- Keep summaryBadge short (e.g. "+₹320", "-₹500", "4 left", "₹180 Cash", "₹14,820 Today").`;

        const parseResponse = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: JSON.stringify({
            utterance: transcript,
            languageMode,
            customers: body.customers,
            inventory: body.inventory,
          }),
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                intent: {
                  type: Type.STRING,
                  description: 'One of: add_udhaar, record_payment, check_stock, cash_sale, daily_summary, unknown',
                },
                customerId: { type: Type.STRING, description: 'Matched customer id or empty string if none' },
                customerName: { type: Type.STRING, description: 'Matched or spoken customer name, or empty string' },
                amount: {
                  type: Type.NUMBER,
                  description: 'Total rupee amount for udhaar, payment, or cash sale (0 for stock check)',
                },
                items: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      sku: { type: Type.STRING },
                      name: { type: Type.STRING },
                      qty: { type: Type.NUMBER },
                      lineTotal: { type: Type.NUMBER },
                    },
                    required: ['sku', 'name', 'qty', 'lineTotal'],
                  },
                },
                confidence: { type: Type.NUMBER, description: 'Confidence score between 0.0 and 1.0' },
                detectedLang: { type: Type.STRING, description: 'Detected code-mix code such as hi-en or ta-en' },
                summaryBadge: { type: Type.STRING, description: 'Compact badge like +₹320, -₹500, or 4 left' },
                readbackText: {
                  type: Type.STRING,
                  description: 'Natural Hinglish or Kanglish confirmation read-back sentence',
                },
              },
              required: [
                'intent', 'customerId', 'customerName', 'amount', 'items',
                'confidence', 'detectedLang', 'summaryBadge', 'readbackText',
              ],
            },
          },
        });
        parseMs = Math.round(performance.now() - t1);
        parsed = JSON.parse((parseResponse.text ?? '{}').trim());
        parseEngine = 'gemini';
      } catch (parseErr) {
        console.warn('Gemini intent parse failed, falling back to local mock NLU:', parseErr);
      }
    }

    if (!parsed) {
      const t2 = performance.now();
      parsed = mockParseIntent(transcript, languageMode, body.customers, body.inventory, {
        todaySales: body.todaySales,
      });
      parseMs = Math.round(performance.now() - t2);
      parseEngine = 'mock';
    }

    res.json({
      transcript,
      parsed,
      timings: { transcribeMs, parseMs },
      engines: { transcribe: transcribeEngine, parse: parseEngine },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to parse voice command';
    res.status(500).json({ error: message });
  }
});

app.post('/api/voice/tts', async (req, res) => {
  const { text } = req.body as { text?: string };
  if (!text?.trim()) {
    res.status(400).json({ error: 'Text is required for TTS read-back.' });
    return;
  }

  if (!HAS_GEMINI_KEY) {
    // No Gemini key configured — tell the client to use the browser's own
    // speechSynthesis voice instead of erroring out.
    res.json({ fallback: true, text: text.trim() });
    return;
  }

  try {
    const response = await ttsAi.models.generateContent({
      model: 'gemini-4-neon',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: text.trim(),
              speechMetadata: {
                style: 'Clear, helpful, conversational Indian grocery counter assistant',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      res.json({ fallback: true, text: text.trim() });
      return;
    }

    res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
  } catch (err) {
    console.warn('Gemini TTS failed, falling back to browser speechSynthesis:', err);
    res.json({ fallback: true, text: text.trim() });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KiranaVoice Counter Cockpit listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
