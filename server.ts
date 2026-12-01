import "dotenv/config";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import { MAX_SCRIPT_WORDS, type AdamStyleId } from "./src/types.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ADAM_STYLE_PROMPTS: Record<AdamStyleId, string> = {
  narrator:
    "Deep, warm, authoritative American male narrator voice (Adam). Confident, rich baritone clarity suitable for documentaries and audiobooks.",
  conversational:
    "Warm, approachable, articulate male studio host (Adam). Natural everyday rhythm, friendly and engaging baritone presence.",
  dramatic:
    "Deep, cinematic, resonant male trailer voice (Adam). Measured gravity, deliberate pacing, and commanding emotional weight.",
  calm:
    "Soft-spoken, grounded, soothing male baritone voice (Adam). Gentle, unhurried studio close-mic warmth and steady composure.",
};

const VALID_VOCAL_TAGS = ["<breath>", "<laugh>", "<gasp>"] as const;
const VALID_DELIVERY_TAGS = [
  "[pause]",
  "[warm]",
  "[serious]",
  "[excited]",
  "[whisper]",
  "[dramatic]",
  "[calm]",
] as const;

const AUTO_TAG_CHUNK_WORDS = 650;
const TTS_CHUNK_WORDS = 240;
const CHUNK_CONCURRENCY = 3;

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Add it in Settings > Secrets to generate speech."
    );
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastErr = err;
      const status =
        typeof err === "object" && err !== null && "status" in err
          ? Number((err as { status?: number }).status)
          : undefined;
      const isTransient = status === 429 || (status !== undefined && status >= 500);
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastErr;
}

function splitTextIntoChunks(text: string, maxWordsPerChunk: number): string[] {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const units: string[] = [];

  for (const para of paragraphs) {
    if (countWords(para) <= maxWordsPerChunk) {
      units.push(para);
      continue;
    }

    const sentences = para
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const sentence of sentences) {
      if (countWords(sentence) <= maxWordsPerChunk) {
        units.push(sentence);
      } else {
        const words = sentence.split(/\s+/);
        for (let i = 0; i < words.length; i += maxWordsPerChunk) {
          units.push(words.slice(i, i + maxWordsPerChunk).join(" "));
        }
      }
    }
  }

  const chunks: string[] = [];
  let currentParts: string[] = [];
  let currentWordCount = 0;

  for (const unit of units) {
    const unitWords = countWords(unit);
    if (currentParts.length > 0 && currentWordCount + unitWords > maxWordsPerChunk) {
      chunks.push(currentParts.join(" "));
      currentParts = [unit];
      currentWordCount = unitWords;
    } else {
      currentParts.push(unit);
      currentWordCount += unitWords;
    }
  }

  if (currentParts.length > 0) {
    chunks.push(currentParts.join(" "));
  }

  return chunks.length > 0 ? chunks : [text.trim()];
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
  shouldAbort?: () => boolean
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function runWorker() {
    while (nextIndex < items.length) {
      if (shouldAbort?.()) return;
      const idx = nextIndex++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workerCount = Math.min(concurrency, items.length);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}

function hasAnyExpressiveTag(text: string): boolean {
  const bracketPattern = /\[(pause|warm|serious|excited|whisper|dramatic|calm)\]/i;
  const vocalPattern = /<(breath|laugh|gasp)>/i;
  return bracketPattern.test(text) || vocalPattern.test(text);
}

function prepareTtsInput(
  rawText: string,
  styleId: AdamStyleId,
  inheritedCues: string[] = []
) {
  const detectedTags = new Set<string>();
  const deliveryCues = new Set<string>(inheritedCues);

  for (const tag of VALID_VOCAL_TAGS) {
    if (rawText.toLowerCase().includes(tag)) {
      detectedTags.add(tag);
    }
  }

  const bracketMatches = rawText.match(
    /\[(pause|warm|serious|excited|whisper|dramatic|calm)\]/gi
  );
  if (bracketMatches) {
    for (const match of bracketMatches) {
      const normalized = match.toLowerCase();
      detectedTags.add(normalized);
      if (normalized !== "[pause]") {
        deliveryCues.add(normalized.slice(1, -1));
      }
    }
  }

  let spokenScript = rawText
    .replace(/\[pause\]/gi, " ... ")
    .replace(/\[(warm|serious|excited|whisper|dramatic|calm)\]/gi, " ")
    .replace(/\s{2,}/g, " ")
    .trim();

  if (!spokenScript) {
    spokenScript = rawText.trim();
  }

  const baseStyle = ADAM_STYLE_PROMPTS[styleId] ?? ADAM_STYLE_PROMPTS.narrator;
  const cueList = Array.from(deliveryCues);
  const cueSuffix =
    cueList.length > 0
      ? ` Expressive delivery cues: ${cueList.join(", ")}.`
      : "";

  return {
    spokenScript,
    stylePrompt: `${baseStyle}${cueSuffix}`,
    detectedTags: Array.from(detectedTags),
    activeCues: cueList,
  };
}

async function autoTagChunk(
  ai: GoogleGenAI,
  text: string,
  styleId: AdamStyleId
): Promise<{ taggedText: string; tagsApplied: string[] }> {
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Voice style target: ${styleId}\n\nScript to enhance with expressive audio tags:\n${text}`,
      config: {
        systemInstruction: [
          "You are an expert voice-over director preparing a script for the deep male narrator voice Adam.",
          "Insert expressive audio and pacing tags naturally into the user's exact script WITHOUT rewriting, deleting, or altering their core words.",
          "Allowed tags ONLY:",
          "- Vocal bursts (performed natively): <breath>, <laugh>, <gasp>",
          "- Pacing & delivery cues: [pause], [warm], [serious], [excited], [whisper], [dramatic], [calm]",
          "Guidelines:",
          "- Use well-placed tags depending on script length; never overcrowd every sentence.",
          "- Place delivery tags like [warm] or [dramatic] immediately before the phrase they guide.",
          "- Place [pause] or <breath> at natural dramatic beats or sentence transitions.",
          "- Only use <laugh> or <gasp> when the text genuinely implies amusement, surprise, or tension.",
          "- Return the enhanced script in taggedText and the unique list of tags inserted in tagsApplied.",
        ].join("\n"),
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            taggedText: {
              type: Type.STRING,
              description: "The original script with expressive tags naturally inserted.",
            },
            tagsApplied: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "List of unique tags applied to the script.",
            },
          },
          required: ["taggedText", "tagsApplied"],
        },
      },
    })
  );

  const rawJson = (response.text ?? "{}").trim();
  const parsed = JSON.parse(rawJson) as {
    taggedText?: string;
    tagsApplied?: string[];
  };

  const taggedText =
    typeof parsed.taggedText === "string" && parsed.taggedText.trim().length > 0
      ? parsed.taggedText.trim()
      : text;

  const allowedSet = new Set<string>([...VALID_VOCAL_TAGS, ...VALID_DELIVERY_TAGS]);
  const tagsApplied = Array.isArray(parsed.tagsApplied)
    ? parsed.tagsApplied.filter((tag) => allowedSet.has(tag))
    : [];

  return { taggedText, tagsApplied };
}

async function autoTagLongScript(
  ai: GoogleGenAI,
  text: string,
  styleId: AdamStyleId,
  onProgress?: (completed: number, total: number) => void,
  shouldAbort?: () => boolean
): Promise<{ taggedText: string; tagsApplied: string[] }> {
  const chunks = splitTextIntoChunks(text, AUTO_TAG_CHUNK_WORDS);
  let completed = 0;

  const taggedChunks = await mapWithConcurrency(
    chunks,
    CHUNK_CONCURRENCY,
    async (chunk) => {
      const result = await autoTagChunk(ai, chunk, styleId);
      completed += 1;
      onProgress?.(completed, chunks.length);
      return result;
    },
    shouldAbort
  );

  const uniqueTags = new Set<string>();
  const textParts: string[] = [];
  for (const part of taggedChunks) {
    if (!part) continue;
    textParts.push(part.taggedText);
    for (const tag of part.tagsApplied) {
      uniqueTags.add(tag);
    }
  }

  return {
    taggedText: textParts.join("\n\n"),
    tagsApplied: Array.from(uniqueTags),
  };
}

async function synthesizeTtsChunk(
  ai: GoogleGenAI,
  spokenScript: string,
  stylePrompt: string
): Promise<{ audioBase64: string; mimeType: string }> {
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: "gemini-3.8-flash-tts",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: spokenScript,
              speechMetadata: {
                style: stylePrompt,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: "Charon" },
          },
        },
      },
    })
  );

  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const audioPart = parts.find((part) => part.inlineData?.data);
  const base64Audio = audioPart?.inlineData?.data;

  if (!base64Audio) {
    throw new Error(
      "The speech engine returned an empty audio payload. Please try again."
    );
  }

  return {
    audioBase64: base64Audio,
    mimeType: audioPart?.inlineData?.mimeType || "audio/wav",
  };
}

function formatApiError(err: unknown): { status: number; message: string } {
  const errObj =
    typeof err === "object" && err !== null
      ? (err as { status?: number; message?: string })
      : {};
  const status = typeof errObj.status === "number" ? errObj.status : 500;
  let rawMessage = errObj.message || "Unexpected error communicating with Gemini API.";

  if (rawMessage.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(rawMessage) as { error?: { message?: string } };
      if (parsed?.error?.message) {
        rawMessage = parsed.error.message;
      }
    } catch {
      // Keep original message if not valid JSON
    }
  }

  if (
    rawMessage.includes("API_KEY_INVALID") ||
    rawMessage.includes("PERMISSION_DENIED") ||
    status === 403 ||
    status === 401
  ) {
    return {
      status: 403,
      message:
        "Invalid or unauthorized Gemini API key. Please check GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  if (rawMessage.includes("RESOURCE_EXHAUSTED") || status === 429) {
    return {
      status: 429,
      message: "Rate limit reached briefly. Please wait a few seconds and try generating again.",
    };
  }
  return { status, message: rawMessage };
}

function writeSseEvent(
  res: express.Response,
  event: string,
  payload: unknown
) {
  if (!res.writableEnded) {
    res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "10mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, maxWords: MAX_SCRIPT_WORDS });
  });

  app.post("/api/auto-tag", async (req, res) => {
    try {
      const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
      const styleId: AdamStyleId =
        req.body?.styleId && req.body.styleId in ADAM_STYLE_PROMPTS
          ? req.body.styleId
          : "narrator";

      if (!text) {
        res.status(400).json({ error: "Enter some text before applying Auto Tags." });
        return;
      }

      const words = countWords(text);
      if (words > MAX_SCRIPT_WORDS) {
        res.status(400).json({
          error: `Script has ${words.toLocaleString()} words. Maximum allowed per request is ${MAX_SCRIPT_WORDS.toLocaleString()} words.`,
        });
        return;
      }

      const ai = getGeminiClient();
      const result = await autoTagLongScript(ai, text, styleId);
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/tts", async (req, res) => {
    const wantsStream = Boolean(req.headers.accept?.includes("text/event-stream"));
    let aborted = false;

    req.on("close", () => {
      if (!res.writableEnded) {
        aborted = true;
      }
    });

    try {
      const rawText = typeof req.body?.text === "string" ? req.body.text.trim() : "";
      const styleId: AdamStyleId =
        req.body?.styleId && req.body.styleId in ADAM_STYLE_PROMPTS
          ? req.body.styleId
          : "narrator";
      const autoTagBeforeGenerate = Boolean(req.body?.autoTagBeforeGenerate);

      if (!rawText) {
        res.status(400).json({ error: "Please enter text to convert to speech." });
        return;
      }

      const words = countWords(rawText);
      if (words > MAX_SCRIPT_WORDS) {
        res.status(400).json({
          error: `Script has ${words.toLocaleString()} words. Maximum allowed per generation is ${MAX_SCRIPT_WORDS.toLocaleString()} words.`,
        });
        return;
      }

      const ai = getGeminiClient();

      if (wantsStream) {
        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache, no-transform");
        res.setHeader("Connection", "keep-alive");
        res.flushHeaders?.();
      }

      let workingText = rawText;

      if (autoTagBeforeGenerate && !hasAnyExpressiveTag(workingText)) {
        const tagChunks = splitTextIntoChunks(workingText, AUTO_TAG_CHUNK_WORDS);
        if (wantsStream) {
          writeSseEvent(res, "progress", {
            stage: "auto-tagging",
            completed: 0,
            total: tagChunks.length,
          });
        }
        const tagged = await autoTagLongScript(
          ai,
          workingText,
          styleId,
          (completed, total) => {
            if (wantsStream) {
              writeSseEvent(res, "progress", {
                stage: "auto-tagging",
                completed,
                total,
              });
            }
          },
          () => aborted
        );
        if (aborted) return;
        workingText = tagged.taggedText;
        if (wantsStream) {
          writeSseEvent(res, "tagged", { appliedText: workingText });
        }
      }

      const rawChunks = splitTextIntoChunks(workingText, TTS_CHUNK_WORDS);
      const preparedChunks: Array<{
        index: number;
        spokenScript: string;
        stylePrompt: string;
        detectedTags: string[];
      }> = [];

      let carriedCues: string[] = [];
      const allDetectedTags = new Set<string>();

      rawChunks.forEach((chunkText, index) => {
        const prepared = prepareTtsInput(chunkText, styleId, carriedCues);
        carriedCues = prepared.activeCues;
        for (const tag of prepared.detectedTags) {
          allDetectedTags.add(tag);
        }
        preparedChunks.push({
          index,
          spokenScript: prepared.spokenScript,
          stylePrompt: prepared.stylePrompt,
          detectedTags: prepared.detectedTags,
        });
      });

      if (wantsStream) {
        writeSseEvent(res, "progress", {
          stage: "synthesizing",
          completed: 0,
          total: preparedChunks.length,
        });

        let completedCount = 0;

        await mapWithConcurrency(
          preparedChunks,
          CHUNK_CONCURRENCY,
          async (chunk) => {
            if (aborted) return;
            const audio = await synthesizeTtsChunk(
              ai,
              chunk.spokenScript,
              chunk.stylePrompt
            );
            if (aborted) return;
            completedCount += 1;
            writeSseEvent(res, "chunk", {
              index: chunk.index,
              total: preparedChunks.length,
              audioBase64: audio.audioBase64,
              mimeType: audio.mimeType,
            });
            writeSseEvent(res, "progress", {
              stage: "synthesizing",
              completed: completedCount,
              total: preparedChunks.length,
            });
          },
          () => aborted
        );

        if (aborted) return;

        writeSseEvent(res, "done", {
          appliedText: workingText,
          detectedTags: Array.from(allDetectedTags),
          totalChunks: preparedChunks.length,
        });
        res.end();
        return;
      }

      // Non-streaming JSON fallback (for simple API callers / small inputs)
      const audioChunks = await mapWithConcurrency(
        preparedChunks,
        CHUNK_CONCURRENCY,
        async (chunk) => synthesizeTtsChunk(ai, chunk.spokenScript, chunk.stylePrompt),
        () => aborted
      );

      if (aborted) return;

      res.json({
        audioBase64: audioChunks[0]?.audioBase64 ?? "",
        audioChunks: audioChunks.map((c) => c.audioBase64),
        mimeType: audioChunks[0]?.mimeType || "audio/wav",
        appliedText: workingText,
        detectedTags: Array.from(allDetectedTags),
      });
    } catch (err) {
      const formatted = formatApiError(err);
      if (wantsStream && res.headersSent) {
        writeSseEvent(res, "error", { error: formatted.message });
        res.end();
      } else {
        res.status(formatted.status).json({ error: formatted.message });
      }
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === "true" ? false : { server: httpServer },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*all", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build artifacts not found. Run npm run build first.");
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, "0.0.0.0", () => {
    console.log(`AdamVoice Studio server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
