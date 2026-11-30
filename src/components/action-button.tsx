"use client";

import { useState, useTransition } from "react";
import type { FormState } from "@/app/actions";

type Props = {
  action: () => Promise<FormState>;
  children: React.ReactNode;
  /** Se definido, exige um segundo clique de confirmação. */
  confirm?: string;
  pendingLabel?: string;
  className?: string;
};

export function ActionButton({ action, children, confirm, pendingLabel, className = "btn-secondary" }: Props) {
  const [pending, start] = useTransition();
  const [armed, setArmed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function run() {
    if (confirm && !armed) {
      setArmed(true);
      setError(null);
      return;
    }
    setArmed(false);
    start(async () => {
      const res = await action();
      setError(res?.error ?? null);
    });
  }

  const full = className.includes("w-full");
  return (
    <span className={full ? "flex w-full flex-col gap-1" : "inline-flex flex-col items-start gap-1"}>
      <span className={full ? "flex w-full flex-wrap items-center gap-2" : "inline-flex flex-wrap items-center gap-2"}>
        <button type="button" onClick={run} disabled={pending} className={full && armed ? className.replace("w-full", "flex-1") : className}>
          {pending ? (pendingLabel ?? "Aguarde…") : armed ? confirm : children}
        </button>
        {armed && (
          <button type="button" className="btn-ghost px-3" onClick={() => setArmed(false)}>
            Cancelar
          </button>
        )}
      </span>
      {error && <span role="alert" className="text-xs text-primary">{error}</span>}
    </span>
  );
}
