---
name: repository-audit
description: Inspect repository structure, dependencies, routes, schemas, security controls, and documentation to classify release blockers accurately.
---
# Repository Audit
## Activation Conditions
Use before Phase 7 hardening or release engineering.
## Objective
Identify implemented, partial, missing, insecure, and credential-blocked capabilities with file-level evidence.
## Workflow & Verification
1. Inspect manifests, routes, models, skills, and tests.
2. Classify findings (CRITICAL/HIGH/MEDIUM/LOW/INFO) in `docs/audit/FINAL_APPLICATION_AUDIT.md`.
3. Fix all CRITICAL/HIGH code blockers before release.
