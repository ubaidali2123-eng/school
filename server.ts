import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

import {
  buildIndexedDocument,
  extractTextFromUpload,
  getRagStats,
  MAX_RAG_DOCS,
  readRagVectorDocs,
  searchVectorStore,
  toDocumentMeta,
  writeRagVectorDocs,
} from "./ragEngine";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, "data");
const SETTINGS_FILE = path.resolve(DATA_DIR, "studio-settings.json");
const ALLOWED_FONTS = new Set([
  "Plus Jakarta Sans",
  "Inter",
  "Poppins",
  "Playfair Display",
  "Noto Nastaliq Urdu",
]);
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const ALLOWED_LOGO_DATA_RE = /^data:image\/(png|jpeg|jpg|webp);base64,/i;
const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB

interface PersistedStudioSettings {
  aiConfig: {
    provider: string;
    providerDisplayName: string;
    chatModel: string;
    imageProvider: string;
    imageModel: string;
    imageEndpoint: string;
    updatedAt: string;
  };
  branding: {
    schoolName: string;
    logoUrl: string;
    primaryColor: string;
    secondaryColor: string;
    phone: string;
    website: string;
    typography: string;
    address: string;
    featuredTagline: string;
    brandingSaved: boolean;
    updatedAt: string;
  };
}

const DEFAULT_PERSISTED_SETTINGS: PersistedStudioSettings = {
  aiConfig: {
    provider: "Anthropic Claude",
    providerDisplayName: "Anthropic Claude",
    chatModel: "claude-sonnet-5-5",
    imageProvider: "Google Gemini (Free)",
    imageModel: "gemini-2.5-flash-image",
    imageEndpoint: "",
    updatedAt: new Date().toISOString().slice(0, 10),
  },
  branding: {
    schoolName: "Crestline International School",
    logoUrl: "",
    primaryColor: "#0F172A",
    secondaryColor: "#2563EB",
    phone: "",
    website: "",
    typography: "Plus Jakarta Sans",
    address: "",
    featuredTagline: "",
    brandingSaved: false,
    updatedAt: "",
  },
};

function getEnvStatus() {
  return {
    ANTHROPIC_API_KEY: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
    ANTHROPIC_BASE_URL: Boolean(process.env.ANTHROPIC_BASE_URL?.trim()),
    GEMINI_API_KEY: Boolean(process.env.GEMINI_API_KEY?.trim()),
    OPENROUTER_API_KEY: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
    CUSTOM_AI_API_KEY: Boolean(process.env.CUSTOM_AI_API_KEY?.trim()),
    CUSTOM_AI_ENDPOINT: Boolean(process.env.CUSTOM_AI_ENDPOINT?.trim()),
  };
}

function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host === "169.254.169.254" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function readStudioSettings(): PersistedStudioSettings {
  try {
    if (!SETTINGS_FILE.startsWith(DATA_DIR + path.sep)) return DEFAULT_PERSISTED_SETTINGS;
    if (!fs.existsSync(SETTINGS_FILE)) return DEFAULT_PERSISTED_SETTINGS;
    const raw = fs.readFileSync(SETTINGS_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<PersistedStudioSettings>;
    return {
      aiConfig: {
        ...DEFAULT_PERSISTED_SETTINGS.aiConfig,
        ...(parsed.aiConfig || {}),
      },
      branding: {
        ...DEFAULT_PERSISTED_SETTINGS.branding,
        ...(parsed.branding || {}),
      },
    };
  } catch {
    return DEFAULT_PERSISTED_SETTINGS;
  }
}

function writeStudioSettings(next: PersistedStudioSettings): void {
  if (!SETTINGS_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error("Invalid storage path.");
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${SETTINGS_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(next, null, 2), "utf8");
  fs.renameSync(tmpFile, SETTINGS_FILE);
}

function getAnthropicEndpoint(): { url: string; valid: boolean } {
  const rawBase = process.env.ANTHROPIC_BASE_URL?.trim();
  if (!rawBase) {
    return { url: "https://api.anthropic.com/v1/messages", valid: true };
  }
  if (!isSafeExternalUrl(rawBase)) {
    return { url: "", valid: false };
  }
  const clean = rawBase.replace(/\/+$/, "");
  const url = clean.endsWith("/v1/messages") ? clean : `${clean}/v1/messages`;
  return { url, valid: true };
}

function sanitizeLogo(value: unknown): { ok: boolean; logoUrl: string; error?: string } {
  if (typeof value !== "string" || !value.trim()) {
    return { ok: true, logoUrl: "" };
  }
  const trimmed = value.trim();
  if (trimmed.startsWith("/assets/")) {
    return { ok: true, logoUrl: trimmed };
  }
  if (ALLOWED_LOGO_DATA_RE.test(trimmed)) {
    const base64Part = trimmed.split(",")[1] || "";
    const approxBytes = Math.ceil((base64Part.length * 3) / 4);
    if (approxBytes > MAX_LOGO_BYTES) {
      return { ok: false, logoUrl: "", error: "Logo must be 2 MB or smaller." };
    }
    return { ok: true, logoUrl: trimmed };
  }
  if (isSafeExternalUrl(trimmed)) {
    return { ok: true, logoUrl: trimmed };
  }
  return { ok: false, logoUrl: "", error: "Logo must be a valid PNG, JPG, or WebP image (up to 2 MB)." };
}

async function callAnthropicMessages(params: {
  model: string;
  system: string;
  messages: { role: "user" | "assistant"; content: string }[];
  maxTokens?: number;
}): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is missing in Settings > Secrets.");
  }
  const endpoint = getAnthropicEndpoint();
  if (!endpoint.valid) {
    throw new Error("ANTHROPIC_BASE_URL must be a valid public http(s) URL.");
  }
  const resp = await fetch(endpoint.url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: params.model,
      max_tokens: params.maxTokens || 512,
      system: params.system,
      messages: params.messages,
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    content?: { type?: string; text?: string }[];
    error?: { message?: string };
  };
  if (!resp.ok) {
    throw new Error(data?.error?.message || `Anthropic API returned HTTP ${resp.status}.`);
  }
  const textBlock = Array.isArray(data?.content)
    ? data.content.find((b) => b.type === "text" && typeof b.text === "string")
    : undefined;
  return textBlock?.text?.trim() || "";
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in Settings > Secrets.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

// RAG helpers live in ./ragEngine.ts

function detectSchoolToolsUsed(query: string, ctx: Record<string, unknown> | undefined): string[] {
  if (!ctx) return [];
  const q = query.toLowerCase();
  const used: string[] = [];
  if (/(student|enroll|class|section|admission|b-form|roll|talib|bach|bachay)/.test(q) && ctx.studentsSummary) {
    used.push("Student Search");
  }
  if (/(attend|absent|present|late|gate|scan|hazri|ghair)/.test(q) && ctx.attendanceToday) {
    used.push("Attendance");
  }
  if (/(fee|fees|pending|defaulter|voucher|receipt|challan|pkr|revenue|collection|baqi)/.test(q) && ctx.feesSummary) {
    used.push("Fees & Revenue");
  }
  if (/(exam|result|marks|topper|grade|datesheet|imtihan)/.test(q) && ctx.examsSummary) {
    used.push("Exams & Results");
  }
  if (/(teacher|staff|faculty|principal|ustad)/.test(q) && ctx.teachersSummary) {
    used.push("Teachers");
  }
  if (/(event|holiday|calendar|schedule|annual|independence|august|eid|notice|taqreeb)/.test(q) && ctx.calendarSummary) {
    used.push("Calendar & Notices");
  }
  return used;
}

function extractActionProposal(rawText: string): {
  cleanText: string;
  action: Record<string, unknown> | null;
} {
  const regex = /```action_json\s*([\s\S]*?)```/i;
  const match = rawText.match(regex);
  if (!match) {
    return { cleanText: rawText, action: null };
  }
  const cleanText = rawText.replace(regex, "").trim();
  try {
    const parsed = JSON.parse(match[1].trim());
    if (parsed && typeof parsed === "object" && typeof parsed.type === "string") {
      return { cleanText, action: parsed as Record<string, unknown> };
    }
  } catch {
    // Ignore malformed optional action blocks
  }
  return { cleanText, action: null };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "10mb" }));

  // Studio Settings: Read config & branding (never returns raw API keys)
  app.get("/api/settings", (_req, res) => {
    const saved = readStudioSettings();
    return res.json({
      aiConfig: saved.aiConfig,
      branding: saved.branding,
      envStatus: getEnvStatus(),
    });
  });

  // Studio Settings: Save provider names, model names, or branding (Admin only)
  app.post("/api/settings", (req, res) => {
    try {
      const portalRole = String(req.headers["x-portal-role"] || "").toLowerCase();
      if (portalRole && portalRole !== "admin") {
        return res.status(403).json({ error: "Only administrators can update Studio settings." });
      }

      const current = readStudioSettings();
      const { aiConfig, branding } = req.body ?? {};
      const today = new Date().toISOString().slice(0, 10);

      let nextAi = current.aiConfig;
      if (aiConfig && typeof aiConfig === "object") {
        const imgEndpoint =
          typeof aiConfig.imageEndpoint === "string" ? aiConfig.imageEndpoint.trim() : "";
        if (imgEndpoint && !isSafeExternalUrl(imgEndpoint)) {
          return res.status(400).json({ error: "Image API endpoint must be a valid public http(s) URL." });
        }
        nextAi = {
          provider: String(aiConfig.provider || current.aiConfig.provider).slice(0, 80),
          providerDisplayName: String(
            aiConfig.providerDisplayName || aiConfig.provider || current.aiConfig.providerDisplayName
          ).slice(0, 80),
          chatModel: String(aiConfig.chatModel || current.aiConfig.chatModel).trim().slice(0, 100),
          imageProvider: String(aiConfig.imageProvider || current.aiConfig.imageProvider).slice(0, 80),
          imageModel: String(aiConfig.imageModel || current.aiConfig.imageModel).trim().slice(0, 100),
          imageEndpoint: imgEndpoint.slice(0, 240),
          updatedAt: today,
        };
      }

      let nextBranding = current.branding;
      if (branding && typeof branding === "object") {
        const primary = String(branding.primaryColor || current.branding.primaryColor).trim();
        const secondary = String(branding.secondaryColor || current.branding.secondaryColor).trim();
        if (!HEX_COLOR_RE.test(primary)) {
          return res.status(400).json({ error: "Primary brand color must be a valid 6-digit hex (e.g. #0F172A)." });
        }
        if (!HEX_COLOR_RE.test(secondary)) {
          return res.status(400).json({ error: "Secondary brand color must be a valid 6-digit hex (e.g. #2563EB)." });
        }
        const logoCheck =
          branding.logoUrl !== undefined
            ? sanitizeLogo(branding.logoUrl)
            : { ok: true, logoUrl: current.branding.logoUrl };
        if (!logoCheck.ok) {
          return res.status(400).json({ error: logoCheck.error });
        }
        const typographyRaw = String(branding.typography || current.branding.typography).trim();
        const typography = ALLOWED_FONTS.has(typographyRaw) ? typographyRaw : "Plus Jakarta Sans";

        nextBranding = {
          schoolName: String(branding.schoolName || current.branding.schoolName || "Crestline International School")
            .trim()
            .slice(0, 120),
          logoUrl: logoCheck.logoUrl,
          primaryColor: primary.toUpperCase(),
          secondaryColor: secondary.toUpperCase(),
          phone: String(branding.phone ?? current.branding.phone).trim().slice(0, 40),
          website: String(branding.website ?? current.branding.website).trim().slice(0, 140),
          typography,
          address: String(branding.address ?? current.branding.address).trim().slice(0, 200),
          featuredTagline: String(branding.featuredTagline ?? current.branding.featuredTagline).trim().slice(0, 180),
          brandingSaved: true,
          updatedAt: today,
        };
      }

      const saved: PersistedStudioSettings = { aiConfig: nextAi, branding: nextBranding };
      writeStudioSettings(saved);
      return res.json({
        ok: true,
        aiConfig: saved.aiConfig,
        branding: saved.branding,
        envStatus: getEnvStatus(),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to save studio settings.";
      return res.status(500).json({ error: message });
    }
  });

  // Studio Settings: Live "Hello" connection test for Claude and Gemini
  app.post("/api/settings/test", async (req, res) => {
    const saved = readStudioSettings();
    const chatModel =
      typeof req.body?.chatModel === "string" && req.body.chatModel.trim()
        ? req.body.chatModel.trim()
        : saved.aiConfig.chatModel;
    const imageModel =
      typeof req.body?.imageModel === "string" && req.body.imageModel.trim()
        ? req.body.imageModel.trim()
        : saved.aiConfig.imageModel;

    // 1. Test Anthropic Claude
    const claudeResult: { ok: boolean; model: string; message: string; latencyMs?: number } = {
      ok: false,
      model: chatModel,
      message: "",
    };
    const claudeStart = Date.now();
    try {
      const reply = await callAnthropicMessages({
        model: chatModel,
        system: "Reply with a brief greeting (2-4 words).",
        messages: [{ role: "user", content: "Hello" }],
        maxTokens: 32,
      });
      claudeResult.ok = true;
      claudeResult.latencyMs = Date.now() - claudeStart;
      claudeResult.message = reply ? `Connected (${reply.slice(0, 60)})` : "Connected";
    } catch (err: unknown) {
      claudeResult.ok = false;
      claudeResult.message = err instanceof Error ? err.message : "Claude connection failed.";
    }

    // 2. Test Google Gemini
    const geminiResult: { ok: boolean; model: string; message: string; latencyMs?: number } = {
      ok: false,
      model: imageModel,
      message: "",
    };
    const geminiStart = Date.now();
    try {
      if (!process.env.GEMINI_API_KEY?.trim()) {
        throw new Error("GEMINI_API_KEY is missing in Settings > Secrets.");
      }
      const ai = getAiClient();
      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        input: "Hello",
        system_instruction: "Reply briefly with Connected.",
        store: false,
      });
      geminiResult.ok = true;
      geminiResult.latencyMs = Date.now() - geminiStart;
      const text = interaction.output_text?.trim() || "Connected";
      geminiResult.message = `Connected (${text.slice(0, 60)})`;
    } catch (err: unknown) {
      geminiResult.ok = false;
      geminiResult.message = err instanceof Error ? err.message : "Gemini connection failed.";
    }

    return res.json({
      claude: claudeResult,
      gemini: geminiResult,
      envStatus: getEnvStatus(),
    });
  });

  // Floating Chatbot: Calls Anthropic /v1/messages (or ANTHROPIC_BASE_URL) with saved model & full history
  app.post("/api/chat", async (req, res) => {
    try {
      const { messages, schoolContext } = req.body ?? {};
      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: "Conversation messages are required." });
      }

      const cleanHistory = messages
        .slice(-20)
        .filter(
          (m: unknown): m is { role: "user" | "assistant"; content: string } =>
            Boolean(m) &&
            typeof m === "object" &&
            ((m as { role?: unknown }).role === "user" || (m as { role?: unknown }).role === "assistant") &&
            typeof (m as { content?: unknown }).content === "string" &&
            (m as { content: string }).content.trim().length > 0
        )
        .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 2000) }));

      if (cleanHistory.length === 0) {
        return res.status(400).json({ error: "Please enter a message." });
      }

      const saved = readStudioSettings();
      const schoolName = schoolContext?.schoolName || saved.branding.schoolName || "Crestline International School";
      const systemPrompt = `You are "School Assistant", the helpful AI assistant for "${schoolName}".
You support English, Urdu (اردو), and Roman Urdu seamlessly — always reply in the same language or script the user writes in.
Keep replies friendly, concise, accurate, and clearly formatted.
Use the school snapshot below when answering about fees, attendance, exam results, or contact info. Never invent student names, marks, or fees not present in the snapshot.

SCHOOL INFO & SNAPSHOT:
${JSON.stringify(
  {
    schoolName,
    phone: schoolContext?.phone || saved.branding.phone || "Not configured yet",
    website: schoolContext?.website || saved.branding.website || "",
    address: schoolContext?.address || saved.branding.address || "Main Campus",
    tagline: schoolContext?.tagline || saved.branding.featuredTagline || "",
    userRole: schoolContext?.userRole || "Guest",
    snapshot: schoolContext?.snapshot || {},
  },
  null,
  2
)}`;

      // Prefer Anthropic Claude if ANTHROPIC_API_KEY is configured
      if (process.env.ANTHROPIC_API_KEY?.trim()) {
        const reply = await callAnthropicMessages({
          model: saved.aiConfig.chatModel || "claude-sonnet-5-5",
          system: systemPrompt,
          messages: cleanHistory,
          maxTokens: 600,
        });
        return res.json({
          reply: reply || "I received your message. How else can I help you today?",
          provider: "Anthropic Claude",
          model: saved.aiConfig.chatModel || "claude-sonnet-5-5",
        });
      }

      // Friendly fallback to server-side Gemini when ANTHROPIC_API_KEY isn't set yet
      if (process.env.GEMINI_API_KEY?.trim()) {
        const ai = getAiClient();
        const transcript = cleanHistory
          .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
          .join("\n");
        const interaction = await ai.interactions.create({
          model: "gemini-4-hydrogen",
          input: `${transcript}\n\nRespond to the latest User message as School Assistant.`,
          system_instruction: systemPrompt,
          store: false,
        });
        return res.json({
          reply: interaction.output_text?.trim() || "How can I help you today?",
          provider: "Google Gemini",
          model: "gemini-4-hydrogen",
        });
      }

      return res.status(503).json({
        error:
          "No AI secret is configured yet. An administrator can add ANTHROPIC_API_KEY or GEMINI_API_KEY in Settings > Secrets.",
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Could not reach the assistant right now.";
      return res.status(500).json({ error: message });
    }
  });

  // AI Assistant route using @google/genai Interactions API
  app.post("/api/ai/assistant", async (req, res) => {
    try {
      const { prompt, role, schoolSnapshot, history } = req.body ?? {};
      if (!prompt || typeof prompt !== "string") {
        return res.status(400).json({ error: "Prompt is required." });
      }

      const ai = getAiClient();

      const systemInstruction = `You are the official School Management AI Assistant for "${schoolSnapshot?.schoolName || "this school"}".
User role: ${role || "Admin"}.
Currency: PKR (format amounts as "PKR 2,500").
STRICT RULES:
1. Answer ONLY using the provided school data snapshot below. If specific details are not in the snapshot, state clearly what is available and do not invent students, marks, or financial figures.
2. You support English, Urdu, and Roman Urdu queries. Reply in the language the user asked in.
3. If the user asks to perform a write/send/save action (such as sending a fee reminder, drafting & publishing a notice, marking a student present/absent, or approving payroll), set "proposedAction" in the JSON response so the UI asks the user to Confirm first. Never pretend an action was already executed without confirmation.
4. Keep responses concise, structured, and factual.

SCHOOL DATA SNAPSHOT:
${JSON.stringify(schoolSnapshot ?? {}, null, 2)}`;

      const recentHistory = Array.isArray(history)
        ? history
            .slice(-6)
            .map((m: { role: string; text: string }) => `${m.role === "user" ? "User" : "Assistant"}: ${m.text}`)
            .join("\n")
        : "";

      const fullPrompt = recentHistory
        ? `Previous conversation:\n${recentHistory}\n\nCurrent question: ${prompt}`
        : prompt;

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        input: fullPrompt,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              reply: {
                type: "string",
                description: "Helpful answer grounded strictly in the school snapshot.",
              },
              proposedAction: {
                type: "object",
                description: "Optional action requiring explicit user confirmation before execution.",
                properties: {
                  actionType: {
                    type: "string",
                    description: "One of: none, draft_notice, send_fee_reminder, mark_attendance, approve_payroll",
                  },
                  title: { type: "string" },
                  summary: { type: "string" },
                  payloadJson: { type: "string" },
                },
                required: ["actionType", "title", "summary", "payloadJson"],
              },
            },
            required: ["reply"],
          },
        },
      });

      const raw = interaction.output_text?.trim() || "{}";
      const parsed = JSON.parse(raw);
      return res.json(parsed);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "AI Assistant request failed.";
      return res.status(500).json({ error: message });
    }
  });

  // Social Media AI Caption Writer route
  app.post("/api/ai/caption", async (req, res) => {
    try {
      const { schoolName, motto, templateTitle, category, language, details } = req.body ?? {};
      const ai = getAiClient();

      const langInstruction =
        language === "Urdu"
          ? "Write in natural, formal Urdu script (اردو)."
          : language === "Roman Urdu"
          ? "Write in clear Roman Urdu suitable for Pakistani parents on WhatsApp/Instagram."
          : "Write in warm, professional English suitable for school social media.";

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        input: `Write a social media caption for "${schoolName || "our school"}" (Motto: "${motto || ""}").
Post topic: ${templateTitle || "Announcement"} (${category || "General"}).
Additional details: ${details || "None"}.
${langInstruction}
Include 3-5 relevant hashtags at the end.`,
        system_instruction: "You are a school communications coordinator. Return only the ready-to-post caption text.",
        store: false,
      });

      return res.json({ caption: interaction.output_text?.trim() || "" });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Caption generation failed.";
      return res.status(500).json({ error: message });
    }
  });

  // Social Studio API Health Check (never exposes raw API keys)
  app.post("/api/ai/health", async (req, res) => {
    const envStatus = {
      GEMINI_API_KEY: Boolean(process.env.GEMINI_API_KEY),
      ANTHROPIC_API_KEY: Boolean(process.env.ANTHROPIC_API_KEY),
      ANTHROPIC_BASE_URL: Boolean(process.env.ANTHROPIC_BASE_URL),
      OPENROUTER_API_KEY: Boolean(process.env.OPENROUTER_API_KEY),
      CUSTOM_AI_API_KEY: Boolean(process.env.CUSTOM_AI_API_KEY),
      CUSTOM_AI_ENDPOINT: Boolean(process.env.CUSTOM_AI_ENDPOINT),
    };
    try {
      const { model, deepCheck } = req.body ?? {};
      const hasKey = envStatus.GEMINI_API_KEY;
      if (!hasKey) {
        return res.status(200).json({
          ok: false,
          configured: false,
          maskedKey: "Not set in Environment Secrets",
          model: model || "gemini-4-hydrogen",
          envStatus,
          message: "GEMINI_API_KEY is not configured in Environment Secrets. Built-in offline templates remain ready.",
        });
      }
      if (!deepCheck) {
        return res.json({
          ok: true,
          configured: true,
          maskedKey: "•••••••••••••••••••• (Managed via Environment Secrets)",
          model: model || "gemini-4-hydrogen",
          envStatus,
          message: "Environment API secret detected and ready.",
        });
      }
      const started = Date.now();
      const ai = getAiClient();
      await ai.interactions.create({
        model: typeof model === "string" && model ? model : "gemini-4-hydrogen",
        input: "Reply with OK.",
        system_instruction: "Respond with OK only.",
        store: false,
      });
      return res.json({
        ok: true,
        configured: true,
        maskedKey: "•••••••••••••••••••• (Managed via Environment Secrets)",
        model: model || "gemini-4-hydrogen",
        latencyMs: Date.now() - started,
        envStatus,
        message: "Live Gemini connection verified successfully.",
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Connection check failed.";
      return res.status(200).json({
        ok: false,
        configured: envStatus.GEMINI_API_KEY,
        maskedKey: envStatus.GEMINI_API_KEY ? "•••••••••••••••••••• (Managed via Environment Secrets)" : "Not set",
        envStatus,
        message,
      });
    }
  });

  // Unified Social Media Studio AI Endpoint (3 variations, carousel, campaign, reel, urdu translate)
  app.post("/api/ai/social-studio", async (req, res) => {
    try {
      const {
        mode,
        prompt,
        schoolName,
        motto,
        brandVoice,
        format,
        category,
        language,
        toneShift,
        slideCount,
        headline,
        bodyText,
        model,
      } = req.body ?? {};

      const ai = getAiClient();
      const activeModel = typeof model === "string" && model ? model : "gemini-4-hydrogen";

      if (mode === "translate-urdu") {
        const interaction = await ai.interactions.create({
          model: activeModel,
          input: `Translate the following school social post into respectful, natural Pakistani Urdu script (اردو) suitable for Nastaliq typography:
Headline: ${headline || ""}
Body: ${bodyText || ""}`,
          system_instruction: "Return strict JSON with urduHeadline and urduBody.",
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                urduHeadline: { type: "string" },
                urduBody: { type: "string" },
              },
              required: ["urduHeadline", "urduBody"],
            },
          },
        });
        return res.json(JSON.parse(interaction.output_text?.trim() || "{}"));
      }

      if (mode === "carousel") {
        const count = Math.min(10, Math.max(3, Number(slideCount) || 5));
        const interaction = await ai.interactions.create({
          model: activeModel,
          input: `Create a ${count}-slide school Instagram carousel about: "${prompt || "Why parents choose our school"}".
School: "${schoolName || "Campus"}" (${motto || ""}).
Brand voice: ${brandVoice || "Respectful, clear, family-centered"}.
Language: ${language || "English"}.`,
          system_instruction: "Generate concise slide-by-slide copy plus a social caption and hashtags.",
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                slides: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      title: { type: "string" },
                      subtitle: { type: "string" },
                      body: { type: "string" },
                    },
                    required: ["title", "subtitle", "body"],
                  },
                },
                caption: { type: "string" },
                hashtags: { type: "array", items: { type: "string" } },
              },
              required: ["slides", "caption", "hashtags"],
            },
          },
        });
        return res.json(JSON.parse(interaction.output_text?.trim() || "{}"));
      }

      if (mode === "reel") {
        const interaction = await ai.interactions.create({
          model: activeModel,
          input: `Write a 5-scene vertical Reel / Short Video script + 3 WhatsApp Status text ideas for "${schoolName || "School"}".
Topic: ${prompt || "Campus tour & admissions"}.
Brand voice: ${brandVoice || "Respectful, Islamic values, encouraging"}.
Language: ${language || "English"}.`,
          system_instruction: "Return a structured 5-scene video script and WhatsApp status text suggestions.",
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                hookTitle: { type: "string" },
                musicMood: { type: "string" },
                scenes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      sceneNo: { type: "number" },
                      duration: { type: "string" },
                      visualShot: { type: "string" },
                      onScreenText: { type: "string" },
                      voiceover: { type: "string" },
                    },
                    required: ["sceneNo", "duration", "visualShot", "onScreenText", "voiceover"],
                  },
                },
                whatsappStatuses: { type: "array", items: { type: "string" } },
              },
              required: ["hookTitle", "musicMood", "scenes", "whatsappStatuses"],
            },
          },
        });
        return res.json(JSON.parse(interaction.output_text?.trim() || "{}"));
      }

      if (mode === "campaign") {
        const interaction = await ai.interactions.create({
          model: activeModel,
          input: `Build a cohesive multi-platform school campaign pack from one prompt: "${prompt}".
School: "${schoolName || "School"}". Brand voice: ${brandVoice || "Respectful and inspiring"}.`,
          system_instruction: "Return tailored headlines/subtitles/bodies for IG Post, Story, FB Post, Banner, and a WhatsApp parent broadcast.",
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                igPost: {
                  type: "object",
                  properties: { headline: { type: "string" }, subheadline: { type: "string" }, body: { type: "string" } },
                  required: ["headline", "subheadline", "body"],
                },
                igStory: {
                  type: "object",
                  properties: { headline: { type: "string" }, subheadline: { type: "string" }, body: { type: "string" } },
                  required: ["headline", "subheadline", "body"],
                },
                fbPost: {
                  type: "object",
                  properties: { headline: { type: "string" }, subheadline: { type: "string" }, body: { type: "string" } },
                  required: ["headline", "subheadline", "body"],
                },
                banner: {
                  type: "object",
                  properties: { headline: { type: "string" }, subheadline: { type: "string" }, body: { type: "string" } },
                  required: ["headline", "subheadline", "body"],
                },
                whatsappBroadcast: { type: "string" },
                caption: { type: "string" },
              },
              required: ["igPost", "igStory", "fbPost", "banner", "whatsappBroadcast", "caption"],
            },
          },
        });
        return res.json(JSON.parse(interaction.output_text?.trim() || "{}"));
      }

      // Default: 3 design variations
      const interaction = await ai.interactions.create({
        model: activeModel,
        input: `Create 3 distinct social media post copy variations for "${schoolName || "our school"}" (Motto: "${motto || ""}").
Topic prompt: ${prompt}
Category: ${category || "General"}
Format: ${format || "ig-post"}
Language: ${language || "English"} (include Urdu Nastaliq fields if Bilingual or Urdu)
Brand Voice: ${brandVoice || "Respectful, family-centered, academic excellence"}
${toneShift ? `Tone adjustment requested: ${toneShift}` : ""}
Keep headlines crisp (3-6 words), subheadline short (4-8 words), and body under 28 words.`,
        system_instruction: "Return 3 varied school poster concepts (Formal, Warm Community, Bold Modern) plus caption, 5 hashtags, and concise WhatsApp broadcast text.",
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              variations: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    variationLabel: { type: "string" },
                    badgeText: { type: "string" },
                    headline: { type: "string" },
                    subheadline: { type: "string" },
                    bodyText: { type: "string" },
                    urduHeadline: { type: "string" },
                    urduBody: { type: "string" },
                  },
                  required: ["variationLabel", "badgeText", "headline", "subheadline", "bodyText"],
                },
              },
              caption: { type: "string" },
              hashtags: { type: "array", items: { type: "string" } },
              whatsappText: { type: "string" },
            },
            required: ["variations", "caption", "hashtags", "whatsappText"],
          },
        },
      });

      return res.json(JSON.parse(interaction.output_text?.trim() || "{}"));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Social Studio AI generation failed.";
      return res.status(500).json({ error: message });
    }
  });

  // ==================== SCHOOL KNOWLEDGE BASE (LANGCHAIN RAG) ====================
  const isRagAdmin = (req: express.Request): boolean => {
    const role = String(req.headers["x-portal-role"] || "").toLowerCase();
    return role === "admin";
  };

  app.get("/api/social-rag/stats", (req, res) => {
    if (!isRagAdmin(req)) {
      return res.status(403).json({ error: "Admin access is required to view Knowledge Base status." });
    }
    return res.json({ stats: getRagStats(DATA_DIR) });
  });

  app.get("/api/social-rag/documents", (req, res) => {
    const admin = isRagAdmin(req);
    const q = String(req.query.q || "").trim().toLowerCase();
    const category = String(req.query.category || "All").trim();
    const docs = readRagVectorDocs(DATA_DIR)
      .filter((d) => (admin ? true : d.visibility === "public"))
      .filter((d) => (category && category !== "All" ? d.category === category : true))
      .filter((d) =>
        q
          ? `${d.title} ${d.category} ${d.fileName}`.toLowerCase().includes(q)
          : true
      )
      .map(toDocumentMeta);
    return res.json({ documents: docs });
  });

  app.post("/api/social-rag/upload", async (req, res) => {
    try {
      if (!isRagAdmin(req)) {
        return res.status(403).json({ error: "Only administrators can upload documents to the School Knowledge Base." });
      }
      const {
        title,
        category = "School Policy",
        fileName = "document.txt",
        text,
        base64Data,
        visibility = "public",
        uploadedBy = "Admin",
      } = req.body ?? {};

      const existing = readRagVectorDocs(DATA_DIR);
      if (existing.length >= MAX_RAG_DOCS) {
        return res.status(400).json({
          error: `Knowledge Base limit reached (${MAX_RAG_DOCS} documents). Delete an older document first.`,
        });
      }

      const extracted = await extractTextFromUpload({
        fileName: String(fileName || "document.txt"),
        base64Data: typeof base64Data === "string" ? base64Data : undefined,
        plainText: typeof text === "string" ? text : undefined,
      });

      const doc = await buildIndexedDocument({
        title: String(title || fileName || "Untitled Document"),
        category: String(category || "School Policy"),
        fileName: String(fileName || "document.txt"),
        fileType: extracted.fileType,
        fileSizeBytes: extracted.fileSizeBytes,
        text: extracted.text,
        visibility: visibility === "internal" ? "internal" : "public",
        uploadedBy: String(uploadedBy || "Admin").slice(0, 80),
      });

      // Avoid duplicate indexing using SHA-256 content hash
      const dup = existing.find((d) => d.contentHash === doc.contentHash);
      if (dup) {
        return res.status(409).json({
          error: `Duplicate document already indexed: "${dup.title}". Use Replace on that document instead.`,
        });
      }

      writeRagVectorDocs(DATA_DIR, [doc, ...existing]);
      return res.status(201).json({
        document: toDocumentMeta(doc),
        stats: getRagStats(DATA_DIR),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to ingest document.";
      return res.status(400).json({ error: msg });
    }
  });

  app.put("/api/social-rag/documents/:id", async (req, res) => {
    try {
      if (!isRagAdmin(req)) {
        return res.status(403).json({ error: "Only administrators can replace Knowledge Base documents." });
      }
      const id = String(req.params.id || "").trim();
      const docs = readRagVectorDocs(DATA_DIR);
      const target = docs.find((d) => d.id === id);
      if (!target) {
        return res.status(404).json({ error: "Document not found." });
      }

      const {
        title,
        category,
        fileName,
        text,
        base64Data,
        visibility,
        uploadedBy = "Admin",
      } = req.body ?? {};

      const hasNewContent =
        (typeof base64Data === "string" && base64Data.trim().length > 0) ||
        (typeof text === "string" && text.trim().length > 0);

      let nextText = target.rawText;
      let nextFileType = target.fileType;
      let nextFileSize = target.fileSizeBytes;
      let nextFileName = String(fileName || target.fileName);

      if (hasNewContent) {
        const extracted = await extractTextFromUpload({
          fileName: nextFileName,
          base64Data: typeof base64Data === "string" ? base64Data : undefined,
          plainText: typeof text === "string" ? text : undefined,
        });
        nextText = extracted.text;
        nextFileType = extracted.fileType;
        nextFileSize = extracted.fileSizeBytes;
      }

      const updated = await buildIndexedDocument({
        id: target.id,
        title: String(title || target.title),
        category: String(category || target.category),
        fileName: nextFileName,
        fileType: nextFileType,
        fileSizeBytes: nextFileSize,
        text: nextText,
        visibility:
          visibility === "internal" || visibility === "public"
            ? visibility
            : target.visibility,
        uploadedBy: String(uploadedBy || target.uploadedBy),
        existingUploadedAt: target.uploadedAt,
      });

      const nextDocs = docs.map((d) => (d.id === id ? updated : d));
      writeRagVectorDocs(DATA_DIR, nextDocs);
      return res.json({
        document: toDocumentMeta(updated),
        stats: getRagStats(DATA_DIR),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to replace document.";
      return res.status(400).json({ error: msg });
    }
  });

  app.post("/api/social-rag/documents/:id/reindex", async (req, res) => {
    try {
      if (!isRagAdmin(req)) {
        return res.status(403).json({ error: "Only administrators can re-index documents." });
      }
      const id = String(req.params.id || "").trim();
      const docs = readRagVectorDocs(DATA_DIR);
      const target = docs.find((d) => d.id === id);
      if (!target) {
        return res.status(404).json({ error: "Document not found." });
      }
      const rebuilt = await buildIndexedDocument({
        id: target.id,
        title: target.title,
        category: target.category,
        fileName: target.fileName,
        fileType: target.fileType,
        fileSizeBytes: target.fileSizeBytes,
        text: target.rawText,
        visibility: target.visibility,
        uploadedBy: target.uploadedBy,
        existingUploadedAt: target.uploadedAt,
      });
      writeRagVectorDocs(
        DATA_DIR,
        docs.map((d) => (d.id === id ? rebuilt : d))
      );
      return res.json({
        document: toDocumentMeta(rebuilt),
        stats: getRagStats(DATA_DIR),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Re-indexing failed.";
      return res.status(500).json({ error: msg });
    }
  });

  app.post("/api/social-rag/reindex-all", async (req, res) => {
    try {
      if (!isRagAdmin(req)) {
        return res.status(403).json({ error: "Only administrators can re-index the Knowledge Base." });
      }
      const docs = readRagVectorDocs(DATA_DIR);
      const rebuiltList = [];
      for (const doc of docs) {
        const rebuilt = await buildIndexedDocument({
          id: doc.id,
          title: doc.title,
          category: doc.category,
          fileName: doc.fileName,
          fileType: doc.fileType,
          fileSizeBytes: doc.fileSizeBytes,
          text: doc.rawText,
          visibility: doc.visibility,
          uploadedBy: doc.uploadedBy,
          existingUploadedAt: doc.uploadedAt,
        });
        rebuiltList.push(rebuilt);
      }
      writeRagVectorDocs(DATA_DIR, rebuiltList);
      return res.json({
        documents: rebuiltList.map(toDocumentMeta),
        stats: getRagStats(DATA_DIR),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Full re-index failed.";
      return res.status(500).json({ error: msg });
    }
  });

  app.delete("/api/social-rag/documents/:id", (req, res) => {
    try {
      if (!isRagAdmin(req)) {
        return res.status(403).json({ error: "Only administrators can delete Knowledge Base documents." });
      }
      const id = String(req.params.id || "").trim();
      if (!id || id.length > 80) {
        return res.status(400).json({ error: "Invalid document ID." });
      }
      const docs = readRagVectorDocs(DATA_DIR);
      const next = docs.filter((d) => d.id !== id);
      if (next.length === docs.length) {
        return res.status(404).json({ error: "Document not found." });
      }
      writeRagVectorDocs(DATA_DIR, next);
      return res.json({ ok: true, stats: getRagStats(DATA_DIR) });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete document.";
      return res.status(500).json({ error: msg });
    }
  });

  app.post("/api/social-rag/search", async (req, res) => {
    try {
      const admin = isRagAdmin(req);
      const { query, topK = 5, category = "All", publicMode = false } = req.body ?? {};
      if (typeof query !== "string" || !query.trim()) {
        return res.status(400).json({ error: "Search query is required." });
      }
      const searchResult = await searchVectorStore({
        dataDir: DATA_DIR,
        query: query.trim().slice(0, 600),
        topK: Number(topK) || 5,
        category: String(category || "All"),
        includeInternal: admin && !publicMode,
        redactPii: Boolean(publicMode) || !admin,
      });
      return res.json(searchResult);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "RAG retrieval failed.";
      return res.status(500).json({ error: msg });
    }
  });

  // ==================== SOCIAL STUDIO AI CHATBOT (SSE STREAM) ====================
  app.post("/api/social-chat/stream", async (req, res) => {
    const { messages, language = "Auto", schoolContext, currentDesign } = req.body ?? {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "messages array is required." });
    }

    const cleanMessages = messages
      .slice(-24)
      .filter(
        (m: unknown): m is { role: "user" | "assistant"; content: string } =>
          Boolean(m) &&
          typeof m === "object" &&
          ((m as { role?: string }).role === "user" || (m as { role?: string }).role === "assistant") &&
          typeof (m as { content?: string }).content === "string" &&
          (m as { content: string }).content.trim().length > 0
      )
      .map((m) => ({
        role: m.role,
        content: m.content.trim().slice(0, 4000),
      }));

    if (cleanMessages.length === 0) {
      return res.status(400).json({ error: "At least one non-empty message is required." });
    }

    const hasAnthropic = Boolean(process.env.ANTHROPIC_API_KEY?.trim());
    const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
    if (!hasAnthropic && !hasGemini) {
      return res.status(503).json({
        error:
          "No AI API key is configured on the server. Add ANTHROPIC_API_KEY or GEMINI_API_KEY in Settings > Secrets.",
      });
    }

    const adminCaller = isRagAdmin(req);
    const lastUserMsg =
      [...cleanMessages].reverse().find((m) => m.role === "user")?.content || "";
    const isSocialPostIntent = /(post|announce|announcement|notice|invite|invitation|caption|poster|campaign|flyer|banner|reel|whatsapp|ad\b|پوسٹ|اعلان|دعوت|اطلاع)/i.test(
      lastUserMsg
    );
    const ragOutcome = await searchVectorStore({
      dataDir: DATA_DIR,
      query: lastUserMsg,
      topK: 5,
      includeInternal: adminCaller && !isSocialPostIntent,
      redactPii: isSocialPostIntent || !adminCaller,
    });
    const citations = ragOutcome.results;
    const safeCtx =
      schoolContext && typeof schoolContext === "object"
        ? (schoolContext as Record<string, unknown>)
        : undefined;
    const toolsUsed = detectSchoolToolsUsed(lastUserMsg, safeCtx);
    if (citations.length > 0) {
      toolsUsed.unshift(
        ragOutcome.retrievalMode === "semantic-hybrid"
          ? "Vector RAG Search"
          : "Knowledge Base RAG"
      );
    }
    const saved = readStudioSettings();

    const preferredAnthropicModel = saved.aiConfig.chatModel || "claude-sonnet-5-5";
    const provider = hasAnthropic ? "Anthropic Claude" : "Google Gemini";
    const activeModel = hasAnthropic ? preferredAnthropicModel : "gemini-helium";

    const ragBlock =
      citations.length > 0
        ? `\nRETRIEVED SCHOOL KNOWLEDGE BASE CONTEXT (${ragOutcome.retrievalMode}, cite inline as [Doc: Title]):\n${citations
            .map(
              (c, i) =>
                `[${i + 1}] Title: "${c.title}" | Category: ${c.category} | File: ${c.fileName} | Chunk #${c.chunkIndex + 1} | Match: ${c.score}%\n${c.excerpt}`
            )
            .join("\n\n")}\n`
        : "\nNO MATCHING DOCUMENTS FOUND IN SCHOOL KNOWLEDGE BASE for this query.\n";

    const contextJson = safeCtx
      ? JSON.stringify(safeCtx).slice(0, 12000)
      : "{}";
    const designJson =
      currentDesign && typeof currentDesign === "object"
        ? JSON.stringify(currentDesign).slice(0, 2000)
        : "{}";

    const systemPrompt = `You are the Advanced RAG-Powered Social Media AI Assistant for **Oxford Model Higher Secondary School** (and the active school portal branding shown in the snapshot).

STRICT GROUNDING & PRIVACY RULES:
1. ALWAYS rely on the RETRIEVED SCHOOL KNOWLEDGE BASE CONTEXT first for any school-specific question (admissions, fee structure, exam schedules, holidays, events, notices, policies).
2. Cite sources inline as [Doc: Document Title] whenever you use a fact from the retrieved context.
3. If the requested admission date, fee, exam schedule, event time, or policy is NOT present in the retrieved documents or live school snapshot, explicitly say: "I could not find this information in the School Knowledge Base. Please upload the relevant document or verify with the school administration." NEVER invent dates, fees, policies, phone numbers, or events.
4. PRIVACY GUARANTEE: NEVER include private student names, CNIC/B-Forms, guardian phones, student login IDs, or individual fee balances inside public social media posts, captions, hashtags, or announcements.
5. Currency must always be PKR (never $).
6. Language directive: "${language}". If "Urdu", write clear, formal Urdu (Nastaliq-friendly). If "English", write polished English. If "Auto", match the user's language (English, Urdu, or Roman Urdu).
7. When the user asks to create, draft, or update a social media post/announcement/notice/invitation, append ONE fenced JSON block at the very end using EXACTLY \`\`\`action_json so the app displays the Post Editor Action Card (Apply to Post Editor, Generate Image, Edit Caption, Copy, Save, Download Image, Preview):
\`\`\`action_json
{
  "type": "apply_post",
  "summary": "Short 1-line summary grounded in retrieved sources",
  "headline": "3-6 word headline",
  "subheadline": "short subheadline",
  "bodyText": "under 30 words crisp accurate copy using only verified facts",
  "urduHeadline": "optional Urdu headline",
  "urduBody": "optional Urdu body",
  "caption": "complete engaging social media caption with verified details only",
  "hashtags": ["#OxfordModelSchool", "#Admissions", "#Education"],
  "whatsappText": "concise WhatsApp parent broadcast",
  "category": "Admissions | Events | Achievements | Notices & Holidays | Special Days | Sports",
  "format": "ig-post | ig-story | fb-post | banner | print-a4",
  "imagePrompt": "clean vivid photorealistic prompt for generating the post artwork (no text overlays, no private children photos)"
}
\`\`\`
Never tell the user you already modified the canvas — tell them they can use **Apply to Post Editor** below.

LIVE SCHOOL SNAPSHOT (role-scoped, authoritative):
${contextJson}

CURRENT POSTER CANVAS:
${designJson}
${ragBlock}`;

    // Configure SSE stream headers
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    const sendEvent = (event: string, data: unknown) => {
      if (res.writableEnded) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    const abortController = new AbortController();
    let clientClosed = false;
    res.on("close", () => {
      if (!res.writableEnded) {
        clientClosed = true;
        abortController.abort();
      }
    });

    sendEvent("meta", {
      provider,
      model: activeModel,
      toolsUsed,
      retrievalMode: ragOutcome.retrievalMode,
      embeddingConfigured: ragOutcome.embeddingConfigured,
      citations: citations.map((c) => ({
        docId: c.docId,
        title: c.title,
        category: c.category,
        fileName: c.fileName,
        fileType: c.fileType,
        chunkIndex: c.chunkIndex,
        excerpt: c.excerpt.slice(0, 220),
        score: c.score,
        semanticScore: c.semanticScore,
        lexicalScore: c.lexicalScore,
      })),
    });

    let fullText = "";

    try {
      if (hasAnthropic) {
        const apiKey = process.env.ANTHROPIC_API_KEY!.trim();
        const endpoint = getAnthropicEndpoint();
        if (!endpoint.valid) {
          throw new Error("ANTHROPIC_BASE_URL must be a valid public http(s) URL.");
        }
        const upstream = await fetch(endpoint.url, {
          method: "POST",
          signal: abortController.signal,
          headers: {
            "Content-Type": "application/json",
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: activeModel,
            max_tokens: 1400,
            stream: true,
            system: systemPrompt,
            messages: cleanMessages,
          }),
        });

        if (!upstream.ok || !upstream.body) {
          const errJson = (await upstream.json().catch(() => ({}))) as {
            error?: { message?: string };
          };
          throw new Error(
            errJson?.error?.message || `Anthropic API returned HTTP ${upstream.status}.`
          );
        }

        const reader = upstream.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (!clientClosed) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";
          for (const line of lines) {
            if (!line.startsWith("data:")) continue;
            const payload = line.slice(5).trim();
            if (!payload || payload === "[DONE]") continue;
            try {
              const evt = JSON.parse(payload) as {
                type?: string;
                delta?: { type?: string; text?: string };
              };
              if (evt.type === "content_block_delta" && evt.delta?.type === "text_delta" && evt.delta.text) {
                fullText += evt.delta.text;
                sendEvent("delta", { text: evt.delta.text });
              }
            } catch {
              // ignore non-JSON keepalive lines
            }
          }
        }
      } else {
        const ai = getAiClient();
        const conversationInput = cleanMessages
          .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
          .join("\n\n");

        const stream = await ai.interactions.create({
          model: activeModel,
          input: conversationInput,
          system_instruction: systemPrompt,
          stream: true,
          store: false,
        });

        for await (const event of stream) {
          if (clientClosed) break;
          if (event.event_type === "step.delta" && event.delta.type === "text" && event.delta.text) {
            fullText += event.delta.text;
            sendEvent("delta", { text: event.delta.text });
          }
        }
      }

      if (!clientClosed) {
        const { cleanText, action } = extractActionProposal(fullText);
        if (action) {
          sendEvent("action", { action, cleanText });
        }
        sendEvent("done", { ok: true, cleanText });
      }
    } catch (err: unknown) {
      if (!clientClosed) {
        const msg = err instanceof Error ? err.message : "AI stream failed unexpectedly.";
        sendEvent("error", { error: msg });
      }
    } finally {
      if (!res.writableEnded) res.end();
    }
  });

  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  const PORT = 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
