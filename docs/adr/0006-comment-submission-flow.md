# ADR-0006: Comment submission via Server Action + optimistic UI

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

The comments page lists comments and has a form; after submitting, the new comment must appear on the
page. JSONPlaceholder accepts `POST /posts/{id}/comments` but **does not persist** the data and returns
`id: 501` for every created comment (and `postId` as a string).

## Decision

- **Shared schema** `commentInputSchema` (zod): `name` 2–100 chars, `email` valid email ≤ 254, `body` 5–2000 chars,
  all trimmed. Used on the client (instant feedback) and on the server (authoritative).
- **Server Action** `createCommentAction(postId, input)` in `src/features/comments/actions.ts`:
  validates `postId` and input, calls `createComment` in the data layer, returns a discriminated union:
  `{ status: "success", comment } | { status: "error", message, fieldErrors? }`. Expected failures
  never throw; unexpected ones are logged server-side and converted to a generic message (no internals leak).
- **Client** `CommentsSection` (client component) receives server-rendered comments. **The
  `useActionState` state is the single owner** of everything the form produces — no extra `useState`, no
  effects reacting to action results (those double-apply under StrictMode):

  ```ts
  type FormState = {
    added: UiComment[]; // comments confirmed in this session
    values: CommentInput; // last submitted values ("" after success)
    fieldErrors?: FieldErrors; // client- or server-side validation errors
    error?: string; // non-field error (upstream failure)
    submittedAt?: number; // changes on every success (status message)
  };
  ```

  - The client reducer passed to `useActionState(reducer, initial)`:
    1. validates `FormData` with the shared schema → on failure returns `{...prev, values, fieldErrors}` (no request);
    2. calls `addOptimistic(...)` so the comment appears immediately with a "Sending…" badge;
    3. awaits the Server Action and returns either `{added: [...prev.added, confirmed], values: empty}` or
       `{...prev, values, error, fieldErrors}`. When the transition ends, the optimistic entry is dropped
       automatically (rolled back on error, replaced by the confirmed comment on success).
  - **Form reset semantics:** React 19 resets uncontrolled fields after every `<form action>` call,
    _including_ ones that return an error state. Inputs therefore render `defaultValue={state.values.x}`;
    the automatic reset restores exactly the submitted values on error and empty values on success.
  - **React keys are client-generated** (`crypto.randomUUID()`), never the upstream `id` (always 501);
  - submit button is disabled while pending (prevents double submits); status is announced via `aria-live`;
  - the newly added comment is visually highlighted.

- Non-persistence is made explicit in the UI ("Demo API: comments are not saved permanently") and in the README.
- No `revalidatePath`: revalidating would _remove_ the just-added comment because the upstream does not store it.

## Alternatives considered

| Option                                     | Pros           | Cons                                                            | Why not chosen                                     |
| ------------------------------------------ | -------------- | --------------------------------------------------------------- | -------------------------------------------------- |
| Client `fetch` straight to JSONPlaceholder | Simple         | Exposes upstream, no server validation, CORS/env coupling       | Server boundary is the production pattern          |
| Route Handler `POST /api/comments`         | Familiar REST  | More boilerplate, manual CSRF considerations                    | Server Actions provide origin checks + typed calls |
| Persist session comments in `localStorage` | Survive reload | Diverges from the "server is source of truth" model; stale data | Out of scope; mentioned as possible follow-up      |
| react-hook-form                            | Rich form API  | Extra dependency for 3 fields                                   | Native forms + React 19 hooks suffice              |

## Consequences

- Comments added by the user disappear on reload — expected with a fake API and clearly communicated.
- The client wrapper needs JavaScript (client validation + optimistic entry); the form is not
  progressively enhanced. This is a conscious trade-off; progressive enhancement is provided for Show More.
- The Server Action is posted to the rewritten public URL (`/post-{id}-comments`); Next resolves the
  rewrite before dispatching the action — covered by the e2e flow against `next start`.
- Server Actions compare `Origin` with `Host`/`X-Forwarded-Host` (CSRF protection). Behind a reverse proxy
  that rewrites the host, configure `experimental.serverActions.allowedOrigins` (documented in README).
- Rate limiting is out of scope (would be added at the edge/WAF).
- Verified by `schemas.test.ts`, `actions.test.ts`, `comments-section.test.tsx` (optimistic entry, values kept on
  server error and cleared on success, duplicate upstream ids) and Playwright `comments.spec.ts`.
