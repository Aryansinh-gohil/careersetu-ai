---
name: docker-engineering
description: Build multi-stage, non-root, credential-free Docker images and Compose stacks for reproducible local development and testing.
---
# Docker Engineering
## Activation Conditions
Use when editing `Dockerfile`, `.dockerignore`, or `docker-compose.yml`.
## Workflow & Verification
Exclude `.env` and `node_modules` via `.dockerignore`, run as non-root user, and configure `/health` checks.
