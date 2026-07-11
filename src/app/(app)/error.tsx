"use client";

// Next's per-segment error boundary (replaces the old <ErrorBoundary> wrappers).
export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-8">
      <div className="bg-surface border border-bear/30 rounded-xl p-6 max-w-xl w-full">
        <h2 className="text-bear font-semibold mb-2">Render Error</h2>
        <p className="text-sm text-gray-300 mb-3">{error.message}</p>
        <pre className="text-xs text-muted bg-background rounded p-3 overflow-auto max-h-48">
          {error.stack}
        </pre>
        <button
          onClick={reset}
          className="mt-4 text-sm text-accent hover:text-accent-hover"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
