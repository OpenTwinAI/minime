# MiniMe Permission Gate Design

Every outbound action MiniMe takes passes through the **permission gate** before
execution. The gate is the core safety mechanism — nothing fires without it.

## Permission levels

| Level  | Behavior |
|--------|----------|
| `auto` | Execute immediately, log the action |
| `ask`  | Send approval request to owner, wait up to `timeout_minutes` |
| `block`| Refuse permanently, log the attempt |

## Action taxonomy

Actions are namespaced as `channel.verb`:

```
email.read       — read and summarise inbox
email.draft      — compose a draft (not sent until approved)
email.send       — send email
email.reply      — reply to existing thread
sms.send         — send a text message
calendar.read    — read schedule
calendar.create  — create an event
calendar.modify  — change an existing event
message.send     — send Slack / Discord / Signal message
web.search       — search the web
web.browse       — open and read a URL
web.form_submit  — submit a form (always block in v1)
web.purchase     — any transaction (always block in v1)
```

## Default permission matrix (v1)

```yaml
email.read:       auto
email.draft:      auto
email.send:       ask
email.reply:      ask
sms.send:         ask
calendar.read:    auto
calendar.create:  ask
calendar.modify:  ask
message.send:     ask
web.search:       auto
web.browse:       auto
web.form_submit:  block
web.purchase:     block
```

## Approval flow

```
1. MiniMe constructs action intent: { action, target, content, lobes_used }
2. Gate checks permission level for action type
3a. auto  → log + execute
3b. ask   → send approval message to owner channel
           → owner replies approve / deny (or timeout fires deny)
           → log result + execute or abort
3c. block → log attempt + return refusal message
```

## Approval message format

When MiniMe sends an approval request, the message includes:
- What it wants to do (plain English)
- Who the target is
- A preview of the content
- Which memory lobes were used to generate it
- Approve / Deny buttons (or reply with Y/N)

This makes every action **auditable and transparent** before it happens.

## Timeout behavior

Default timeout: 30 minutes. If the owner does not respond, the action is
automatically denied and logged as `timed_out`.

Configurable per action type in `config/permissions.yaml`.
