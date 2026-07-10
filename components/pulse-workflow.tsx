"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  createPulseReading,
  createRecoveryTest
} from "@/lib/pulse-storage";
import {
  calculateBpm,
  durations,
  measurementTypes,
  normalizeMeasurementType
} from "@/lib/measurements";

type Stage =
  | "home"
  | "prepare"
  | "count"
  | "complete"
  | "record"
  | "recovery-wait"
  | "recovery-record";

type Mode = "single" | "recovery";

function vibrate(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(pattern);
  }
}

function beep() {
  if (typeof window === "undefined") {
    return;
  }

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    return;
  }

  const context = new AudioContextClass();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.frequency.value = 740;
  gain.gain.value = 0.08;
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.18);
}

function readIntegerFromForm(formData: FormData, key: string): number {
  const value = Number(formData.get(key));

  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${key} must be a non-negative integer.`);
  }

  return value;
}

export function PulseWorkflow() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("home");
  const [mode, setMode] = useState<Mode>("single");
  const [durationSeconds, setDurationSeconds] = useState(15);
  const [prepCount, setPrepCount] = useState(3);
  const [rawCount, setRawCount] = useState("");
  const [initialRawCount, setInitialRawCount] = useState("");
  const [recoveryRawCount, setRecoveryRawCount] = useState("");
  const [waitRemaining, setWaitRemaining] = useState(60);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const bpm = useMemo(
    () => calculateBpm(Number(rawCount || 0), durationSeconds),
    [durationSeconds, rawCount]
  );
  const initialBpm = calculateBpm(Number(initialRawCount || 0), 15);
  const recoveryBpm = calculateBpm(Number(recoveryRawCount || 0), 15);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        reset();
      }
      if (stage === "home" && ["1", "2", "3"].includes(event.key)) {
        startSingle(durations[Number(event.key) - 1]);
      }
      if (stage === "home" && event.key.toLowerCase() === "r") {
        startRecovery();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  useEffect(() => {
    if (stage !== "prepare") {
      return;
    }

    const interval = window.setInterval(() => {
      setPrepCount((current) => {
        if (current <= 1) {
          window.clearInterval(interval);
          vibrate(80);
          setStage("count");
          return 1;
        }
        return current - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [stage]);

  useEffect(() => {
    if (stage !== "count") {
      return;
    }

    timeoutRef.current = window.setTimeout(() => {
      vibrate([160, 80, 160]);
      beep();
      setStage("complete");
    }, durationSeconds * 1000);

    return () => {
      if (timeoutRef.current) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, [durationSeconds, stage]);

  useEffect(() => {
    if (stage !== "complete") {
      return;
    }

    const id = window.setTimeout(() => {
      setStage(mode === "recovery" ? "recovery-record" : "record");
    }, 1200);

    return () => window.clearTimeout(id);
  }, [mode, stage]);

  useEffect(() => {
    if (stage !== "recovery-wait") {
      return;
    }

    const interval = window.setInterval(() => {
      setWaitRemaining((current) => {
        if (current <= 1) {
          window.clearInterval(interval);
          setDurationSeconds(15);
          setPrepCount(3);
          setStage("prepare");
          return 0;
        }
        return current - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [stage]);

  function startSingle(seconds: number) {
    setSaveError(null);
    setMode("single");
    setDurationSeconds(seconds);
    setPrepCount(3);
    setRawCount("");
    setStage("prepare");
  }

  function startRecovery() {
    setSaveError(null);
    setMode("recovery");
    setDurationSeconds(15);
    setPrepCount(3);
    setWaitRemaining(60);
    setInitialRawCount("");
    setRecoveryRawCount("");
    setStage("prepare");
  }

  function reset() {
    setSaveError(null);
    setStage("home");
    setMode("single");
    setRawCount("");
    setInitialRawCount("");
    setRecoveryRawCount("");
  }

  function submitReading(formData: FormData) {
    setIsSaving(true);
    setSaveError(null);

    try {
      const submittedDurationSeconds = readIntegerFromForm(
        formData,
        "durationSeconds"
      );
      const submittedRawCount = readIntegerFromForm(formData, "rawCount");
      const measurementType = normalizeMeasurementType(
        String(formData.get("measurementType") ?? "Resting")
      );
      const notesValue = String(formData.get("notes") ?? "").trim();

      if (!durations.includes(submittedDurationSeconds as 15 | 30 | 60)) {
        throw new Error("Duration must be 15, 30, or 60 seconds.");
      }

      createPulseReading({
        durationSeconds: submittedDurationSeconds,
        rawCount: submittedRawCount,
        bpm: calculateBpm(submittedRawCount, submittedDurationSeconds),
        measurementType,
        notes: notesValue.length > 0 ? notesValue : null
      });
      router.push("/dashboard");
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Unable to save.");
      setIsSaving(false);
    }
  }

  function submitRecovery(formData: FormData) {
    setIsSaving(true);
    setSaveError(null);

    try {
      const submittedInitialRawCount = readIntegerFromForm(
        formData,
        "initialRawCount"
      );
      const submittedRecoveryRawCount = readIntegerFromForm(
        formData,
        "recoveryRawCount"
      );
      const submittedInitialBpm = calculateBpm(submittedInitialRawCount, 15);
      const submittedRecoveryBpm = calculateBpm(submittedRecoveryRawCount, 15);

      createRecoveryTest({
        initialBpm: submittedInitialBpm,
        recoveryBpm: submittedRecoveryBpm,
        recoveryDrop: submittedInitialBpm - submittedRecoveryBpm
      });
      router.push("/dashboard");
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Unable to save.");
      setIsSaving(false);
    }
  }

  if (stage === "prepare") {
    return (
      <CenteredPanel>
        <p className="text-center text-3xl font-bold">Place fingers on pulse.</p>
        <div className="indicator mx-auto bg-[var(--red)] text-[var(--red)]" />
        <p className="text-center text-8xl font-bold leading-none">{prepCount}</p>
      </CenteredPanel>
    );
  }

  if (stage === "count") {
    return (
      <CenteredPanel>
        <div className="indicator mx-auto bg-[var(--green)] text-[var(--green)]" />
        <p className="text-center text-5xl font-black tracking-normal sm:text-7xl">
          COUNT NOW
        </p>
      </CenteredPanel>
    );
  }

  if (stage === "complete") {
    return (
      <CenteredPanel>
        <div className="indicator mx-auto bg-[var(--red)] text-[var(--red)]" />
        <p className="text-center text-6xl font-black tracking-normal sm:text-8xl">
          STOP
        </p>
      </CenteredPanel>
    );
  }

  if (stage === "record") {
    return (
      <RecordingForm
        bpm={bpm}
        durationSeconds={durationSeconds}
        isSaving={isSaving}
        rawCount={rawCount}
        reset={reset}
        saveError={saveError}
        setRawCount={setRawCount}
        submitReading={submitReading}
      />
    );
  }

  if (stage === "recovery-record") {
    const collectingInitial = initialRawCount === "";

    return (
      <CenteredPanel>
        <form
          onSubmit={(event) => {
            event.preventDefault();

            if (collectingInitial) {
              setWaitRemaining(60);
              setStage("recovery-wait");
              return;
            }

            const formData = new FormData(event.currentTarget);
            formData.set("initialRawCount", initialRawCount);
            submitRecovery(formData);
          }}
          className="mx-auto w-full max-w-md rounded-lg border border-[var(--panel-border)] bg-[var(--panel)] p-5"
        >
          <h2 className="text-2xl font-bold">
            {collectingInitial ? "Initial count" : "Recovery count"}
          </h2>
          <p className="mt-2 text-sm text-[var(--muted)]">Duration: 15 Seconds</p>
          <label className="mt-6 block text-sm font-semibold" htmlFor="recoveryRawCount">
            Raw Pulse Count
          </label>
          <input
            id="recoveryRawCount"
            name="recoveryRawCount"
            inputMode="numeric"
            min="0"
            pattern="[0-9]*"
            required
            value={collectingInitial ? initialRawCount : recoveryRawCount}
            onChange={(event) =>
              collectingInitial
                ? setInitialRawCount(event.target.value.replace(/\D/g, ""))
                : setRecoveryRawCount(event.target.value.replace(/\D/g, ""))
            }
            className="focus-ring mt-2 w-full rounded-md border border-[var(--panel-border)] bg-transparent px-4 py-4 text-4xl font-bold"
            placeholder="17"
          />
          <p className="mt-5 text-sm font-semibold text-[var(--muted)]">
            Calculated BPM
          </p>
          <p className="mt-1 text-5xl font-bold">
            {collectingInitial ? initialBpm : recoveryBpm}
          </p>
          {!collectingInitial ? (
            <p className="mt-3 text-xl font-bold">
              Recovery Drop: {initialBpm - recoveryBpm} BPM
            </p>
          ) : null}
          {saveError ? (
            <p className="mt-4 text-sm font-semibold text-[var(--red)]" role="alert">
              {saveError}
            </p>
          ) : null}
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={reset}
              className="focus-ring rounded-md border border-[var(--panel-border)] px-4 py-4 font-bold"
            >
              Discard
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="focus-ring rounded-md bg-[var(--foreground)] px-4 py-4 font-bold text-[var(--background)] disabled:opacity-60"
            >
              {collectingInitial ? "Continue" : "Save"}
            </button>
          </div>
        </form>
      </CenteredPanel>
    );
  }

  if (stage === "recovery-wait") {
    return (
      <CenteredPanel>
        <p className="text-center text-3xl font-bold">Rest quietly.</p>
        <p className="text-center text-8xl font-black leading-none">{waitRemaining}</p>
        <p className="text-center text-lg font-semibold text-[var(--muted)]">
          Second count starts automatically.
        </p>
      </CenteredPanel>
    );
  }

  return (
    <section className="flex flex-1 flex-col justify-center py-10">
      <div className="grid gap-4">
        {durations.map((seconds, index) => (
          <button
            key={seconds}
            type="button"
            onClick={() => startSingle(seconds)}
            className="focus-ring rounded-lg bg-[var(--foreground)] px-5 py-7 text-3xl font-bold tracking-normal text-[var(--background)]"
          >
            {seconds} Seconds
            <span className="sr-only"> Shortcut {index + 1}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={startRecovery}
          className="focus-ring rounded-lg border-2 border-[var(--foreground)] px-5 py-6 text-2xl font-bold"
        >
          Recovery Test
        </button>
      </div>
    </section>
  );
}

function RecordingForm({
  bpm,
  durationSeconds,
  isSaving,
  rawCount,
  reset,
  saveError,
  setRawCount,
  submitReading
}: {
  bpm: number;
  durationSeconds: number;
  isSaving: boolean;
  rawCount: string;
  reset: () => void;
  saveError: string | null;
  setRawCount: (value: string) => void;
  submitReading: (formData: FormData) => void;
}) {
  return (
    <CenteredPanel>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submitReading(new FormData(event.currentTarget));
        }}
        className="mx-auto w-full max-w-md rounded-lg border border-[var(--panel-border)] bg-[var(--panel)] p-5"
      >
        <input type="hidden" name="durationSeconds" value={durationSeconds} />
        <label className="block text-sm font-semibold" htmlFor="rawCount">
          Raw Pulse Count
        </label>
        <input
          id="rawCount"
          name="rawCount"
          inputMode="numeric"
          min="0"
          pattern="[0-9]*"
          required
          value={rawCount}
          onChange={(event) => setRawCount(event.target.value.replace(/\D/g, ""))}
          className="focus-ring mt-2 w-full rounded-md border border-[var(--panel-border)] bg-transparent px-4 py-4 text-4xl font-bold"
          placeholder="17"
          autoFocus
        />

        <div className="mt-5 grid gap-4">
          <div>
            <p className="text-sm font-semibold text-[var(--muted)]">Duration</p>
            <p className="text-2xl font-bold">{durationSeconds} Seconds</p>
          </div>
          <div>
            <p className="text-sm font-semibold text-[var(--muted)]">
              Calculated BPM
            </p>
            <p className="text-5xl font-bold">{bpm}</p>
          </div>
        </div>

        <label className="mt-6 block text-sm font-semibold" htmlFor="measurementType">
          Measurement Type
        </label>
        <select
          id="measurementType"
          name="measurementType"
          defaultValue="Resting"
          className="focus-ring mt-2 w-full rounded-md border border-[var(--panel-border)] bg-[var(--panel)] px-4 py-4 text-lg"
        >
          {measurementTypes.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>

        <label className="mt-5 block text-sm font-semibold" htmlFor="notes">
          Notes
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          className="focus-ring mt-2 w-full resize-none rounded-md border border-[var(--panel-border)] bg-transparent px-4 py-3"
          placeholder="Morning, after SUP, coffee"
        />

        {saveError ? (
          <p className="mt-4 text-sm font-semibold text-[var(--red)]" role="alert">
            {saveError}
          </p>
        ) : null}

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={reset}
            className="focus-ring rounded-md border border-[var(--panel-border)] px-4 py-4 font-bold"
          >
            Discard
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="focus-ring rounded-md bg-[var(--foreground)] px-4 py-4 font-bold text-[var(--background)] disabled:opacity-60"
          >
            Save
          </button>
        </div>
      </form>
    </CenteredPanel>
  );
}

function CenteredPanel({ children }: { children: React.ReactNode }) {
  return (
    <section className="flex flex-1 flex-col justify-center gap-9 py-10">
      {children}
    </section>
  );
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}
