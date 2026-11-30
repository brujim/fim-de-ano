"use client";

import Link from "next/link";
import { useState } from "react";

export function Reveal({ pick }: { pick: { id: string; name: string } }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="card relative overflow-hidden border-primary/30 bg-gradient-to-br from-primary/10 via-surface to-accent/10 text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-muted">Você tirou</p>
      {shown ? (
        <>
          <p className="mt-2 font-display text-4xl font-semibold text-primary">{pick.name}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link href={`/lista/${pick.id}`} className="btn-primary">Ver lista de desejos 🎁</Link>
            <button type="button" className="btn-ghost" onClick={() => setShown(false)}>Esconder</button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-2 font-display text-4xl font-semibold tracking-widest text-muted/60" aria-hidden>• • • • •</p>
          <button type="button" className="btn-primary mt-4" onClick={() => setShown(true)}>
            Revelar (só você vê)
          </button>
        </>
      )}
    </div>
  );
}
