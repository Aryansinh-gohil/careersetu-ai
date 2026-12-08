---
name: deployment-verification
description: Execute non-destructive post-deployment smoke tests verifying health, auth, database read/write, and integration status.
---
# Deployment Verification
## Activation Conditions
Use with `backend/scripts/smokeTest.js` against preview or production URLs.
## Workflow & Verification
Verify HTTP status codes, database readiness, and isolated test account login without sending real emails.
