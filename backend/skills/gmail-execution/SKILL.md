---
name: gmail-execution
description: Execute explicitly approved job application emails via Gmail API with draft-hash binding, daily rate caps, duplicate prevention, and idempotent state locking.
---

# Gmail Execution

## Objective
Safely send only user-approved application emails through the authorized Gmail API integration.

## Activation conditions
Activate strictly through the dedicated backend approval-and-send workflow, never via unrestricted chat tool calls.

## Required context
- Authenticated user ID, active Gmail OAuth connection, valid ApprovalRequest matching current draftHash.

## Available tools
- getGmailConnectionStatus
- validateApprovedApplication
- reserveApplicationSend
- sendApprovedApplication

## Execution workflow
1. Verify Gmail OAuth connection and refresh access token if needed.
2. Verify ApprovalRequest exists, is APPROVED, unexpired, and matches current draftHash.
3. Enforce daily per-user email limit and 24h recipient duplicate guard.
4. Atomically transition application status APPROVED -> SENDING with idempotency key.
5. Build RFC2822 MIME email with attached PDF resume and send via Gmail API.
6. Persist confirmed Gmail messageId/threadId and set status SENT.

## Validation rules
If draft changed after approval, reject send and require re-approval. On network ambiguity, mark SEND_STATUS_UNKNOWN and avoid blind retries.

## Failure handling
Record SEND_FAILED or SEND_STATUS_UNKNOWN in audit logs and notify user cleanly.

## Output
Return confirmed provider message metadata or honest failure details.
