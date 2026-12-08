# Backup, Disaster Recovery & Rollback Runbook

## 1. Backup & Recovery (MongoDB Atlas M0)
- **RPO**: 24 hours (daily encrypted export).
- **RTO**: 2 hours (restore to fresh Atlas M0 cluster or local MongoDB + redeploy Vercel environment).
- **Important M0 Limitation**: MongoDB Atlas M0 free tier does not provide automated continuous cloud backups. Perform scheduled encrypted exports from a trusted operator workstation:
  ```bash
  mongodump --uri="$MONGODB_URI" --archive=careersetu-backup.gz --gzip
  ```
  Encrypt `careersetu-backup.gz` before storing offsite; NEVER commit exports to Git.
- **Restore**: Test restore periodically against an isolated staging/local database using `mongorestore --archive=careersetu-backup.gz --gzip --nsInclude="careersetu_ai.*"`.

## 2. Rollback Procedures
- **Broken Frontend or Backend Release**: Promote the previous known-good deployment in Vercel Dashboard → Deployments → Promote to Production, or revert the commit and re-run CI.
- **Faulty Optional Integration (Gemini / Gmail / Live Research)**: Toggle environment feature flags (`GMAIL_ENABLED=false`, `ENABLE_LIVE_RESEARCH=false`, `TELEGRAM_ENABLED=false`) or `FeatureFlag` records via Admin API without rolling back code.
- **Database Index Changes**: Never run destructive collection drops automatically at startup; add new indexes non-destructively and verify query plans first.
