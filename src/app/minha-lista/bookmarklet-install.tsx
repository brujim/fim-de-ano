"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { buildBookmarklet } from "@/lib/bookmarklet";

const subscribe = () => () => {};

export function BookmarkletInstall() {
  const origin = useSyncExternalStore(subscribe, () => window.location.origin, () => "");
  const linkRef = useRef<HTMLAnchorElement>(null);
  const [hint, setHint] = useState<string | null>(null);
  const code = origin ? buildBookmarklet(origin) : "";

  // O React bloqueia URLs `javascript:` no JSX; definimos o href direto no DOM.
  useEffect(() => {
    if (code && linkRef.current) linkRef.current.setAttribute("href", code);
  }, [code]);

  async function copy() {
    await navigator.clipboard.writeText(code);
    setHint("Código copiado! Crie um favorito e cole no campo de endereço (URL).");
  }

  return (
    <details className="card group">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold">
        <span>✨ Botão “Adicionar à lista” para qualquer loja</span>
        <span className="text-muted transition group-open:rotate-180" aria-hidden>▾</span>
      </summary>
      <div className="mt-4 space-y-4 text-sm">
        <p className="text-muted">
          Funciona no Mercado Livre, Magalu, Amazon, KaBuM! e na maioria das lojas, puxando nome, foto e preço da
          página que você está vendo.
        </p>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Mostre a barra de favoritos (<kbd className="rounded bg-surface-2 px-1">Ctrl</kbd>+<kbd className="rounded bg-surface-2 px-1">Shift</kbd>+<kbd className="rounded bg-surface-2 px-1">B</kbd>).</li>
          <li><strong>Arraste</strong> o botão abaixo até a barra.</li>
          <li>Na página de um produto, clique no favorito 🎁.</li>
        </ol>
        <div className="flex justify-center py-1">
          <a
            ref={linkRef}
            draggable
            onClick={(e) => {
              e.preventDefault();
              setHint("Não clique aqui: arraste o botão para a barra de favoritos.");
            }}
            className="btn-primary cursor-grab select-none active:cursor-grabbing"
            title="Arraste para a barra de favoritos"
          >
            🎁 Adicionar à lista
          </a>
        </div>
        <button type="button" onClick={copy} disabled={!code} className="btn-ghost w-full text-xs">
          Não consegue arrastar? Copiar o código
        </button>
        {hint && <p className="text-xs text-gold">{hint}</p>}
        <p className="text-xs text-muted">
          No celular, favoritos desse tipo são pouco práticos. Lá, cole o link do produto no formulário acima.
        </p>
      </div>
    </details>
  );
}
