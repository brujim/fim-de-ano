"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { imageFileToDataUrl, imageFromDataTransfer } from "@/lib/image-file";

/**
 * Foto do presente: link direto, arquivo do computador, arrastar ou colar (Ctrl+V
 * em qualquer lugar do formulário). Arquivos viram um JPEG reduzido em data URL.
 */
export function ImagePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  const [dragging, setDragging] = useState(false);

  const isUpload = value.startsWith("data:");

  async function applyFile(file: Blob) {
    setError(null);
    setBusy(true);
    try {
      setBroken(false);
      onChange(await imageFileToDataUrl(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não consegui usar essa imagem.");
    } finally {
      setBusy(false);
    }
  }

  // Ctrl+V com imagem no clipboard em qualquer campo do formulário
  const onPasteImage = useEffectEvent((file: File) => void applyFile(file));
  useEffect(() => {
    const form = rootRef.current?.closest("form");
    if (!form) return;
    const onPaste = (e: ClipboardEvent) => {
      const file = imageFromDataTransfer(e.clipboardData);
      if (!file) return;
      e.preventDefault();
      onPasteImage(file);
    };
    form.addEventListener("paste", onPaste);
    return () => form.removeEventListener("paste", onPaste);
  }, []);

  async function pasteFromClipboard() {
    setError(null);
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith("image/"));
        if (type) return void (await applyFile(await item.getType(type)));
        if (item.types.includes("text/plain")) {
          const text = (await (await item.getType("text/plain")).text()).trim();
          if (/^https?:\/\//.test(text)) {
            setBroken(false);
            return onChange(text);
          }
        }
      }
      setError("Não há imagem na área de transferência.");
    } catch {
      setError("Sem acesso à área de transferência. Use Ctrl+V no formulário.");
    }
  }

  function clear() {
    onChange("");
    setBroken(false);
    setError(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div ref={rootRef}>
      <span className="label">Imagem</span>

      {value && !broken ? (
        <div className="relative flex h-40 items-center justify-center rounded-xl bg-white p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt="Prévia da imagem do presente"
            className="max-h-full object-contain"
            referrerPolicy="no-referrer"
            onError={() => setBroken(true)}
          />
          <button
            type="button"
            onClick={clear}
            className="absolute right-2 top-2 rounded-full bg-black/70 px-2.5 py-1 text-xs font-semibold text-white hover:bg-black"
          >
            Remover
          </button>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = imageFromDataTransfer(e.dataTransfer);
            if (file) void applyFile(file);
            else setError("Solte um arquivo de imagem.");
          }}
          className={`flex flex-col items-center gap-2 rounded-xl border border-dashed px-3 py-5 text-center transition ${
            dragging ? "border-primary bg-primary/10" : "border-border"
          }`}
        >
          {busy ? (
            <p className="text-sm text-muted">Processando imagem…</p>
          ) : (
            <>
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => fileRef.current?.click()} className="btn-secondary px-4 py-1.5 text-sm">
                  Escolher arquivo
                </button>
                <button type="button" onClick={pasteFromClipboard} className="btn-secondary px-4 py-1.5 text-sm">
                  Colar
                </button>
              </div>
              <p className="text-xs text-muted">ou arraste uma imagem aqui / Ctrl+V no formulário</p>
            </>
          )}
        </div>
      )}

      <input type="hidden" name="imageUrl" value={value} />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void applyFile(file);
        }}
      />

      {!isUpload && (
        <input
          type="url"
          aria-label="Link da imagem"
          className="input mt-2"
          placeholder="ou cole o link da imagem (https://…)"
          value={value}
          onChange={(e) => {
            setBroken(false);
            setError(null);
            onChange(e.target.value.trim());
          }}
        />
      )}

      {broken && <p className="mt-1 text-xs text-gold">Não consegui carregar a imagem desse link.</p>}
      {error && <p className="mt-1 text-xs text-gold">{error}</p>}
    </div>
  );
}
