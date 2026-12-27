"""
Optional companion RAG microservice for Oxford Model Higher Secondary School.
Stack: FastAPI + LangChain + ChromaDB + HuggingFace multilingual embeddings + Anthropic Claude.

This service mirrors the live Node/Express RAG API mounted in ../server.ts so teams
that prefer Python + ChromaDB can run it as a standalone backend service.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import tempfile
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Query, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from langchain_anthropic import ChatAnthropic
from langchain_community.document_loaders import Docx2txtLoader, PyPDFLoader, TextLoader
from langchain_community.vectorstores import Chroma
from langchain_core.documents import Document
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
UPLOAD_DIR = DATA_DIR / "uploads"
MANIFEST_PATH = DATA_DIR / "manifest.json"

CHROMA_PERSIST_DIR = os.getenv("CHROMA_PERSIST_DIR", str(BASE_DIR / "chroma_db"))
CHROMA_COLLECTION = os.getenv("CHROMA_COLLECTION", "oxford_school_kb")
EMBEDDING_MODEL = os.getenv(
    "EMBEDDING_MODEL",
    "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
)
ANTHROPIC_MODEL = os.getenv("ANTHROPIC_MODEL", "claude-sonnet-4-5")
ANTHROPIC_BASE_URL = os.getenv("ANTHROPIC_BASE_URL", "").strip() or None
RAG_API_TOKEN = os.getenv("RAG_API_TOKEN", "").strip()
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]

MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_MB", "5")) * 1024 * 1024
CHUNK_SIZE = int(os.getenv("CHUNK_SIZE", "650"))
CHUNK_OVERLAP = int(os.getenv("CHUNK_OVERLAP", "110"))

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md", ".csv", ".json"}
ALLOWED_CATEGORIES = {
    "School Notice",
    "Admission Policy",
    "Fee Structure",
    "Academic Calendar",
    "Examination Schedule",
    "School Event",
    "School Policy",
    "Brand Voice",
    "General",
}

DATA_DIR.mkdir(parents=True, exist_ok=True)
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
Path(CHROMA_PERSIST_DIR).mkdir(parents=True, exist_ok=True)

app = FastAPI(
    title="Oxford School RAG Service",
    description="LangChain + ChromaDB + Anthropic Claude RAG API for Oxford Model Higher Secondary School",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Portal-Role"],
)

_embeddings: HuggingFaceEmbeddings | None = None
_vectorstore: Chroma | None = None


def get_embeddings() -> HuggingFaceEmbeddings:
    global _embeddings
    if _embeddings is None:
        _embeddings = HuggingFaceEmbeddings(
            model_name=EMBEDDING_MODEL,
            encode_kwargs={"normalize_embeddings": True},
        )
    return _embeddings


def get_vectorstore() -> Chroma:
    global _vectorstore
    if _vectorstore is None:
        _vectorstore = Chroma(
            collection_name=CHROMA_COLLECTION,
            embedding_function=get_embeddings(),
            persist_directory=CHROMA_PERSIST_DIR,
        )
    return _vectorstore


def require_bearer_token(authorization: str | None = Header(default=None)) -> None:
    if not RAG_API_TOKEN:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="RAG_API_TOKEN is not configured on the server.",
        )
    expected = f"Bearer {RAG_API_TOKEN}"
    if not authorization or not hmac.compare_digest(authorization, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing bearer token.",
        )


def require_admin_role(
    x_portal_role: str | None = Header(default=None),
    _: None = Depends(require_bearer_token),
) -> None:
    if (x_portal_role or "").strip().lower() != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin role is required for this action.",
        )


def load_manifest() -> list[dict[str, Any]]:
    if not MANIFEST_PATH.exists():
        return []
    try:
        data = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception:
        return []


def save_manifest(items: list[dict[str, Any]]) -> None:
    tmp_path = MANIFEST_PATH.with_suffix(".json.tmp")
    tmp_path.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp_path.replace(MANIFEST_PATH)


def clean_text(raw: str) -> str:
    text = raw.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t\f\v]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


CNIC_RE = re.compile(r"\b\d{5}-\d{7}-\d\b")
PHONE_RE = re.compile(r"(?:\+92|0)3\d{2}[-\s]?\d{7}\b")
EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")


def detect_pii(text: str) -> list[str]:
    flags: list[str] = []
    if CNIC_RE.search(text):
        flags.append("CNIC/B-Form")
    if PHONE_RE.search(text):
        flags.append("Mobile Number")
    if EMAIL_RE.search(text):
        flags.append("Email Address")
    return flags


def redact_pii(text: str) -> str:
    out = CNIC_RE.sub("[REDACTED-ID]", text)
    out = PHONE_RE.sub("[REDACTED-PHONE]", out)
    out = EMAIL_RE.sub("[REDACTED-EMAIL]", out)
    return out


def validate_magic_bytes(ext: str, content: bytes) -> None:
    if ext == ".pdf" and not content.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="Invalid PDF file header.")
    if ext == ".docx" and not content.startswith(b"PK\x03\x04"):
        raise HTTPException(status_code=400, detail="Invalid DOCX archive header.")


def load_documents_from_path(file_path: Path, ext: str) -> list[Document]:
    if ext == ".pdf":
        return PyPDFLoader(str(file_path)).load()
    if ext == ".docx":
        return Docx2txtLoader(str(file_path)).load()
    return TextLoader(str(file_path), encoding="utf-8", autodetect_encoding=True).load()


def split_documents(docs: list[Document], doc_meta: dict[str, Any]) -> list[Document]:
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=CHUNK_SIZE,
        chunk_overlap=CHUNK_OVERLAP,
        separators=["\n\n", "\n", "۔", ".", "!", "?", " ", ""],
    )
    cleaned_docs = [
        Document(page_content=clean_text(d.page_content), metadata=dict(d.metadata))
        for d in docs
        if clean_text(d.page_content)
    ]
    chunks = splitter.split_documents(cleaned_docs)
    for idx, chunk in enumerate(chunks):
        chunk.metadata.update(
            {
                "doc_id": doc_meta["id"],
                "title": doc_meta["title"],
                "category": doc_meta["category"],
                "visibility": doc_meta["visibility"],
                "file_name": doc_meta["fileName"],
                "chunk_index": idx,
                "uploaded_at": doc_meta["uploadedAt"],
            }
        )
    return chunks


def delete_vectors_for_doc(doc_id: str) -> None:
    vs = get_vectorstore()
    existing = vs.get(where={"doc_id": doc_id})
    ids = existing.get("ids") or []
    if ids:
        vs.delete(ids=ids)


def safe_storage_path(doc_id: str, ext: str) -> Path:
    resolved = (UPLOAD_DIR / f"{doc_id}{ext}").resolve()
    upload_root = UPLOAD_DIR.resolve()
    if upload_root not in resolved.parents:
        raise HTTPException(status_code=400, detail="Invalid storage path.")
    return resolved


class SearchRequest(BaseModel):
    query: str = Field(min_length=2, max_length=1000)
    category: str | None = None
    topK: int = Field(default=5, ge=1, le=15)
    publicMode: bool = False


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=6000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[ChatTurn] = Field(default_factory=list, max_length=20)
    language: Literal["auto", "en", "ur"] = "auto"
    category: str | None = None
    publicMode: bool = True
    topK: int = Field(default=5, ge=1, le=12)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "oxford-school-rag"}


@app.get("/rag/stats", dependencies=[Depends(require_admin_role)])
def rag_stats() -> dict[str, Any]:
    items = load_manifest()
    processed = sum(1 for d in items if d.get("status") == "processed")
    failed = sum(1 for d in items if d.get("status") == "failed")
    total_chunks = sum(int(d.get("chunkCount", 0)) for d in items)
    return {
        "totalDocuments": len(items),
        "processedDocuments": processed,
        "failedDocuments": failed,
        "totalChunks": total_chunks,
        "vectorDb": {
            "engine": "chromadb",
            "collection": CHROMA_COLLECTION,
            "persistDir": CHROMA_PERSIST_DIR,
            "status": "online",
            "embeddingModel": EMBEDDING_MODEL,
        },
    }


@app.get("/rag/documents", dependencies=[Depends(require_bearer_token)])
def list_documents(
    q: str = Query(default=""),
    category: str = Query(default=""),
    x_portal_role: str | None = Header(default=None),
) -> dict[str, Any]:
    is_admin = (x_portal_role or "").strip().lower() == "admin"
    items = load_manifest()
    q_norm = q.strip().lower()
    cat_norm = category.strip()

    filtered = []
    for doc in items:
        if not is_admin and doc.get("visibility") != "public":
            continue
        if cat_norm and cat_norm != "All" and doc.get("category") != cat_norm:
            continue
        if q_norm:
            hay = f"{doc.get('title', '')} {doc.get('fileName', '')} {doc.get('category', '')}".lower()
            if q_norm not in hay:
                continue
        filtered.append(doc)
    return {"documents": filtered}


@app.post("/rag/upload", dependencies=[Depends(require_admin_role)])
async def upload_document(
    file: UploadFile = File(...),
    title: str = Form(default=""),
    category: str = Form(default="General"),
    visibility: Literal["public", "internal"] = Form(default="public"),
) -> dict[str, Any]:
    if category not in ALLOWED_CATEGORIES:
        raise HTTPException(status_code=400, detail=f"Unsupported category: {category}")

    original_name = Path(file.filename or "document.txt").name
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported file type: {ext}")

    raw_bytes = await file.read(MAX_UPLOAD_BYTES + 1)
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="File exceeds maximum upload size.")

    validate_magic_bytes(ext, raw_bytes)
    content_hash = hashlib.sha256(raw_bytes).hexdigest()

    items = load_manifest()
    duplicate = next((d for d in items if d.get("contentHash") == content_hash), None)
    if duplicate:
        raise HTTPException(
            status_code=409,
            detail=f"Duplicate document already indexed as '{duplicate['title']}'.",
        )

    doc_id = str(uuid.uuid4())
    stored_path = safe_storage_path(doc_id, ext)
    stored_path.write_bytes(raw_bytes)

    now = datetime.now(timezone.utc).isoformat()
    doc_meta: dict[str, Any] = {
        "id": doc_id,
        "title": title.strip() or Path(original_name).stem,
        "fileName": original_name,
        "fileType": ext.lstrip("."),
        "sizeBytes": len(raw_bytes),
        "category": category,
        "visibility": visibility,
        "contentHash": content_hash,
        "uploadedAt": now,
        "updatedAt": now,
        "status": "processing",
        "chunkCount": 0,
        "piiFlags": [],
        "error": None,
    }

    try:
        loaded = load_documents_from_path(stored_path, ext)
        full_text = "\n\n".join(clean_text(d.page_content) for d in loaded)
        if not full_text.strip():
            raise ValueError("No readable text could be extracted from this file.")

        doc_meta["piiFlags"] = detect_pii(full_text)
        chunks = split_documents(loaded, doc_meta)
        chunk_ids = [f"{doc_id}_{i}" for i in range(len(chunks))]
        get_vectorstore().add_documents(chunks, ids=chunk_ids)

        doc_meta["chunkCount"] = len(chunks)
        doc_meta["status"] = "processed"
    except Exception as exc:
        doc_meta["status"] = "failed"
        doc_meta["error"] = str(exc)

    items.insert(0, doc_meta)
    save_manifest(items)
    return {"document": doc_meta}


@app.put("/rag/documents/{doc_id}", dependencies=[Depends(require_admin_role)])
async def replace_document(
    doc_id: str,
    file: UploadFile | None = File(default=None),
    title: str | None = Form(default=None),
    category: str | None = Form(default=None),
    visibility: Literal["public", "internal"] | None = Form(default=None),
) -> dict[str, Any]:
    items = load_manifest()
    idx = next((i for i, d in enumerate(items) if d.get("id") == doc_id), -1)
    if idx < 0:
        raise HTTPException(status_code=404, detail="Document not found.")

    doc_meta = dict(items[idx])
    if title is not None and title.strip():
        doc_meta["title"] = title.strip()
    if category is not None:
        if category not in ALLOWED_CATEGORIES:
            raise HTTPException(status_code=400, detail=f"Unsupported category: {category}")
        doc_meta["category"] = category
    if visibility is not None:
        doc_meta["visibility"] = visibility

    old_ext = f".{doc_meta['fileType']}"
    target_path = safe_storage_path(doc_id, old_ext)

    if file is not None:
        original_name = Path(file.filename or doc_meta["fileName"]).name
        ext = Path(original_name).suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(status_code=400, detail=f"Unsupported file type: {ext}")
        raw_bytes = await file.read(MAX_UPLOAD_BYTES + 1)
        if not raw_bytes or len(raw_bytes) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=400, detail="File is empty or exceeds size limit.")
        validate_magic_bytes(ext, raw_bytes)

        new_path = safe_storage_path(doc_id, ext)
        if target_path.exists() and target_path != new_path:
            target_path.unlink(missing_ok=True)
        new_path.write_bytes(raw_bytes)
        target_path = new_path

        doc_meta["fileName"] = original_name
        doc_meta["fileType"] = ext.lstrip(".")
        doc_meta["sizeBytes"] = len(raw_bytes)
        doc_meta["contentHash"] = hashlib.sha256(raw_bytes).hexdigest()

    delete_vectors_for_doc(doc_id)
    try:
        loaded = load_documents_from_path(target_path, f".{doc_meta['fileType']}")
        full_text = "\n\n".join(clean_text(d.page_content) for d in loaded)
        doc_meta["piiFlags"] = detect_pii(full_text)
        chunks = split_documents(loaded, doc_meta)
        get_vectorstore().add_documents(chunks, ids=[f"{doc_id}_{i}" for i in range(len(chunks))])
        doc_meta["chunkCount"] = len(chunks)
        doc_meta["status"] = "processed"
        doc_meta["error"] = None
    except Exception as exc:
        doc_meta["status"] = "failed"
        doc_meta["chunkCount"] = 0
        doc_meta["error"] = str(exc)

    doc_meta["updatedAt"] = datetime.now(timezone.utc).isoformat()
    items[idx] = doc_meta
    save_manifest(items)
    return {"document": doc_meta}


@app.post("/rag/documents/{doc_id}/reindex", dependencies=[Depends(require_admin_role)])
def reindex_document(doc_id: str) -> dict[str, Any]:
    items = load_manifest()
    idx = next((i for i, d in enumerate(items) if d.get("id") == doc_id), -1)
    if idx < 0:
        raise HTTPException(status_code=404, detail="Document not found.")

    doc_meta = dict(items[idx])
    ext = f".{doc_meta['fileType']}"
    file_path = safe_storage_path(doc_id, ext)
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Stored source file is missing.")

    delete_vectors_for_doc(doc_id)
    try:
        loaded = load_documents_from_path(file_path, ext)
        full_text = "\n\n".join(clean_text(d.page_content) for d in loaded)
        doc_meta["piiFlags"] = detect_pii(full_text)
        chunks = split_documents(loaded, doc_meta)
        get_vectorstore().add_documents(chunks, ids=[f"{doc_id}_{i}" for i in range(len(chunks))])
        doc_meta["chunkCount"] = len(chunks)
        doc_meta["status"] = "processed"
        doc_meta["error"] = None
    except Exception as exc:
        doc_meta["status"] = "failed"
        doc_meta["error"] = str(exc)

    doc_meta["updatedAt"] = datetime.now(timezone.utc).isoformat()
    items[idx] = doc_meta
    save_manifest(items)
    return {"document": doc_meta}


@app.delete("/rag/documents/{doc_id}", dependencies=[Depends(require_admin_role)])
def delete_document(doc_id: str) -> dict[str, Any]:
    items = load_manifest()
    doc_meta = next((d for d in items if d.get("id") == doc_id), None)
    if not doc_meta:
        raise HTTPException(status_code=404, detail="Document not found.")

    delete_vectors_for_doc(doc_id)
    file_path = safe_storage_path(doc_id, f".{doc_meta['fileType']}")
    file_path.unlink(missing_ok=True)

    remaining = [d for d in items if d.get("id") != doc_id]
    save_manifest(remaining)
    return {"deleted": True, "id": doc_id}


def run_retrieval(
    query: str,
    top_k: int,
    category: str | None,
    public_only: bool,
) -> list[dict[str, Any]]:
    where_clauses: list[dict[str, Any]] = []
    if public_only:
        where_clauses.append({"visibility": "public"})
    if category and category != "All":
        where_clauses.append({"category": category})

    chroma_filter: dict[str, Any] | None = None
    if len(where_clauses) == 1:
        chroma_filter = where_clauses[0]
    elif len(where_clauses) > 1:
        chroma_filter = {"$and": where_clauses}

    pairs = get_vectorstore().similarity_search_with_relevance_scores(
        query,
        k=top_k,
        filter=chroma_filter,
    )
    results: list[dict[str, Any]] = []
    for doc, score in pairs:
        excerpt = redact_pii(doc.page_content) if public_only else doc.page_content
        results.append(
            {
                "docId": doc.metadata.get("doc_id"),
                "title": doc.metadata.get("title"),
                "category": doc.metadata.get("category"),
                "fileName": doc.metadata.get("file_name"),
                "chunkIndex": doc.metadata.get("chunk_index", 0),
                "score": round(float(score), 4),
                "excerpt": excerpt,
            }
        )
    return results


@app.post("/rag/search", dependencies=[Depends(require_bearer_token)])
def search_documents(
    body: SearchRequest,
    x_portal_role: str | None = Header(default=None),
) -> dict[str, Any]:
    is_admin = (x_portal_role or "").strip().lower() == "admin"
    public_only = body.publicMode or not is_admin
    results = run_retrieval(
        query=body.query,
        top_k=body.topK,
        category=body.category,
        public_only=public_only,
    )
    return {"query": body.query, "publicMode": public_only, "results": results}


@app.post("/rag/chat", dependencies=[Depends(require_bearer_token)])
def rag_chat(
    body: ChatRequest,
    x_portal_role: str | None = Header(default=None),
) -> dict[str, Any]:
    api_key = os.getenv("ANTHROPIC_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="ANTHROPIC_API_KEY is not configured on the server.",
        )

    is_admin = (x_portal_role or "").strip().lower() == "admin"
    public_only = body.publicMode or not is_admin
    citations = run_retrieval(
        query=body.message,
        top_k=body.topK,
        category=body.category,
        public_only=public_only,
    )

    if citations:
        context_block = "\n\n---\n\n".join(
            f"[Doc: {c['title']} | Category: {c['category']} | Chunk {c['chunkIndex']}]\n{c['excerpt']}"
            for c in citations
        )
    else:
        context_block = "No matching school documents were found in the Knowledge Base."

    lang_rule = {
        "ur": "Respond in clear, natural Urdu.",
        "en": "Respond in clear, natural English.",
        "auto": "Respond in the same language as the user's message (Urdu or English).",
    }[body.language]

    system_prompt = (
        "You are the official AI Social Media & Knowledge Assistant for "
        "Oxford Model Higher Secondary School.\n"
        f"{lang_rule}\n"
        "STRICT GROUNDING RULES:\n"
        "1. Rely strictly on the retrieved school documents below for dates, fees (PKR), policies, events, and announcements.\n"
        "2. Cite supporting sources inline as [Doc: Title].\n"
        "3. If the answer is not in the retrieved documents, state clearly that it is not found in the School Knowledge Base and never invent facts.\n"
        "4. Never expose private student names, phone numbers, emails, or CNIC/B-Form numbers in public social media posts.\n\n"
        f"RETRIEVED CONTEXT:\n{context_block}"
    )

    llm_kwargs: dict[str, Any] = {
        "model": ANTHROPIC_MODEL,
        "anthropic_api_key": api_key,
        "temperature": 0.2,
        "max_tokens": 1200,
    }
    if ANTHROPIC_BASE_URL:
        llm_kwargs["base_url"] = ANTHROPIC_BASE_URL

    llm = ChatAnthropic(**llm_kwargs)
    messages: list[Any] = [SystemMessage(content=system_prompt)]
    for turn in body.history[-10:]:
        if turn.role == "user":
            messages.append(HumanMessage(content=turn.content))
        else:
            messages.append(AIMessage(content=turn.content))
    messages.append(HumanMessage(content=body.message))

    reply = llm.invoke(messages)
    return {
        "answer": reply.content,
        "model": ANTHROPIC_MODEL,
        "citations": citations,
        "publicMode": public_only,
    }
