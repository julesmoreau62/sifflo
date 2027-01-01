"use client";

import { useState } from "react";

/**
 * Réduit une image dans le navigateur avant l'envoi : plus grand côté ramené à `maxSide`, WebP
 * (JPEG, ou PNG pour garder la transparence, si le navigateur ne sait pas faire de WebP).
 * Une photo de téléphone de 3 Mo passe à 150-300 Ko : moins de stockage, moins de trafic à chaque visite.
 * Renvoie le fichier d'origine si la réduction ne le rend pas plus léger.
 */
async function shrink(file: File, maxSide: number, keepAlpha: boolean, png: boolean): Promise<File> {
  // Une image vectorielle reste nette à toutes les tailles : on l'envoie telle quelle
  if (file.type === "image/svg+xml") return file;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const toBlob = (type: string, q?: number) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, q));
    // `png` : image relue par les visuels à partager (Satori ne lit pas le WebP)
    let blob = png ? await toBlob("image/png") : await toBlob("image/webp", 0.82);
    if (!png && (!blob || blob.type !== "image/webp")) blob = keepAlpha ? await toBlob("image/png") : await toBlob("image/jpeg", 0.82);
    if (!blob || blob.size >= file.size) return file;
    const ext = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
    return new File([blob], `image.${ext}`, { type: blob.type });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Champ « fichier image » qui réduit la photo choisie avant l'envoi du formulaire. */
export function ImageInput({ maxSide, keepAlpha = false, png = false, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { maxSide: number; keepAlpha?: boolean; png?: boolean }) {
  const [busy, setBusy] = useState(false);
  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setBusy(true);
    // Envoi bloqué tant que la réduction n'est pas finie : sinon la photo d'origine partirait
    input.setCustomValidity("Réduction de l'image en cours, patiente une seconde.");
    try {
      const small = await shrink(file, maxSide, keepAlpha, png);
      if (small !== file) {
        const list = new DataTransfer();
        list.items.add(small);
        input.files = list.files;
      }
    } catch {
      // Image illisible par le navigateur : on envoie l'originale, le serveur la vérifie
    } finally {
      input.setCustomValidity("");
      setBusy(false);
    }
  }
  return (
    <>
      <input {...props} type="file" onChange={onChange} />
      {busy && <span className="block text-xs text-muted" role="status">Réduction de l&apos;image…</span>}
    </>
  );
}
