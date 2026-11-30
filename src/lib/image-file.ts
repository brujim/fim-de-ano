/** Tamanho máximo (em caracteres) do data URL salvo no banco. */
export const MAX_IMAGE_DATA_URL = 400_000;

const MAX_SIDE = 800;

/**
 * Reduz uma imagem do usuário (arquivo ou clipboard) para um JPEG pequeno
 * em data URL, pronto para salvar direto na coluna `image_url`.
 */
export async function imageFileToDataUrl(file: Blob): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("O arquivo não é uma imagem.");

  const src = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Não consegui abrir essa imagem."));
      el.src = src;
    });

    let side = MAX_SIDE;
    for (let attempt = 0; attempt < 4; attempt++) {
      const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Seu navegador não conseguiu processar a imagem.");
      // Fundo branco: PNGs transparentes não ficam pretos no JPEG
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
      if (dataUrl.length <= MAX_IMAGE_DATA_URL) return dataUrl;
      side = Math.round(side * 0.7);
    }
    throw new Error("A imagem é grande demais.");
  } finally {
    URL.revokeObjectURL(src);
  }
}

/** Primeira imagem presente num evento de colar/arrastar, se houver. */
export function imageFromDataTransfer(dt: DataTransfer | null): File | null {
  if (!dt) return null;
  for (const item of Array.from(dt.items)) {
    if (item.kind === "file" && item.type.startsWith("image/")) return item.getAsFile();
  }
  return null;
}
