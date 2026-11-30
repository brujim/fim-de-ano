"use client";

import { useState, useSyncExternalStore } from "react";

const subscribe = () => () => {};

export function InviteLink({ code }: { code: string }) {
  const origin = useSyncExternalStore(subscribe, () => window.location.origin, () => "");
  const url = `${origin}/convite/${code}`;
  const [copied, setCopied] = useState(false);

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Amigo secreto", text: "Entra no nosso amigo secreto!", url });
        return;
      } catch {
        /* usuário cancelou: cai para copiar */
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-2">
      <input readOnly value={url} className="input font-mono text-xs" onFocus={(e) => e.currentTarget.select()} aria-label="Link de convite" />
      <button type="button" onClick={share} className="btn-secondary w-full">
        {copied ? "✓ Copiado!" : "Copiar / compartilhar link"}
      </button>
    </div>
  );
}
