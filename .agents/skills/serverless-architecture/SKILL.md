---
name: serverless-architecture
description: Maintain serverless Express compatibility with MongoDB connection reuse, bounded execution, and database-backed task checkpoints.
---
# Serverless Architecture
## Activation Conditions
Use when modifying Express startup, database pooling, or scheduled task execution.
## Workflow & Verification
Separate `app.js` from `server.js`; avoid in-memory cron/queues or persistent local filesystem assumptions.
