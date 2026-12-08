---
name: fault-tolerance
description: Handle transient source timeouts, Gemini quota exhaustion, ambiguous Gmail failures, and expired task leases without data corruption.
---
# Fault Tolerance
## Activation Conditions
Use in scrapers, task queue leases, Gmail sender, and AI orchestrator fallbacks.
## Workflow & Verification
Preserve existing verified jobs on scrape errors; mark ambiguous sends `SEND_STATUS_UNKNOWN`; retry only safe operations.
