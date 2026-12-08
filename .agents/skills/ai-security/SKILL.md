---
name: ai-security
description: Enforce deterministic backend permission, skill allowlist, approval, privacy, and prompt-injection guards around Gemini tool calling.
---
# AI Security
## Activation Conditions
Use across `backend/src/ai/orchestrator/`, `guardrails/`, and `tools/`.
## Workflow & Verification
Treat Gemini and external documents as untrusted; strip model-supplied `userId`; block `EXTERNAL_WRITE` inside chat loops.
