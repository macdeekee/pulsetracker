import Link from "next/link";
import { PulseWorkflow } from "@/components/pulse-workflow";
import { ThemeToggle } from "@/components/theme-toggle";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col px-5 py-6">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-normal sm:text-4xl">
          Pulse Tracker
        </h1>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard"
            className="focus-ring rounded-md border border-[var(--panel-border)] bg-[var(--panel)] px-4 py-3 text-sm font-semibold text-[var(--foreground)]"
          >
            Dashboard
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <PulseWorkflow />
    </main>
  );
}
