# ADR-0001: Record architecture decisions

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

This is a take-home assignment evaluated on engineering quality, not only on functional
completeness. Reviewers need to understand _why_ things are built the way they are, quickly.

## Decision

Record every significant decision as a lightweight ADR (Michael Nygard format, extended with an
"Alternatives considered" table) in `docs/adr`. Decisions are reviewed by an independent
"solution critic" agent (`.claude/agents/solution-critic.md`) before implementation starts.

ADRs written before implementation are amended in place while they pass the design quality gate.
Once implementation starts they are immutable; later changes are recorded in a new superseding ADR.

## Alternatives considered

| Option                | Pros              | Cons                                | Why not chosen                |
| --------------------- | ----------------- | ----------------------------------- | ----------------------------- |
| Single design doc     | One place to read | Decisions and rationale get diluted | Harder to review individually |
| Comments in code only | Close to the code | No alternatives/trade-offs recorded | Rationale lost                |

## Consequences

- Slight overhead per decision; in return reviewers get explicit trade-offs.
- `docs/architecture.md` describes the _resulting_ architecture and links back to ADRs.
