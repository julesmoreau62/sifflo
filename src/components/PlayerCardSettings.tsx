"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import Link from "next/link";
import { uploadPlayerPhoto, removePlayerPhoto, setCardPublic, updatePlayerProfile } from "@/actions/player-card";
import { FormError, Notice } from "@/components/ui-base";
import { SubmitButton } from "@/components/SubmitButton";

const W = 480;
const H = 600; // format portrait 4:5 de la carte

/** Recadre au centre en 4:5 et réduit à 480 × 600 : ~30 à 60 Ko en WebP (JPEG si le navigateur ne sait pas). */
async function compress(file: File): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const sw = W / scale;
    const sh = H / scale;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, W, H);
    const toBlob = (type: string, q: number) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, q));
    for (const q of [0.8, 0.65, 0.5]) {
      let blob = await toBlob("image/webp", q);
      if (!blob || blob.type !== "image/webp") blob = await toBlob("image/jpeg", q);
      if (blob && blob.size <= 250 * 1024) {
        return new File([blob], blob.type === "image/webp" ? "photo.webp" : "photo.jpg", { type: blob.type });
      }
    }
    throw new Error("Photo trop lourde.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export type PlayerProfile = { strong_foot: string | null; joined_year: number | null; bio: string | null };

function ProfileForm({ playerId, teamId, profile }: { playerId: string; teamId?: string; profile: PlayerProfile }) {
  const [state, action, pending] = useActionState(updatePlayerProfile, undefined);
  return (
    <form action={action} className="space-y-2 border-t border-line pt-3">
      <input type="hidden" name="player_id" value={playerId} />
      <input type="hidden" name="team_id" value={teamId ?? ""} />
      <span className="text-sm font-semibold">Profil sur la carte</span>
      <div className="grid grid-cols-2 gap-2">
        <select className="input" name="strong_foot" defaultValue={profile.strong_foot ?? ""} aria-label="Pied fort">
          <option value="">Pied fort…</option>
          <option value="droit">Droitier</option>
          <option value="gauche">Gaucher</option>
          <option value="deux">Les deux pieds</option>
        </select>
        <input
          className="input"
          name="joined_year"
          type="number"
          inputMode="numeric"
          min={1900}
          max={new Date().getFullYear()}
          defaultValue={profile.joined_year ?? ""}
          placeholder="Au club depuis (année)"
          aria-label="Au club depuis (année)"
        />
      </div>
      <textarea
        className="input min-h-20"
        name="bio"
        maxLength={280}
        defaultValue={profile.bio ?? ""}
        placeholder="Quelques mots : poste préféré, joueur modèle, meilleur souvenir au club…"
        aria-label="Présentation"
      />
      <SubmitButton className="btn-ghost w-full text-xs" disabled={pending}>
        {pending ? "Enregistrement…" : "Enregistrer le profil"}
      </SubmitButton>
      <FormError error={state?.error} />
      {state?.ok && <Notice>{state.ok}</Notice>}
    </form>
  );
}

export function PlayerCardSettings({
  playerId,
  teamId,
  photoUrl,
  cardPublic,
  consent,
  profile,
}: {
  playerId: string;
  teamId?: string;
  photoUrl: string | null;
  cardPublic: boolean;
  consent: boolean;
  profile: PlayerProfile;
}) {
  const [state, action, pending] = useActionState(uploadPlayerPhoto, undefined);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string>();
  const form = useRef<HTMLFormElement>(null);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setLocalError(undefined);
    setBusy(true);
    try {
      const small = await compress(file);
      const fd = new FormData(form.current!);
      fd.set("photo", small);
      startTransition(() => action(fd));
    } catch {
      setLocalError("Impossible de lire cette image. Essaie une photo JPEG.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-line p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">Carte publique du joueur</span>
        <Link href={`/joueurs/${playerId}`} className="text-xs text-muted underline">
          Voir la carte
        </Link>
      </div>
      <form action={setCardPublic} className="flex items-center justify-between gap-2 text-sm">
        <input type="hidden" name="player_id" value={playerId} />
        <input type="hidden" name="team_id" value={teamId ?? ""} />
        <input type="hidden" name="card_public" value={cardPublic ? "0" : "1"} />
        <span className="text-muted">{cardPublic ? "Visible de tous (stats de la saison)" : "Masquée"}</span>
        <SubmitButton className="btn-ghost text-xs">{cardPublic ? "Masquer" : "Rendre visible"}</SubmitButton>
      </form>
      {consent ? (
        <div className="flex items-center gap-3">
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- vignette déjà réduite
            <img src={photoUrl} alt="" className="h-20 w-16 rounded-2xl object-cover" />
          ) : (
            <span className="flex h-20 w-16 items-center justify-center rounded-2xl bg-line text-xs text-muted">Sans photo</span>
          )}
          <div className="flex flex-1 flex-col gap-1.5">
            <form ref={form}>
              <input type="hidden" name="player_id" value={playerId} />
              <input type="hidden" name="team_id" value={teamId ?? ""} />
              <label className={`btn-ghost w-full cursor-pointer text-xs ${busy || pending ? "pointer-events-none opacity-60" : ""}`}>
                {busy ? "Réduction…" : pending ? "Envoi…" : photoUrl ? "Changer la photo" : "Ajouter une photo"}
                <input type="file" accept="image/*" className="sr-only" onChange={onPick} />
              </label>
            </form>
            {photoUrl && (
              <form action={removePlayerPhoto}>
                <input type="hidden" name="player_id" value={playerId} />
                <input type="hidden" name="team_id" value={teamId ?? ""} />
                <SubmitButton className="text-xs text-red-600">Retirer la photo</SubmitButton>
              </form>
            )}
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted">Photo possible une fois le droit à l&apos;image accordé.</p>
      )}
      <FormError error={localError ?? state?.error} />
      {state?.ok && <Notice>{state.ok}</Notice>}
      <ProfileForm playerId={playerId} teamId={teamId} profile={profile} />
    </div>
  );
}
