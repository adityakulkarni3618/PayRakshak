import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F17] flex items-center justify-center px-4">
      <div className="card-3d max-w-md w-full p-6 text-center space-y-4">
        <div className="text-xs font-mono uppercase tracking-widest text-sky-600 dark:text-sky-400">
          404 · Page Not Found
        </div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          We couldn&apos;t find that PayRakshak page
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Return to the AI Dispute Copilot or track an existing case reference.
        </p>
        <div className="flex items-center justify-center gap-3 pt-1">
          <Link href="/" className="btn-3d-primary text-xs">
            Open AI Copilot
          </Link>
          <Link href="/track" className="btn-3d-secondary text-xs">
            Track Case
          </Link>
        </div>
      </div>
    </div>
  );
}
