# MiniMe Brain — Neuroscience Parallel

The MiniMe context brain is designed to mirror the modular, region-specific
nature of human memory. The key insight: just as different brain regions handle
different types of memory, MiniMe's lobes handle distinct types of context.
And unlike the human brain, we can surgically remove a lobe without affecting the others.

---

## Lobe-to-brain-region mapping

| MiniMe Lobe | Brain Region | What it handles |
|-------------|-------------|-----------------|
| Identity | Prefrontal cortex (self-model) | Sense of self, role, values, persona contract |
| Working | Working memory / prefrontal | Current task, active context, session state |
| Episodic | Hippocampus | Events, timeline, "what happened when" |
| Semantic | Temporal lobe (neocortex) | Facts, people, concepts, "what is true" |
| Behavioral | Basal ganglia + cerebellum | Habits, patterns, learned routines |
| Professional | Dorsolateral prefrontal | Goal-directed context, projects, roles |

---

## Key design properties

### Modularity
Each lobe is independent. Revoking episodic memory (the hippocampus equivalent)
makes MiniMe amnesiac about events, but it still knows facts (semantic),
still has behavioral patterns, and still knows who you are (identity).

This is impossible with the human brain — you cannot surgically remove your
hippocampus and keep everything else intact. But with software, we can.

### Persistence tiers
Human memory has different durability for different types. We mirror this:

- **Permanent** (identity, episodic, semantic, behavioral, professional) — persisted to disk, committed to git
- **Session** (working) — RAM equivalent. Wiped at session end, never committed.
- **TTL** (planned) — time-limited facts. "Remember this for 7 days."

### Revocation as forgetting
When you revoke a lobe, MiniMe effectively "forgets" that category of information.
Unlike human forgetting (which is lossy and unreliable), revocation here is:
- Instant
- Complete (the lobe is 100% excluded from context assembly)
- Reversible (the file is not deleted, just disabled)
- Auditable (git history shows when and what was revoked)

### Context assembly = attention
The context loader that assembles lobes into a system prompt is analogous to
the brain's attention system — selecting which memory regions are active and
relevant for the current task. The assembly order in config/minime.yaml controls
this: identity and behavioral are always "attended to" first; professional context
is loaded last and can be suppressed for personal tasks.

---

## What we can do that brains cannot

| Capability | Brain | MiniMe |
|------------|-------|--------|
| Selective revocation | No | Yes — per lobe |
| Read the contents | No (introspection is partial) | Yes — plain markdown |
| Edit memories | No | Yes — lobe editor |
| Version history | No | Yes — git |
| Clone for backup | No | Yes — copy the /brain dir |
| Transfer to new device | No | Yes |
| Inspect what's active | No | Yes — brain-inspect script |

---

## Implications for design

The brain-as-files model means MiniMe is not a black box. At any moment you can:

```bash
node scripts/brain-inspect.js           # see the full assembled context
node scripts/brain-inspect.js --lobe semantic  # inspect one lobe
git log brain/episodic/lobe.md          # see every change to episodic memory
git diff HEAD~1 brain/semantic/lobe.md  # see what changed and when
```

This transparency is the core product differentiator.
