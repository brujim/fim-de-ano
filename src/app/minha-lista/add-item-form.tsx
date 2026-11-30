"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { addItem, lookupProduct, type FormState } from "@/app/actions";

const EMPTY = { url: "", title: "", imageUrl: "", price: "", notes: "" };
export type ItemFields = typeof EMPTY;

export function AddItemForm({
  initial,
  redirectTo,
  heading = "Adicionar presente",
}: {
  /** Valores pré-preenchidos (ex.: vindos do botão "favorito mágico"). */
  initial?: Partial<ItemFields>;
  /** Para onde ir após salvar; sem isso o formulário só é limpo. */
  redirectTo?: string;
  heading?: string;
}) {
  const router = useRouter();
  const [fields, setFields] = useState<ItemFields>({ ...EMPTY, ...initial });
  const [lookupMsg, setLookupMsg] = useState<string | null>(null);
  const [looking, startLookup] = useTransition();
  const [state, action, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const res = await addItem(prev, fd);
    if (res?.ok) {
      if (redirectTo) {
        router.push(redirectTo);
        return res;
      }
      setFields(EMPTY);
      setLookupMsg(null);
    }
    return res;
  }, undefined);

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setFields((f) => ({ ...f, [k]: e.target.value }));

  function lookup() {
    if (!fields.url) return;
    setLookupMsg(null);
    startLookup(async () => {
      const res = await lookupProduct(fields.url);
      if (res.error || !res.data) {
        setLookupMsg(res.error ?? "Não encontrei o produto.");
        return;
      }
      const d = res.data;
      setFields((f) => ({
        ...f,
        url: d.url,
        title: d.title ?? f.title,
        imageUrl: d.imageUrl ?? f.imageUrl,
        price: d.priceCents != null ? (d.priceCents / 100).toFixed(2).replace(".", ",") : f.price,
      }));
      if (!d.title) setLookupMsg("Encontrei a página, mas não o nome. Preencha manualmente.");
      else if (d.priceCents == null)
        setLookupMsg("A loja não liberou preço/foto automaticamente. Confira o nome e informe o preço.");
    });
  }

  return (
    <form action={action} className="card space-y-4 lg:sticky lg:top-24">
      <h2 className="font-display text-xl font-semibold">{heading}</h2>

      <div>
        <label className="label" htmlFor="url">Link do produto</label>
        <div className="flex gap-2">
          <input
            id="url"
            name="url"
            type="url"
            className="input"
            placeholder="https://www.mercadolivre.com.br/…"
            value={fields.url}
            onChange={set("url")}
            onBlur={() => !fields.title && fields.url && lookup()}
          />
          <button type="button" onClick={lookup} disabled={looking || !fields.url} className="btn-secondary shrink-0 px-4">
            {looking ? "…" : "Buscar"}
          </button>
        </div>
        <p className="mt-1 text-xs text-muted">Mercado Livre, Amazon, Magalu ou KaBuM! — ou deixe em branco.</p>
        {lookupMsg && <p className="mt-1 text-xs text-gold">{lookupMsg}</p>}
      </div>

      {fields.imageUrl && (
        <div className="flex h-32 items-center justify-center rounded-xl bg-white p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={fields.imageUrl} alt="" className="max-h-full object-contain" referrerPolicy="no-referrer" />
        </div>
      )}
      <input type="hidden" name="imageUrl" value={fields.imageUrl} />

      <div>
        <label className="label" htmlFor="title">Nome do presente</label>
        <input id="title" name="title" required className="input" value={fields.title} onChange={set("title")} placeholder="Fone de ouvido bluetooth" />
      </div>
      <div>
        <label className="label" htmlFor="price">Preço aproximado</label>
        <input id="price" name="price" inputMode="decimal" className="input" value={fields.price} onChange={set("price")} placeholder="R$ 199,90" />
      </div>
      <div>
        <label className="label" htmlFor="notes">Observações</label>
        <textarea id="notes" name="notes" rows={2} className="input" value={fields.notes} onChange={set("notes")} placeholder="Cor preta, tamanho M…" />
      </div>
      {state?.error && <p role="alert" className="text-sm text-primary">{state.error}</p>}
      <button className="btn-primary w-full" disabled={pending || looking}>{pending ? "Salvando…" : "Adicionar à lista"}</button>
    </form>
  );
}
