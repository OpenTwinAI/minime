# MiniMe

Your personal AI agent — transparent, revokable, controlled context.

Built on top of [OpenClaw](https://openclaw.ai). Unlike a black-box agent,
MiniMe's memory is stored as plain markdown files you can read, edit, and
selectively revoke. Nothing fires without passing through the permission gate.

## What makes it different

- **Transparent brain** — every lobe is a readable markdown file. No hidden state.
- **Surgical revocation** — disable any memory module without losing the others.
- **Permission gate** — every outbound action is auto/ask/block. You decide.
- **Persona contract** — explicit doc controlling what MiniMe can say about you.
- **Full audit log** — append-only JSONL of every action taken or attempted.

## Quick start

```bash
# Install deps (once gateway/package.json is set up)
pnpm install

# Inspect your brain
node scripts/brain-inspect.js

# Validate all lobes
node scripts/brain-validate.js

# Start the agent
node gateway/index.js
```

## Brain structure

```
brain/
├── identity/       always-on, cannot be revoked
├── working/        session-only, wiped at end, never committed
├── episodic/       events and timeline
├── semantic/       facts about people and the world
├── behavioral/     your communication patterns
└── professional/   work context, clients, projects
```

## Project phases

| Phase | Focus | Status |
|-------|-------|--------|
| 1 | Context schema + brain storage | 🔧 In design |
| 2 | Permission gate + action engine | 📋 Planned |
| 3 | Email, SMS, messaging channels | 📋 Planned |
| 4 | Safety layer + anti-injection | 📋 Planned |
| 5 | Owner control panel dashboard | 📋 Planned |

## Design documents

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — full system overview
- [`docs/BRAIN_SCHEMA.md`](docs/BRAIN_SCHEMA.md) — lobe format and design
- [`docs/PERMISSION_DESIGN.md`](docs/PERMISSION_DESIGN.md) — permission gate spec

---

> "The agent that works for you, not around you."
