# MiniMe — Project Plan

## What we are building

MiniMe extends OpenClaw with a structured brain, a permission gate for all
tool calls (not just exec), and a focused companion dashboard. We do not
replace or replicate anything OpenClaw already provides.

---

## What already exists in OpenClaw (we leverage, not rebuild)

| Need | OpenClaw feature | Status |
|------|-----------------|--------|
| Always-on daemon | `openclaw gateway` | ✅ Ready |
| Browser dashboard | `openclaw dashboard` (Control UI) | ✅ Ready |
| Shell cmd approvals | `openclaw approvals` | ✅ Ready |
| Chat interface | Control UI + any channel | ✅ Ready |
| Session history | `openclaw sessions` | ✅ Ready |
| Memory search | `openclaw memory` (QMD) | ✅ Ready |
| Health diagnostics | `openclaw doctor` | ✅ Ready |
| Gmail integration | MCP (already connected) | ✅ Ready |
| Calendar integration | MCP (already connected) | ✅ Ready |
| Hooks system | `openclaw hooks` | ✅ Ready — we register into it |

---

## What we build

| Component | Phase | Why OpenClaw doesn't cover it |
|-----------|-------|-------------------------------|
| Brain lobe files | 1 | OpenClaw's workspace is flat/unstructured |
| Context loader hook | 1 | OpenClaw loads all workspace files; we need selective lobe assembly |
| Permission gate hook | 2 | Exec approvals only cover shell commands, not email/calendar/SMS |
| Approval router | 3 | OpenClaw's exec approval flow; we extend the pattern to all actions |
| Audit log hook | 4 | Session JSONL tracks conversation; we need structured action records |
| Persona enforcer hook | 4 | No enforcement layer on outbound content |
| Brain dashboard | 5 | Control UI has no lobe inspector, lobe editor, or brain-level views |

---

## Phase overview

| Phase | Focus | Gate |
|-------|-------|------|
| 1 | Brain + context loader | Lobes visible in `/context list`; brain-inspect script works |
| 2 | Permission gate | Hook intercepts all tool calls; auto/ask/block routes correctly |
| 3 | Approval router | End-to-end: MiniMe asks owner → owner responds → action fires or aborts |
| 4 | Audit log + persona enforcer | Every action logged; persona contract blocks invalid outbound |
| 5 | Brain dashboard | 4 views working against real brain data |

---

## Phase 1 — Brain + context loader

**Goal:** Replace OpenClaw's flat workspace files with MiniMe's structured
lobe system. Context loader hook assembles the enabled lobes into the system
prompt on every session boot.

**Integration:** Boot hook registered in `openclaw.json` →
`hooks/context-loader.ts` fires at session start.

**Deliverables:**

| Deliverable | Description |
|-------------|-------------|
| Lobe schema spec | YAML frontmatter: lobe, version, enabled, persistence, sensitivity |
| 6 lobe files | identity, episodic, semantic, behavioral, professional, working |
| context-loader.ts | Boot hook: reads enabled lobes → assembles → writes system prompt preamble |
| brain-inspect script | Shows assembled context and lobe status |
| brain-validate script | Checks schema validity + total size under 150k char limit |

**Key constraint:** All lobes combined must stay under 150,000 characters
(OpenClaw's `bootstrapTotalMaxChars`). Keep content dense, not verbose.
Verify with `/context list` after setup.

---

## Phase 2 — Permission gate

**Goal:** Every tool call — not just shell exec — passes through a gate
before execution. Gate reads `config/permissions.yaml` and routes to
auto / ask / block.

**Integration:** Pre-tool-call hook → `hooks/permission-gate.ts`

**Deliverables:**

| Deliverable | Description |
|-------------|-------------|
| permissions.yaml | Per-action permission levels for all action types |
| permission-gate.ts | Pre-tool-call hook: action → permission lookup → route |
| Test suite | Covers all action types and all three routing outcomes |

**Key constraint:** Hook must complete immediately for `auto` and `block`.
For `ask`, it suspends without blocking the Gateway thread.

---

## Phase 3 — Approval router

**Goal:** When gate routes to `ask`, owner gets a clear mobile-friendly
message and can respond with one tap. Full round-trip tested end-to-end.

**Integration:** `permission-gate.ts` calls `approval-router.ts` which sends
a Telegram message and polls for response.

**Note:** OpenClaw's existing exec approval flow (for shell commands) is the
pattern we follow — we extend it to all action types, not just exec.

**Deliverables:**

| Deliverable | Description |
|-------------|-------------|
| approval-router.ts | Sends structured Telegram approval message, polls for response |
| Telegram bot setup | Bot token + owner chat ID configured in channels.yaml |
| Approval message format | Shows: action, target, content preview, lobes used, approve/deny |
| Timeout logic | Auto-deny after 30 min (configurable); log as timed_out |

**Approval message format (mobile-first):**
```
🟡 MiniMe wants to act

Action:  email.send
To:      james@acme.com
Preview: "Hi James, following up on the proposal..."
Lobes:   professional + episodic

✅ YES   ❌ NO
(Auto-denied in 30 min)
```

---

## Phase 4 — Audit log + persona enforcer

**Goal:** Full action audit trail. Outbound messages validated against
persona contract. Prompt injection hardened before email access is used.

**Integration:**
- Post-tool-call hook → `hooks/audit-log.ts`
- Pre-send hook → `hooks/persona-enforcer.ts`

**Deliverables:**

| Deliverable | Description |
|-------------|-------------|
| audit-log.ts | Post-tool-call hook: structured JSONL entry per action |
| Audit log schema | Fields: timestamp, action, target, lobes_used, outcome, approved_by |
| persona-enforcer.ts | Pre-send hook: validates against persona contract in identity lobe |
| Injection guard | External content wrapped in [UNTRUSTED INPUT] before LLM context |
| Impersonation check | All third-party outbound messages include AI agent disclosure |

**Do not enable email access before this phase is complete.**

---

## Phase 5 — Brain dashboard

**Goal:** A focused 4-view companion to OpenClaw's existing Control UI.
Does not replicate what the Control UI already does — only adds brain-specific
views that don't exist there.

**OpenClaw Control UI handles:** chat, gateway config, exec approvals,
session history, nodes, health. We do not redo any of this.

**MiniMe dashboard adds:**

| View | Description |
|------|-------------|
| Brain inspector | All 6 lobes: content, last updated, enabled/revoked, revoke button |
| Lobe editor | Monaco editor for any lobe file. Saves directly to workspace. |
| Permission editor | Toggle per-action level (writes to permissions.yaml live) |
| Audit log viewer | Searchable table of all audit.jsonl entries |

**Stack:** Next.js 14, Tailwind CSS, Monaco Editor. Localhost only. No auth.

**Scope:** Exactly these 4 views. No extras. Timebox strictly.

---

## Summary

- **OpenClaw installs:** 0 code changes
- **MiniMe-specific files:** 5 TypeScript hooks + 4 Next.js views + 6 lobe files
- **MVP (working gated agent):** End of Phase 3
- **Production-safe:** End of Phase 4
- **Full transparency UX:** End of Phase 5
