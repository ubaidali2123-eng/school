# Oxford Model Higher Secondary School — Companion Python RAG Service

This folder provides an optional standalone **FastAPI + LangChain + ChromaDB + Anthropic Claude** microservice mirroring the live RAG system already integrated inside the main Node/Express app (`../server.ts` and `../ragEngine.ts`).

The web application on **port 3000** runs the complete RAG pipeline natively with zero Python setup required. Use this service only if you want to deploy a separate Python + ChromaDB vector backend.

## 1. Requirements
- Python 3.10+
- `pip`

## 2. Installation
```bash
cd rag_service
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
```

Fill in `.env`:
- `ANTHROPIC_API_KEY`: your Anthropic Claude API key
- `RAG_API_TOKEN`: a strong shared secret (e.g. `openssl rand -hex 32`)
- `CHROMA_PERSIST_DIR`: persistent ChromaDB folder (default `./chroma_db`)
- `ALLOWED_ORIGINS`: comma-separated browser origins (default `http://localhost:3000`)

## 3. Run the Service
```bash
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

## 4. Test Endpoints
Replace `<TOKEN>` with your `RAG_API_TOKEN`:

```bash
# Health check
curl http://127.0.0.1:8000/health

# Upload a school PDF/DOCX/TXT document (Admin only)
curl -X POST http://127.0.0.1:8000/rag/upload \
  -H "Authorization: Bearer <TOKEN>" \
  -H "X-Portal-Role: admin" \
  -F "file=@admission_policy.pdf" \
  -F "title=Admission Policy 2026" \
  -F "category=Admission Policy" \
  -F "visibility=public"

# Test semantic retrieval
curl -X POST http://127.0.0.1:8000/rag/search \
  -H "Authorization: Bearer <TOKEN>" \
  -H "X-Portal-Role: admin" \
  -H "Content-Type: application/json" \
  -d '{"query":"admission deadline and fee in PKR","topK":5,"publicMode":true}'

# Grounded Claude chat
curl -X POST http://127.0.0.1:8000/rag/chat \
  -H "Authorization: Bearer <TOKEN>" \
  -H "X-Portal-Role: admin" \
  -H "Content-Type: application/json" \
  -d '{"message":"Write an admission open announcement for Facebook.","language":"en","publicMode":true}'

# Knowledge Base stats
curl http://127.0.0.1:8000/rag/stats \
  -H "Authorization: Bearer <TOKEN>" \
  -H "X-Portal-Role: admin"
```

## 5. Safeguards Included
- Strict Bearer token authentication (`RAG_API_TOKEN`) + constant-time comparison
- Admin-only mutations (`X-Portal-Role: admin`) for upload, replace, re-index, delete, and stats
- File extension allowlist (`.pdf`, `.docx`, `.txt`, `.md`, `.csv`, `.json`), 5 MB cap, PDF/DOCX header checks, and SHA-256 duplicate prevention
- Path confinement inside `data/uploads/`
- Automatic CNIC/B-Form, mobile number, and email redaction when `publicMode=true` or for non-admin callers
