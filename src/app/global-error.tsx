"use client";

import "./globals.css";

/**
 * Last-resort boundary for errors thrown in the root layout itself
 * (e.g. invalid environment configuration). Must render its own <html>/<body>.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh items-center justify-center p-6">
        <div role="alert" className="max-w-md space-y-4 text-center">
          <h1 className="text-2xl font-bold tracking-tight">Something went wrong</h1>
          <p className="text-muted-foreground">The application failed to load. Please try again.</p>
          {error.digest && (
            <p className="text-muted-foreground font-mono text-xs">Reference: {error.digest}</p>
          )}
          <button
            type="button"
            onClick={reset}
            className="bg-primary text-primary-foreground h-10 rounded-lg px-4 text-sm font-medium"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
