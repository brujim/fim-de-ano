"use client";

import { useActionState } from "react";
import { createGroup } from "@/app/actions";

export function CreateGroupForm() {
  const [state, action, pending] = useActionState(createGroup, undefined);
  return (
    <form action={action} className="card space-y-4">
      <h2 className="font-display text-xl font-semibold">Novo grupo</h2>
      <div>
        <label className="label" htmlFor="name">Nome</label>
        <input id="name" name="name" required className="input" placeholder="Família 2026" />
      </div>
      <div>
        <label className="label" htmlFor="description">Descrição <span className="text-muted">(opcional)</span></label>
        <textarea id="description" name="description" rows={2} className="input" placeholder="Ceia na casa da vó, 24/12" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="budget">Valor sugerido</label>
          <input id="budget" name="budget" inputMode="decimal" className="input" placeholder="R$ 100" />
        </div>
        <div>
          <label className="label" htmlFor="eventDate">Data</label>
          <input id="eventDate" name="eventDate" type="date" className="input" />
        </div>
      </div>
      {state?.error && <p role="alert" className="text-sm text-primary">{state.error}</p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Criando…" : "Criar grupo"}</button>
    </form>
  );
}
