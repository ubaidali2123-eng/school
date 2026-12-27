import crypto from "crypto";
import fs from "fs";
import path from "path";
import JSZip from "jszip";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { extractText } from "unpdf";
import { GoogleGenAI } from "@google/genai";

export const MAX_RAG_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_RAG_TEXT_CHARS = 500_000;
export const MAX_RAG_DOCS = 80;
export const EMBEDDING_MODEL = "gemini-embedding-2";

export const ALLOWED_RAG_CATEGORIES = new Set([
  "School Notice",
  "Admission Policy",
  "Fee Structure",
  "Academic Calendar",
  "Examination Schedule",
  "School Event",
  "School Policy",
  "Brand Voice",
  "General",
]);

export const ALLOWED_RAG_EXTENSIONS = new Set([
  ".pdf",
  ".docx",
  ".txt",
  ".md",
  ".csv",
  ".json",
]);

export interface RagVectorChunk {
  index: number;
  text: string;
  tokenCount: number;
  embedding?: number[];
}

export interface RagStoredDocument {
  id: string;
  title: string;
  category: string;
  fileName: string;
  fileType: "pdf" | "docx" | "txt" | "md" | "csv" | "json" | "text";
  fileSizeBytes: number;
  charCount: number;
  contentHash: string;
  visibility: "public" | "internal";
  status: "Processed" | "Failed" | "Pending";
  errorMessage?: string;
  embeddingModel: string;
  embeddedChunkCount: number;
  containsSensitivePii: boolean;
  uploadedAt: string;
  updatedAt: string;
  uploadedBy: string;
  rawText: string;
  chunks: RagVectorChunk[];
}

export interface RagDocumentMeta {
  id: string;
  title: string;
  category: string;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  charCount: number;
  contentHashPrefix: string;
  visibility: "public" | "internal";
  status: "Processed" | "Failed" | "Pending";
  errorMessage?: string;
  embeddingModel: string;
  chunkCount: number;
  embeddedChunkCount: number;
  containsSensitivePii: boolean;
  uploadedAt: string;
  updatedAt: string;
  uploadedBy: string;
}

export interface RagSearchResult {
  docId: string;
  title: string;
  category: string;
  fileName: string;
  fileType: string;
  chunkIndex: number;
  excerpt: string;
  score: number;
  semanticScore: number;
  lexicalScore: number;
  retrievalMode: "semantic-hybrid" | "lexical";
  visibility: "public" | "internal";
  updatedAt: string;
}

export interface RagStatsSummary {
  totalDocuments: number;
  processedDocuments: number;
  failedDocuments: number;
  pendingDocuments: number;
  totalChunks: number;
  embeddedChunks: number;
  vectorDbStatus: "Online" | "Lexical Mode";
  vectorStoreEngine: string;
  embeddingModel: string;
  embeddingConfigured: boolean;
  chunkSplitter: string;
  lastUpdatedAt: string;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "that", "this", "with", "are", "from", "your", "have",
  "about", "into", "what", "when", "where", "which", "will", "would", "can",
  "could", "should", "our", "all", "any", "how", "who", "you", "they", "their",
  "been", "being", "also", "more", "some", "make", "post", "create", "please",
  "tell", "show", "give", "help", "school", "karo", "kya", "hai", "hain", "ko",
  "ka", "ki", "ke", "se", "me", "par", "liye", "mein", "aur", "is", "of", "in", "to",
]);

function getVectorFile(dataDir: string): string {
  const filePath = path.resolve(dataDir, "social-rag-vectors.json");
  if (!filePath.startsWith(dataDir + path.sep)) {
    throw new Error("Invalid vector storage path.");
  }
  return filePath;
}

function getLegacyFile(dataDir: string): string {
  return path.resolve(dataDir, "social-rag-store.json");
}

function nowStamp(): string {
  return new Date().toISOString().slice(0, 16).replace("T", " ");
}

export function sanitizeFileName(name: string): string {
  const base = path.basename(String(name || "document.txt"));
  return base.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 120) || "document.txt";
}

export function sanitizeDocumentText(raw: string): string {
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function detectSensitivePii(text: string): boolean {
  const cnicPattern = /\b\d{5}-\d{7}-\d\b/;
  const rollListPattern = /(b-?form|cnic|student\s+password|portal\s+password|guardian\s+cnic)/i;
  return cnicPattern.test(text) || rollListPattern.test(text);
}

export function redactPiiForPublicPost(text: string): string {
  return text
    .replace(/\b\d{5}-\d{7}-\d\b/g, "[REDACTED-CNIC]")
    .replace(/\b(Stu|Tea|Adm)@\d{3,6}\b/gi, "[REDACTED-PASSWORD]")
    .replace(/\b(?:b-?form|cnic)\s*[:#-]?\s*[\d-]{10,16}/gi, "[REDACTED-ID]");
}

function decodeXmlEntities(xml: string): string {
  return xml
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function isValidMagicBytes(ext: string, buffer: Buffer): boolean {
  if (ext === ".pdf") {
    return buffer.length >= 4 && buffer.subarray(0, 4).toString("ascii") === "%PDF";
  }
  if (ext === ".docx") {
    return (
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04
    );
  }
  return true;
}

export async function extractTextFromUpload(params: {
  fileName: string;
  base64Data?: string;
  plainText?: string;
}): Promise<{ text: string; fileType: RagStoredDocument["fileType"]; fileSizeBytes: number }> {
  const safeName = sanitizeFileName(params.fileName);
  const ext = path.extname(safeName).toLowerCase();

  if (params.plainText && !params.base64Data) {
    const rawText = sanitizeDocumentText(params.plainText);
    const bytes = Buffer.byteLength(rawText, "utf8");
    if (bytes > MAX_RAG_FILE_BYTES) {
      throw new Error("Text content exceeds the 5 MB limit.");
    }
    const typeMap: Record<string, RagStoredDocument["fileType"]> = {
      ".md": "md",
      ".csv": "csv",
      ".json": "json",
      ".txt": "txt",
    };
    return {
      text: rawText,
      fileType: typeMap[ext] || "text",
      fileSizeBytes: bytes,
    };
  }

  if (!ALLOWED_RAG_EXTENSIONS.has(ext)) {
    throw new Error(
      `Unsupported file type "${ext || "unknown"}". Allowed formats: PDF, DOCX, TXT, MD, CSV, JSON.`
    );
  }

  const rawBase64 = String(params.base64Data || "").replace(/^data:[^;]+;base64,/i, "").trim();
  if (!rawBase64) {
    throw new Error("Uploaded file payload is empty.");
  }

  const buffer = Buffer.from(rawBase64, "base64");
  if (buffer.length === 0) {
    throw new Error("Uploaded file could not be decoded.");
  }
  if (buffer.length > MAX_RAG_FILE_BYTES) {
    throw new Error("File size exceeds the 5 MB security limit.");
  }
  if (!isValidMagicBytes(ext, buffer)) {
    throw new Error(`Invalid file signature for ${ext.toUpperCase()} upload.`);
  }

  if (ext === ".pdf") {
    const result = await extractText(new Uint8Array(buffer), { mergePages: true });
    const extracted = Array.isArray(result.text) ? result.text.join("\n\n") : String(result.text || "");
    const cleaned = sanitizeDocumentText(extracted);
    if (!cleaned) {
      throw new Error(
        "No readable text found in PDF. Scanned image-only PDFs require OCR or pasting text."
      );
    }
    return {
      text: cleaned.slice(0, MAX_RAG_TEXT_CHARS),
      fileType: "pdf",
      fileSizeBytes: buffer.length,
    };
  }

  if (ext === ".docx") {
    const zip = await JSZip.loadAsync(buffer);
    const docXmlFile = zip.file("word/document.xml");
    if (!docXmlFile) {
      throw new Error("Invalid DOCX archive: word/document.xml not found.");
    }
    const xml = await docXmlFile.async("string");
    // Preserve paragraph & line breaks cleanly before stripping tags
    const withBreaks = xml
      .replace(/<\/w:p>/g, "\n")
      .replace(/<w:br[^>]*\/>/g, "\n")
      .replace(/<w:tab[^>]*\/>/g, " ")
      .replace(/<[^>]+>/g, "");
    const cleaned = sanitizeDocumentText(decodeXmlEntities(withBreaks));
    if (!cleaned) {
      throw new Error("No readable text found inside the DOCX file.");
    }
    return {
      text: cleaned.slice(0, MAX_RAG_TEXT_CHARS),
      fileType: "docx",
      fileSizeBytes: buffer.length,
    };
  }

  const text = sanitizeDocumentText(buffer.toString("utf8"));
  if (!text) {
    throw new Error("The uploaded file contains no readable text.");
  }
  return {
    text: text.slice(0, MAX_RAG_TEXT_CHARS),
    fileType: (ext.replace(".", "") as RagStoredDocument["fileType"]) || "txt",
    fileSizeBytes: buffer.length,
  };
}

export function readRagVectorDocs(dataDir: string): RagStoredDocument[] {
  try {
    const vectorFile = getVectorFile(dataDir);
    if (fs.existsSync(vectorFile)) {
      const parsed = JSON.parse(fs.readFileSync(vectorFile, "utf8"));
      return Array.isArray(parsed) ? (parsed as RagStoredDocument[]) : [];
    }
    // Migrate legacy store if present
    const legacyFile = getLegacyFile(dataDir);
    if (legacyFile.startsWith(dataDir + path.sep) && fs.existsSync(legacyFile)) {
      const legacy = JSON.parse(fs.readFileSync(legacyFile, "utf8"));
      if (Array.isArray(legacy) && legacy.length > 0) {
        const migrated: RagStoredDocument[] = legacy.map((d: Record<string, unknown>) => {
          const chunksRaw = Array.isArray(d.chunks) ? (d.chunks as { index: number; text: string }[]) : [];
          const rawText = chunksRaw.map((c) => c.text).join("\n\n");
          const hash = crypto.createHash("sha256").update(rawText || String(d.id)).digest("hex");
          return {
            id: String(d.id || `rag-${Date.now()}`),
            title: String(d.title || "Migrated Document"),
            category: String(d.category || "School Policy"),
            fileName: sanitizeFileName(String(d.fileName || "document.txt")),
            fileType: "txt",
            fileSizeBytes: Buffer.byteLength(rawText, "utf8"),
            charCount: Number(d.charCount || rawText.length),
            contentHash: hash,
            visibility: "public",
            status: "Processed",
            embeddingModel: "hybrid-lexical",
            embeddedChunkCount: 0,
            containsSensitivePii: detectSensitivePii(rawText),
            uploadedAt: String(d.uploadedAt || nowStamp()),
            updatedAt: nowStamp(),
            uploadedBy: "Admin",
            rawText,
            chunks: chunksRaw.map((c, idx) => ({
              index: typeof c.index === "number" ? c.index : idx,
              text: String(c.text || ""),
              tokenCount: String(c.text || "").split(/\s+/).filter(Boolean).length,
            })),
          };
        });
        writeRagVectorDocs(dataDir, migrated);
        return migrated;
      }
    }
    return [];
  } catch {
    return [];
  }
}

export function writeRagVectorDocs(dataDir: string, docs: RagStoredDocument[]): void {
  const vectorFile = getVectorFile(dataDir);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const tmpFile = `${vectorFile}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(docs, null, 2), "utf8");
  fs.renameSync(tmpFile, vectorFile);
}

export function toDocumentMeta(doc: RagStoredDocument): RagDocumentMeta {
  return {
    id: doc.id,
    title: doc.title,
    category: doc.category,
    fileName: doc.fileName,
    fileType: doc.fileType,
    fileSizeBytes: doc.fileSizeBytes,
    charCount: doc.charCount,
    contentHashPrefix: doc.contentHash.slice(0, 12),
    visibility: doc.visibility,
    status: doc.status,
    errorMessage: doc.errorMessage,
    embeddingModel: doc.embeddingModel,
    chunkCount: doc.chunks.length,
    embeddedChunkCount: doc.embeddedChunkCount,
    containsSensitivePii: doc.containsSensitivePii,
    uploadedAt: doc.uploadedAt,
    updatedAt: doc.updatedAt,
    uploadedBy: doc.uploadedBy,
  };
}

export async function splitTextWithLangChain(text: string): Promise<RagVectorChunk[]> {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 650,
    chunkOverlap: 110,
    separators: ["\n\n", "\n", "۔", ". ", "? ", "! ", " ", ""],
  });
  const docs = await splitter.createDocuments([text]);
  return docs
    .map((d, index) => {
      const cleaned = d.pageContent.trim();
      return {
        index,
        text: cleaned,
        tokenCount: cleaned.split(/\s+/).filter(Boolean).length,
      };
    })
    .filter((c) => c.text.length > 0)
    .slice(0, 220);
}

function getEmbeddingClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

async function embedTextsBatch(texts: string[]): Promise<(number[] | undefined)[]> {
  const client = getEmbeddingClient();
  if (!client || texts.length === 0) {
    return texts.map(() => undefined);
  }
  const results: (number[] | undefined)[] = [];
  for (const text of texts) {
    try {
      const resp = await client.models.embedContent({
        model: EMBEDDING_MODEL,
        contents: text.slice(0, 2000),
      });
      const vec = resp?.embeddings?.[0]?.values;
      results.push(Array.isArray(vec) && vec.length > 0 ? vec : undefined);
    } catch {
      results.push(undefined);
    }
  }
  return results;
}

export async function buildIndexedDocument(params: {
  id?: string;
  title: string;
  category: string;
  fileName: string;
  fileType: RagStoredDocument["fileType"];
  fileSizeBytes: number;
  text: string;
  visibility: "public" | "internal";
  uploadedBy: string;
  existingUploadedAt?: string;
}): Promise<RagStoredDocument> {
  const cleanText = sanitizeDocumentText(params.text);
  const contentHash = crypto.createHash("sha256").update(cleanText).digest("hex");
  const stamp = nowStamp();
  const safeCategory = ALLOWED_RAG_CATEGORIES.has(params.category)
    ? params.category
    : "General";

  try {
    const rawChunks = await splitTextWithLangChain(cleanText);
    if (rawChunks.length === 0) {
      throw new Error("Text splitter produced zero chunks.");
    }
    const vectors = await embedTextsBatch(rawChunks.map((c) => c.text));
    let embeddedCount = 0;
    const chunks: RagVectorChunk[] = rawChunks.map((chunk, i) => {
      const vec = vectors[i];
      if (vec && vec.length > 0) embeddedCount += 1;
      return { ...chunk, embedding: vec };
    });

    return {
      id: params.id || `rag-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      title: params.title.trim().slice(0, 120) || sanitizeFileName(params.fileName),
      category: safeCategory,
      fileName: sanitizeFileName(params.fileName),
      fileType: params.fileType,
      fileSizeBytes: params.fileSizeBytes,
      charCount: cleanText.length,
      contentHash,
      visibility: params.visibility,
      status: "Processed",
      embeddingModel: embeddedCount > 0 ? EMBEDDING_MODEL : "hybrid-lexical",
      embeddedChunkCount: embeddedCount,
      containsSensitivePii: detectSensitivePii(cleanText),
      uploadedAt: params.existingUploadedAt || stamp,
      updatedAt: stamp,
      uploadedBy: params.uploadedBy || "Admin",
      rawText: cleanText,
      chunks,
    };
  } catch (err) {
    return {
      id: params.id || `rag-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      title: params.title.trim().slice(0, 120) || sanitizeFileName(params.fileName),
      category: safeCategory,
      fileName: sanitizeFileName(params.fileName),
      fileType: params.fileType,
      fileSizeBytes: params.fileSizeBytes,
      charCount: cleanText.length,
      contentHash,
      visibility: params.visibility,
      status: "Failed",
      errorMessage: err instanceof Error ? err.message : "Failed to process document.",
      embeddingModel: "none",
      embeddedChunkCount: 0,
      containsSensitivePii: detectSensitivePii(cleanText),
      uploadedAt: params.existingUploadedAt || stamp,
      updatedAt: stamp,
      uploadedBy: params.uploadedBy || "Admin",
      rawText: cleanText,
      chunks: [],
    };
  }
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

export async function searchVectorStore(params: {
  dataDir: string;
  query: string;
  topK?: number;
  category?: string;
  includeInternal?: boolean;
  redactPii?: boolean;
}): Promise<{
  results: RagSearchResult[];
  retrievalMode: "semantic-hybrid" | "lexical";
  embeddingConfigured: boolean;
}> {
  const docs = readRagVectorDocs(params.dataDir).filter((d) => {
    if (d.status !== "Processed") return false;
    if (!params.includeInternal && d.visibility === "internal") return false;
    if (params.category && params.category !== "All" && d.category !== params.category) return false;
    return true;
  });

  const embeddingConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  if (docs.length === 0 || !params.query.trim()) {
    return { results: [], retrievalMode: "lexical", embeddingConfigured };
  }

  const topK = Math.min(Math.max(params.topK ?? 5, 1), 12);
  const qTokens = tokenize(params.query);
  const hasAnyVectors = docs.some((d) => d.chunks.some((c) => Array.isArray(c.embedding) && c.embedding.length > 0));

  let queryVector: number[] | undefined;
  if (embeddingConfigured && hasAnyVectors) {
    const [vec] = await embedTextsBatch([params.query]);
    queryVector = vec;
  }

  const usedSemantic = Boolean(queryVector && queryVector.length > 0);
  const scored: RagSearchResult[] = [];

  // Precompute simple IDF across chunks for crisp lexical scoring
  const totalChunkCount = docs.reduce((s, d) => s + d.chunks.length, 0) || 1;
  const docFreq = new Map<string, number>();
  for (const tok of new Set(qTokens)) {
    let count = 0;
    for (const d of docs) {
      for (const ch of d.chunks) {
        if (ch.text.toLowerCase().includes(tok)) count += 1;
      }
    }
    docFreq.set(tok, count);
  }

  for (const doc of docs) {
    const titleHay = `${doc.title} ${doc.category}`.toLowerCase();
    for (const ch of doc.chunks) {
      const hay = ch.text.toLowerCase();

      let lex = 0;
      for (const tok of qTokens) {
        const idf = Math.log(1 + totalChunkCount / (1 + (docFreq.get(tok) || 0)));
        if (titleHay.includes(tok)) lex += 1.4 * idf;
        let idx = hay.indexOf(tok);
        let hits = 0;
        while (idx !== -1 && hits < 5) {
          hits += 1;
          idx = hay.indexOf(tok, idx + tok.length);
        }
        if (hits > 0) lex += (1 + Math.log(1 + hits)) * idf;
      }
      // Normalize lexical score roughly to 0..1
      const normLex = qTokens.length > 0 ? Math.min(1, lex / (qTokens.length * 3.2)) : 0;

      let sem = 0;
      if (usedSemantic && queryVector && Array.isArray(ch.embedding)) {
        sem = Math.max(0, cosineSimilarity(queryVector, ch.embedding));
      }

      const finalScore = usedSemantic
        ? sem * 0.72 + normLex * 0.28
        : normLex;

      const threshold = usedSemantic ? 0.22 : 0.05;
      if (finalScore >= threshold || (!usedSemantic && normLex > 0)) {
        const rawExcerpt = ch.text.slice(0, 680);
        scored.push({
          docId: doc.id,
          title: doc.title,
          category: doc.category,
          fileName: doc.fileName,
          fileType: doc.fileType,
          chunkIndex: ch.index,
          excerpt: params.redactPii ? redactPiiForPublicPost(rawExcerpt) : rawExcerpt,
          score: Number((finalScore * 100).toFixed(1)),
          semanticScore: Number((sem * 100).toFixed(1)),
          lexicalScore: Number((normLex * 100).toFixed(1)),
          retrievalMode: usedSemantic ? "semantic-hybrid" : "lexical",
          visibility: doc.visibility,
          updatedAt: doc.updatedAt,
        });
      }
    }
  }

  return {
    results: scored.sort((a, b) => b.score - a.score).slice(0, topK),
    retrievalMode: usedSemantic ? "semantic-hybrid" : "lexical",
    embeddingConfigured,
  };
}

export function getRagStats(dataDir: string): RagStatsSummary {
  const docs = readRagVectorDocs(dataDir);
  const processedDocuments = docs.filter((d) => d.status === "Processed").length;
  const failedDocuments = docs.filter((d) => d.status === "Failed").length;
  const pendingDocuments = docs.filter((d) => d.status === "Pending").length;
  const totalChunks = docs.reduce((s, d) => s + d.chunks.length, 0);
  const embeddedChunks = docs.reduce((s, d) => s + d.embeddedChunkCount, 0);
  const embeddingConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const latestDoc = docs
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];

  return {
    totalDocuments: docs.length,
    processedDocuments,
    failedDocuments,
    pendingDocuments,
    totalChunks,
    embeddedChunks,
    vectorDbStatus: embeddingConfigured && embeddedChunks > 0 ? "Online" : "Lexical Mode",
    vectorStoreEngine: "Persistent JSON Vector Store (Cosine + Hybrid BM25/TF-IDF)",
    embeddingModel: embeddingConfigured ? EMBEDDING_MODEL : "hybrid-lexical (add GEMINI_API_KEY for neural vectors)",
    embeddingConfigured,
    chunkSplitter: "LangChain RecursiveCharacterTextSplitter (650 / 110)",
    lastUpdatedAt: latestDoc?.updatedAt || "—",
  };
}
