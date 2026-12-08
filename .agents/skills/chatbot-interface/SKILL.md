---
name: chatbot-interface
description: Build accessible, responsive, production-ready conversational AI interfaces with streaming messages, rich job cards, source citations, approval workflows and agent execution states.
---

# Chatbot Interface

## Activation Conditions
Use when implementing or modifying chat interfaces, message components, conversation history, AI streaming, chat input, tool execution states, or rich AI responses.

## Workflow
1. Inspect the backend conversation contract (`/api/v1/chat/conversations/*`).
2. Render empty state with real user greeting, daily briefing, and quick-action prompts.
3. Build auto-resizing composer with mode selector (Auto, General Chat, Job Search, Live Research, Agent Mode), resume selector, Enter/Shift+Enter handling, and Stop button.
4. Connect SSE / JSON responses with `AbortController` cleanup.
5. Support copy, edit/resend, and follow-up suggestion chips.

## Restrictions
Never fabricate AI responses or simulate streaming/progress with fake frontend timers. Never render arbitrary AI-generated HTML.

## Acceptance Criteria & Testing
Works with real backend conversation APIs, renders structured cards and citations, and passes component/integration tests.
