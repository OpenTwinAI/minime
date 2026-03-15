# MiniMe — Tech Stack

Updated after OpenClaw architecture research.

---

## Layer model

```
MiniMe layer         → TypeScript hooks + workspace files + Next.js dashboard
OpenClaw layer       → Gateway, channels, agent runtime, memory search, tools
LLM layer            → Claude claude-sonnet-4-6 (via Anthropic API, pluggable)
```

---

## What OpenClaw provides (zero code from us)

| Capability | OpenClaw component |
|------------|-------------------|
| Always-on daemon | launchd (macOS) / systemd (Linux) service |
| 20+ messaging channels | Built-in adapters: Telegram, Signal, WhatsApp, Discord, Slack, Gmail (MCP)... |
| Agent runtime | PiEmbeddedRunner: context assembly, LLM streaming, tool execution |
| Memory search | Hybrid SQLite + vector embeddings + BM25 keyword (QMD) |
| Session history | Append-only JSONL per session |
| Multi-agent routing | Session-keyed trust model: main / dm / group |
| MCP integration | Native support — Gmail and Google Calendar already connected |
| Hook system | TypeScript lifecycle hooks at boot, session, tool call, send |
| Lobster workflows | YAML approval gates for pre-defined workflows |

---

## What MiniMe builds

### Hooks (TypeScript, run inside OpenClaw Gateway process)

| File | Hook type | Purpose |
|------|-----------|---------|
| `hooks/context-loader.ts` | boot | Reads enabled brain lobes → writes to system prompt |
| `hooks/permission-gate.ts` | pre-tool-call | Resolves action → auto/ask/block |
| `hooks/approval-router.ts` | called by gate | Sends Telegram approval request, polls for response |
| `hooks/audit-log.ts` | post-tool-call | Writes structured action entry to audit.jsonl |
| `hooks/persona-enforcer.ts` | pre-send | Validates outbound message against persona contract |

**Keep hook dependencies minimal.** Hooks run in the Gateway process. No heavy
npm packages. No slow startup. File I/O only.

### Brain lobes (Markdown + YAML frontmatter)

Stored in `~/.openclaw/workspace/brain/*/lobe.md`. Plain text. Git-versioned.
Human-readable and editable without tooling.

| Lobe | Persistence | Sensitivity |
|------|-------------|-------------|
| identity | permanent | low |
| working | session (never committed) | low |
| episodic | permanent | medium |
| semantic | permanent | medium |
| behavioral | permanent | medium |
| professional | permanent | high |

### Config files (YAML)

| File | Purpose |
|------|---------|
| `config/permissions.yaml` | Per-action permission levels |
| `config/channels.yaml` | Active channel integrations and credentials references |
| `config/minime.yaml` | Core agent config: name, LLM, approval timeout |

### Dashboard (Next.js, runs as separate local process)

| Layer | Choice | Reason |
|-------|--------|--------|
| Framework | Next.js 14 (app router) | Fast local dev, easy self-host, React ecosystem |
| Styling | Tailwind CSS | No overhead for a utility dashboard |
| Brain editor | Monaco Editor | VS Code editor in browser for lobe editing |
| Data layer | Direct filesystem reads | Brain is already files — no database needed |
| Auth | None in v1 (localhost only) | Dashboard not exposed externally |

---

## OpenClaw integration config

In `~/.openclaw/openclaw.json`:

```json
{
  "hooks": {
    "internal": {
      "enabled": true,
      "hooks": {
        "boot": "~/.openclaw/workspace/hooks/context-loader.ts",
        "pre-tool-call": "~/.openclaw/workspace/hooks/permission-gate.ts",
        "post-tool-call": "~/.openclaw/workspace/hooks/audit-log.ts",
        "pre-send": "~/.openclaw/workspace/hooks/persona-enforcer.ts"
      }
    }
  },
  "agents": {
    "defaults": {
      "workspace": "~/.openclaw/workspace",
      "sandbox": "non-main"
    }
  }
}
```

---

## What we deliberately avoided

| Avoided | Reason |
|---------|--------|
| Forking OpenClaw | Would own 18,000 commits; hooks API is the right boundary |
| External proxy for permission gate | Can't intercept pre-tool-call from outside the process |
| Vector database | OpenClaw's QMD already provides hybrid semantic + keyword search |
| Heavy hook dependencies | Hooks run in Gateway process — keep them lightweight |
| Database for audit log | Append-only JSONL is sufficient, grep-able, and matches OpenClaw's session format |
| Cloud backend | All data stays local; encrypted backup via rclone is optional |

---

## Version pinning

OpenClaw is 4 months old and moving fast. Pin the version:

```bash
pnpm add -g openclaw@<specific-version>
```

Track the OpenClaw changelog and Discord for breaking changes to the hooks API
and workspace file format. Our hook files and lobe schema are the only surfaces
that couple to OpenClaw internals — isolate and document those coupling points.
