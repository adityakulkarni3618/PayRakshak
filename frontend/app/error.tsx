"use client";

import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F17] flex items-center justify-center px-4">
      <div className="card-3d max-w-md w-full p-6 text-center space-y-4">
        <div className="mx-auto h-11 w-11 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold text-lg">
          !
        </div>
        <h1 className="text-lg font-bold text-slate-900 dark:text-white">
          Something went wrong
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          {error?.message || "An unexpected interface error occurred. Your local dispute drafts remain safe."}
        </p>
        <div className="flex items-center justify-center gap-3 pt-1">
          <button type="button" onClick={reset} className="btn-3d-primary text-xs">
            Try Again
          </button>
          <Link href="/" className="btn-3d-secondary text-xs">
            Back to Workspace
          </Link>
        </div>
      </div>
    </div>
  );
}
