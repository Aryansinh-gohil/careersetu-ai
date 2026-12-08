---
name: environment-management
description: Separate development, test, preview, and production environment schemas with startup validation and zero committed secrets.
---
# Environment Management
## Activation Conditions
Use when updating `.env.example` files or `environment.js`.
## Workflow & Verification
Validate production secrets at startup (`validateProductionSecrets`) and gracefully disable unconfigured integrations.
