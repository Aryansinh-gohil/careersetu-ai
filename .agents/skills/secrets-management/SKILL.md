---
name: secrets-management
description: Generate, encrypt, rotate, and isolate JWT, AES-256-GCM, OAuth, and Cron secrets without exposing them in logs or client bundles.
---
# Secrets Management
## Activation Conditions
Use when managing encryption keys, Pino redactions, or deployment secrets.
## Workflow & Verification
Verify Pino redacts sensitive headers/tokens and Vite bundles contain zero backend secrets.
