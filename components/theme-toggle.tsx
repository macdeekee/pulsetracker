"use client";

import { useState } from "react";

export function ThemeToggle() {
  const [dark, setDark] = useState(
    () =>
      typeof document !== "undefined" &&
      document.documentElement.classList.contains("dark")
  );

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("pulse-theme", next ? "dark" : "light");
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle dark mode"
      title="Toggle dark mode"
      className="focus-ring grid size-11 place-items-center rounded-md border border-[var(--panel-border)] bg-[var(--panel)] text-lg font-bold"
    >
      {dark ? "☾" : "○"}
    </button>
  );
}
