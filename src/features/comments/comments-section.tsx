"use client";

import { useActionState, useEffect, useId, useOptimistic, useRef } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { type Comment } from "@/lib/api/schemas";

import { createCommentAction } from "./actions";
import { CommentItem } from "./comment-item";
import {
  commentInputSchema,
  EMPTY_COMMENT_INPUT,
  toFieldErrors,
  type CommentField,
  type CommentInput,
  type FieldErrors,
} from "./schema";

/** Upstream ids are not unique for created comments (always 501), so the UI keys by `key`. */
export type UiComment = Comment & { key: string; pending?: boolean };

/** The `useActionState` state is the single owner of everything the form produces (ADR-0006). */
export type CommentFormState = {
  added: UiComment[];
  values: CommentInput;
  fieldErrors?: FieldErrors;
  error?: string;
  submittedAt?: number;
};

const initialState: CommentFormState = { added: [], values: EMPTY_COMMENT_INPUT };

function readValues(formData: FormData): CommentInput {
  const read = (field: CommentField) => {
    const value = formData.get(field);
    return typeof value === "string" ? value : "";
  };
  return { name: read("name"), email: read("email"), body: read("body") };
}

type CommentsSectionProps = {
  postId: number;
  initialComments: Comment[];
};

export function CommentsSection({ postId, initialComments }: CommentsSectionProps) {
  const [state, formAction, isPending] = useActionState(submitComment, initialState);
  const [added, addOptimistic] = useOptimistic(state.added, (current, pending: UiComment) => [
    ...current,
    pending,
  ]);

  async function submitComment(
    prev: CommentFormState,
    formData: FormData,
  ): Promise<CommentFormState> {
    const values = readValues(formData);
    const parsed = commentInputSchema.safeParse(values);
    if (!parsed.success) {
      return { ...prev, values, fieldErrors: toFieldErrors(parsed.error), error: undefined };
    }

    const key = crypto.randomUUID();
    addOptimistic({ ...parsed.data, postId, id: 0, key, pending: true });

    try {
      const result = await createCommentAction(postId, parsed.data);
      if (result.status === "success") {
        return {
          added: [...prev.added, { ...result.comment, key }],
          values: EMPTY_COMMENT_INPUT,
          submittedAt: Date.now(),
        };
      }
      return { ...prev, values, fieldErrors: result.fieldErrors, error: result.message };
    } catch {
      // Network failure while calling the Server Action itself.
      return { ...prev, values, error: "Could not reach the server. Please try again." };
    }
  }

  // Disabling the controls while sending drops focus to <body>. When the action settles,
  // return focus to the first invalid field, or to the status message.
  const formRef = useRef<HTMLFormElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state === initialState) return;
    const firstInvalid = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (firstInvalid ?? statusRef.current)?.focus();
  }, [state]);

  const total = initialComments.length + state.added.length;
  const succeeded = state.submittedAt !== undefined && !state.error && !state.fieldErrors;

  return (
    <section aria-labelledby="comments-heading" className="space-y-6">
      <h2 id="comments-heading" className="text-xl font-semibold">
        Comments <span className="text-muted-foreground font-normal">({total})</span>
      </h2>

      {initialComments.length === 0 && added.length === 0 ? (
        <p className="text-muted-foreground">No comments yet. Be the first to comment.</p>
      ) : (
        <ul className="space-y-3" aria-label="Comments">
          {initialComments.map((comment) => (
            <CommentItem
              key={`server-${comment.id}`}
              name={comment.name}
              email={comment.email}
              body={comment.body}
            />
          ))}
          {added.map((comment) => (
            <CommentItem
              key={comment.key}
              name={comment.name}
              email={comment.email}
              body={comment.body}
              pending={comment.pending}
              highlight
            />
          ))}
        </ul>
      )}

      <Card>
        <form
          ref={formRef}
          action={formAction}
          noValidate
          aria-labelledby="comment-form-heading"
          className="space-y-4"
        >
          <div className="space-y-1">
            <h2 id="comment-form-heading" className="text-lg font-semibold">
              Leave a comment
            </h2>
            <p className="text-muted-foreground text-sm">
              Demo API: comments are accepted but not saved permanently, so they disappear after a
              reload.
            </p>
          </div>

          {/*
            Fields are locked while sending: React resets the form when the action settles,
            which would otherwise wipe anything typed in the meantime.
          */}
          <fieldset disabled={isPending} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                name="name"
                label="Name"
                autoComplete="name"
                defaultValue={state.values.name}
                error={state.fieldErrors?.name}
              />
              <Field
                name="email"
                label="Email"
                type="email"
                autoComplete="email"
                defaultValue={state.values.email}
                error={state.fieldErrors?.email}
              />
            </div>
            <Field
              name="body"
              label="Comment"
              multiline
              defaultValue={state.values.body}
              error={state.fieldErrors?.body}
            />
          </fieldset>

          <div className="flex flex-wrap items-center gap-4">
            <Button type="submit" disabled={isPending} aria-busy={isPending || undefined}>
              {isPending ? "Sending…" : "Post comment"}
            </Button>
            <div
              ref={statusRef}
              tabIndex={-1}
              aria-live="polite"
              className="text-sm focus-visible:outline-none"
            >
              {state.error ? (
                <p className="text-destructive">{state.error}</p>
              ) : succeeded && !isPending ? (
                <p className="text-success">Your comment was added.</p>
              ) : null}
            </div>
          </div>
        </form>
      </Card>
    </section>
  );
}

type FieldProps = {
  name: CommentField;
  label: string;
  defaultValue: string;
  error?: string;
  type?: string;
  autoComplete?: string;
  multiline?: boolean;
};

function Field({
  name,
  label,
  defaultValue,
  error,
  type = "text",
  autoComplete,
  multiline,
}: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const shared = {
    id,
    name,
    defaultValue,
    required: true,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errorId : undefined,
  };

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {multiline ? (
        <Textarea {...shared} rows={4} />
      ) : (
        <Input {...shared} type={type} autoComplete={autoComplete} />
      )}
      {error && (
        <p id={errorId} className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
