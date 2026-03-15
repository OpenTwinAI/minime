# MiniMe Brain Schema

The context brain is a collection of **lobes** — structured markdown files stored
locally in `/brain/`. Each lobe maps to a distinct type of memory, inspired by
neuroscience regions. The LLM only sees what is enabled.

## Lobe file format

Every lobe is a `.md` file with YAML frontmatter:

```yaml
---
lobe: identity          # lobe ID (matches directory name)
version: 1
enabled: true           # false = revoked (file kept, never injected)
persistence: permanent  # permanent | session | ttl
ttl_days: null          # only used when persistence: ttl
last_updated: 2026-03-14
sensitivity: low        # low | medium | high
tags: []
---
```

The markdown body below the frontmatter is the actual context content that gets
injected into the LLM system prompt.

---

## Lobe directory

| Lobe           | Persistence | Sensitivity | Purpose |
|----------------|-------------|-------------|---------|
| `identity`     | permanent   | low         | Name, timezone, role, tone. Always-on. Cannot be revoked. |
| `working`      | session     | low         | Current task, open threads. Wiped at session end. Never committed to git. |
| `episodic`     | permanent   | medium      | Events, conversations, timeline. What happened when. |
| `semantic`     | permanent   | medium      | Facts about people, places, preferences. What you know. |
| `behavioral`   | permanent   | medium      | Communication patterns, habits, style. How you operate. |
| `professional` | permanent   | high        | Projects, clients, work context. What you work on. |

---

## Context assembly

At runtime, the **context loader** reads all enabled lobes, assembles them in
priority order, and injects them as the agent's system prompt preamble. Revoked
lobes are skipped entirely — the LLM never sees their content.

Assembly order (highest priority first):
1. Identity (always injected)
2. Working memory (session only)
3. Behavioral (shapes all responses)
4. Semantic (facts about world)
5. Episodic (recent events)
6. Professional (work context, injected when relevant)

---

## Revocation model

Revoking a lobe sets `enabled: false` in the frontmatter. The file is NOT
deleted — you can restore it at any time. The git history preserves every
version of every lobe.

**What happens when you revoke:**
- The lobe is excluded from all future context assembly
- Existing audit log entries that reference the lobe remain intact
- MiniMe gains no new information from that lobe until restored

---

## Persona contract

The `identity` lobe also contains the **persona contract** — an explicit
statement of what MiniMe may and may not say when representing you:

```markdown
## Persona contract

MiniMe may:
- Confirm my name and general role
- Share my professional context if relevant
- Describe my communication preferences

MiniMe must never:
- Claim to be me (a human)
- Share financial information
- Disclose home address or personal location
- Make commitments on my behalf without approval
```
