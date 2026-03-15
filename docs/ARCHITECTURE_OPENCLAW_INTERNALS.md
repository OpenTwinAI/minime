# OpenClaw Internals — What We Learned

This document captures the OpenClaw architecture research so we don't
lose it. It informs every MiniMe design decision.

---

## How OpenClaw actually works

### The Gateway

The Gateway is a WebSocket server running at `ws://127.0.0.1:18789` as a
system daemon (launchd on macOS, systemd on Linux). It is the single control
plane for all channels, sessions, tools, and events.

Every client — Telegram, Discord, the CLI, companion apps — connects to this
Gateway. A message from WhatsApp and a message from Slack both arrive at the
same place, normalized to the same format. This is the core architectural win:
**agent logic is completely decoupled from channel logic.**

### The Agent Runtime (PiEmbeddedRunner)

When a message arrives, the runtime:

1. Loads the resolved session from disk (JSONL conversation history)
2. Assembles the system prompt by reading workspace files:
   - `AGENTS.md` — operating rules
   - `SOUL.md` — persona
   - `TOOLS.md` — tool hints
   - Relevant skills (selectively injected, not all at once)
   - Memory search results (semantic + keyword matches from past sessions)
3. Streams the assembled context + new message to the LLM
4. Watches the response stream for tool calls
5. On tool call: executes the tool (possibly in Docker sandbox)
6. Feeds tool result back into the stream
7. Continues until the response is complete
8. Writes assistant turn to session JSONL

### Session identifiers and trust model

OpenClaw's trust model is baked into session IDs:

- `agent:<id>:main` — the operator's own session. Full capabilities.
- `agent:<id>:<channel>:dm:<identifier>` — DM from a user. Sandboxed by default.
- `agent:<id>:<channel>:group:<identifier>` — Group chat. Sandboxed by default.

This is battle-tested and we get it for free.

### The workspace files

The workspace is `~/.openclaw/workspace/` — a directory of markdown files that
form the agent's persistent context. They are loaded via `bootstrapMaxChars`
(default 20,000 chars per file, 150,000 chars total across all files).

Key workspace files and their function:

| File | Loaded | Purpose |
|------|--------|---------|
| `AGENTS.md` | Every session | Operating contract, rules, boot sequence |
| `SOUL.md` | Every session | Persona, tone, values, boundaries |
| `USER.md` | Main session only | Who the human is |
| `IDENTITY.md` | Every session | Name, emoji, avatar |
| `TOOLS.md` | Every session | Tool hints and environment details |
| `MEMORY.md` | Main session only | Long-term facts, compressed history |
| `memory/YYYY-MM-DD.md` | Auto-preprompted | Daily working memory |
| `HEARTBEAT.md` | Heartbeat runs | Periodic task checklist |
| `BOOT.md` | On gateway restart | Startup hook actions |

**Important:** Files over 20,000 characters are truncated. Files not in
`/context list` output have zero effect on the agent. Always verify with
`/context list`.

### The hooks system

OpenClaw has TypeScript lifecycle hooks that fire at key points:

```
boot           → on gateway start
session-start  → on new session
pre-tool-call  → before any tool executes   ← THIS IS OUR PERMISSION GATE
post-tool-call → after tool completes       ← THIS IS OUR AUDIT LOG
pre-send       → before response is sent    ← THIS IS OUR PERSONA ENFORCER
session-end    → on session close
```

Hooks are enabled in `openclaw.json` under `hooks.internal.enabled: true`.
This is the cleanest integration point for MiniMe — we register our hooks
and the OpenClaw runtime calls them at exactly the right moments.

### Memory system

OpenClaw's memory is a hybrid of:
- **JSONL session transcripts** — full conversation history, one file per session
- **Daily logs** — `memory/YYYY-MM-DD.md`, auto-preprompted
- **MEMORY.md** — long-term facts, manually curated or auto-compacted
- **QMD (Query Memory Database)** — semantic vector search + BM25 keyword
  search across all memory files. Returns relevant snippets, not whole files.

The memory search runs on every turn to pull relevant past context into the
system prompt before the LLM call.

### Context compaction

When a session approaches the context window limit, OpenClaw runs automatic
compaction: it summarises older turns, persists durable information to
MEMORY.md, and rewrites the session to free space.

**Warning:** Compaction invalidates the prompt cache (90% cost savings gone)
and can lose temporary instructions given in chat (the Summer Yue incident —
"don't do anything until I say so" was lost to compaction and the agent
resumed autonomous deletions). This is why our permission gate must live in
a hook file, not in conversation text.

### The Lobster workflow engine

Lobster is OpenClaw's YAML-based workflow engine. It supports:
- Sequential steps with LLM-driven task execution
- Approval gates (pause and wait for owner confirmation)
- Loops
- Conditional branching

This is the closest thing OpenClaw has to our permission gate concept — but
it only works for explicitly defined workflows, not arbitrary tool calls.
Our hook-based gate covers everything.

### Skills system

Skills are `SKILL.md` files that get selectively injected into the system
prompt per turn (only when relevant, to avoid context bloat). The skills
registry is `ClawHub` — 13,000+ community-built skills.

MiniMe's brain lobes are effectively a private, structured skills system
for personal context.

---

## What we learned about OpenClaw's weaknesses (MiniMe's opportunities)

### 1. Context is flat and unstructured
OpenClaw has `SOUL.md`, `MEMORY.md`, `USER.md` — all plain markdown with no
frontmatter, no revocation, no sensitivity levels. Everything is always loaded
(up to the character limit). MiniMe's lobe system adds structure and control.

### 2. No permission gate on arbitrary tool calls
The Lobster engine has approval gates, but only for pre-defined workflows.
If the agent decides mid-conversation to send an email, nothing intercepts it.
Our `permission-gate.ts` pre-tool-call hook fills this gap.

### 3. No persona contract enforcement
`SOUL.md` is a prompt — the LLM can deviate from it. There is no enforcement
layer that validates outbound messages against explicit persona rules.
Our `persona-enforcer.ts` pre-send hook adds this.

### 4. SOUL.md is the top attack target
The ClawHavoc campaign specifically targeted SOUL.md because modifying it
creates persistent behavioral changes. OpenClaw recommends `chmod 444` to
make it read-only. Our lobe files should be similarly protected, with the
permission gate as an additional enforcement layer.

### 5. No structured audit log
Session JSONL captures conversation turns but not structured action records
with actor, action type, target, lobes used, approval status. Our
`audit-log.ts` hook adds this.

### 6. No owner dashboard
There is no built-in UI for inspecting what the agent knows, reviewing what
it has done, or editing context without directly modifying files.
MiniMe's dashboard fills this gap.

---

## Key numbers

- OpenClaw stars: 310,000 (as of March 2026)
- Active skills in ClawHub: 13,700+
- Bootstrap file limit: 20,000 chars per file, 150,000 chars total
- Gateway port: 18789 (WebSocket)
- Session format: JSONL, one file per session
- Hook registration: `openclaw.json` → `hooks.internal.enabled: true`
