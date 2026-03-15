# MiniMe Architecture

## Core insight

MiniMe is a **structured workspace + permission gate hooks + brain dashboard**
that runs on top of OpenClaw. OpenClaw provides the entire runtime, channels,
daemon, memory search, tool execution — and also a built-in Control UI dashboard
and an exec approvals system. MiniMe adds the missing layer for personal agent
use: modular revokable context, per-action permissions beyond exec, a persona
contract, and a brain-specific transparency view.

```
┌──────────────────────────────────────────────────────┐
│                    MiniMe layer                      │
│                                                      │
│  brain/           hooks/              dashboard/     │
│  (structured      context-loader      (brain view    │
│   lobe files)     permission-gate     only — 4       │
│                   audit-log           focused views) │
│                   persona-enforcer                   │
│                                                      │
├──────────────────────────────────────────────────────┤
│              OpenClaw runtime (we do not touch)      │
│                                                      │
│  Gateway daemon    Control UI          Exec approvals│
│  Agent runtime     (chat, config,      (shell cmd    │
│  Channel adapters   sessions, nodes)    gating)      │
│  Memory search     Hooks system        MCP support   │
└──────────────────────────────────────────────────────┘
```

---

## What OpenClaw already provides (confirmed from CLI + docs)

| Component | What it does | How to access |
|-----------|-------------|---------------|
| Gateway daemon | Always-on WebSocket process (launchd/systemd) | `openclaw gateway` |
| Control UI dashboard | Browser UI: chat, config, sessions, exec approvals | `openclaw dashboard` |
| Exec approvals | ask/auto/deny for shell command execution, with allowlists | `openclaw approvals` |
| Channel adapters | 20+ messaging apps → normalized message format | `openclaw channels` |
| Agent runtime | PiEmbeddedRunner: context assembly, LLM streaming, tool execution | Internal |
| Memory search | Hybrid SQLite + vector + BM25 keyword (QMD) | `openclaw memory` |
| Hooks system | TypeScript lifecycle hooks: boot, pre/post tool call, pre-send | `openclaw hooks` |
| Lobster workflows | YAML approval gates for pre-defined workflows | Internal |
| Skills system | SKILL.md files selectively injected per turn | `openclaw skills` |
| MCP support | Native MCP: Gmail + Google Calendar already connected | `openclaw configure` |
| TUI | Terminal UI for monitoring | `openclaw tui` |
| Session log | `openclaw sessions` — view conversation history | `openclaw sessions` |
| Health/doctor | Diagnose and fix channel/gateway issues | `openclaw doctor` |
| Cron | Scheduled tasks | `openclaw cron` |
| Security helpers | Security audit and hardening | `openclaw security` |

---

## Critical distinction: exec approvals vs MiniMe's permission gate

OpenClaw's `openclaw approvals` is specifically for **shell command execution**
(the `exec` tool). It is not designed for arbitrary tool calls like email sends,
calendar creates, or SMS messages.

MiniMe's `permission-gate.ts` hook covers the full action space:

| Action type | OpenClaw exec approvals | MiniMe permission gate |
|-------------|------------------------|----------------------|
| Shell commands | ✅ Built-in | ✅ Also covered |
| Email send/reply | ❌ Not covered | ✅ We build this |
| Calendar create/modify | ❌ Not covered | ✅ We build this |
| SMS send | ❌ Not covered | ✅ We build this |
| Slack/Discord message | ❌ Not covered | ✅ We build this |
| Web form submit | ❌ Not covered | ✅ We build this |

Our hook extends the approvals concept to every tool call, not just exec.

---

## What MiniMe's dashboard adds vs OpenClaw's Control UI

OpenClaw's built-in dashboard (`openclaw dashboard`) covers:
- Chat with the agent
- Gateway configuration
- Session history viewer
- Exec approvals management
- Node and device management

**What it does not have (MiniMe adds):**
- Brain lobe inspector — view enabled/revoked lobes and their content
- Lobe editor — inline editor for any lobe file
- MiniMe-specific permission editor — `permissions.yaml` for non-exec actions
- MiniMe audit log viewer — structured action log from `audit-log.ts` hook

MiniMe's dashboard is a **focused companion** to the existing Control UI,
not a replacement. It handles exactly the 4 views that are specific to the
brain and permission model.

---

## What MiniMe adds (the full build list)

| Component | File | Hook type | Purpose |
|-----------|------|-----------|---------|
| Brain lobes | `brain/*/lobe.md` | — | Structured workspace files with YAML frontmatter |
| Context loader | `hooks/context-loader.ts` | boot | Assembles enabled lobes → system prompt |
| Permission gate | `hooks/permission-gate.ts` | pre-tool-call | Routes all tool calls: auto/ask/block |
| Approval router | `hooks/approval-router.ts` | (called by gate) | Sends Telegram approval message, waits |
| Audit log | `hooks/audit-log.ts` | post-tool-call | Writes structured JSONL action entries |
| Persona enforcer | `hooks/persona-enforcer.ts` | pre-send | Validates outbound against persona contract |
| Brain dashboard | `dashboard/` | — | 4-view Next.js companion to Control UI |

**Total net-new code: 5 TypeScript hook files + 4 Next.js views.**

---

## Data flow

```
Owner message (via any channel: Telegram / Signal / Gmail / etc.)
        │
        ▼
OpenClaw Gateway (WebSocket control plane, port 18789)
        │
        ▼
[MiniMe HOOK: context-loader.ts — boot]
  Reads enabled brain lobes → assembles → writes to system prompt preamble
        │
        ▼
OpenClaw Agent Runtime (PiEmbeddedRunner)
  Assembles full context: system prompt + memory search + session history
  Streams to LLM (Claude claude-sonnet-4-6)
        │
        ▼
LLM generates response (may include tool call intent)
        │
        ▼
[MiniMe HOOK: permission-gate.ts — pre-tool-call]
  Resolves action against config/permissions.yaml
  ├── auto   → log + pass through
  ├── ask    → approval-router.ts → Telegram message to owner
  │            polls for response (approve / deny / timeout → deny)
  └── block  → abort + log
        │
        ▼
OpenClaw executes tool (email, calendar, exec, web, etc.)
        │
        ▼
[MiniMe HOOK: audit-log.ts — post-tool-call]
  Writes structured entry: action, target, outcome, lobes_used, approved_by
        │
        ▼
[MiniMe HOOK: persona-enforcer.ts — pre-send]
  Validates outbound message against persona contract in identity lobe
  Ensures AI agent disclosure in all outbound messages to third parties
        │
        ▼
Response delivered to owner via original channel
```

---

## File structure

```
~/.openclaw/workspace/              ← OpenClaw workspace (MiniMe lives here)
│
├── brain/                          ← MiniMe brain lobes (our core innovation)
│   ├── identity/lobe.md            ← always-on: who you are + persona contract
│   ├── episodic/lobe.md            ← events, timeline, what happened
│   ├── semantic/lobe.md            ← facts, people, preferences
│   ├── behavioral/lobe.md          ← communication patterns, habits
│   ├── professional/lobe.md        ← projects, clients, work context
│   └── working/lobe.md             ← session-only RAM (never committed)
│
├── hooks/                          ← MiniMe TypeScript hooks
│   ├── context-loader.ts           ← boot: assemble lobes → system prompt
│   ├── permission-gate.ts          ← pre-tool-call: ask/auto/block
│   ├── approval-router.ts          ← Telegram approval request + polling
│   ├── audit-log.ts                ← post-tool-call: structured action log
│   └── persona-enforcer.ts         ← pre-send: persona contract validation
│
├── config/
│   ├── permissions.yaml            ← per-action permission levels
│   ├── channels.yaml               ← channel integrations + credential refs
│   └── minime.yaml                 ← agent config: name, LLM, timeout
│
├── logs/
│   └── audit.jsonl                 ← append-only MiniMe action log
│
└── dashboard/                      ← Next.js brain companion dashboard
    └── ...

~/.openclaw/                        ← OpenClaw owns this (do not touch)
    ├── openclaw.json               ← Gateway config (we add hook registrations)
    ├── credentials/                ← OAuth tokens, API keys
    └── agents/.../sessions/        ← Conversation JSONL files
```

---

## openclaw.json hook registration

```json
{
  "hooks": {
    "internal": {
      "enabled": true,
      "hooks": {
        "boot":           "~/.openclaw/workspace/hooks/context-loader.ts",
        "pre-tool-call":  "~/.openclaw/workspace/hooks/permission-gate.ts",
        "post-tool-call": "~/.openclaw/workspace/hooks/audit-log.ts",
        "pre-send":       "~/.openclaw/workspace/hooks/persona-enforcer.ts"
      }
    }
  }
}
```
