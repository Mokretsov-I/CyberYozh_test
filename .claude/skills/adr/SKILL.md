---
name: adr
description: Write or update an Architecture Decision Record in docs/adr. Use whenever a significant technical decision is made, reversed or superseded (framework/library choice, routing, caching, data flow, testing, deployment).
---

# Architecture Decision Records

ADRs live in `docs/adr/NNNN-kebab-title.md` (4-digit, monotonically increasing) and are indexed in
`docs/adr/README.md`. They are immutable once **Accepted**: to change a decision, write a new ADR
with status `Accepted` and mark the old one `Superseded by ADR-XXXX`.

## Template

```markdown
# ADR-NNNN: <Decision title in imperative form>

- **Status:** Proposed | Accepted | Superseded by ADR-XXXX
- **Date:** YYYY-MM-DD

## Context

What forces are at play (requirements, constraints, quirks)? Quote the task requirement if relevant.

## Decision

What we do, concretely enough that a reviewer can verify it in code.

## Alternatives considered

| Option | Pros | Cons | Why not chosen |

## Consequences

Positive, negative and follow-ups. Include how the decision is verified (tests, CI step).
```

## Checklist

- [ ] One decision per ADR.
- [ ] At least two real alternatives with honest trade-offs.
- [ ] Consequences mention testing/verification.
- [ ] Index in `docs/adr/README.md` updated.
