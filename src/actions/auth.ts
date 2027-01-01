"use server";

import { redirect } from "next/navigation";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { requireActive } from "@/lib/auth";
import { str } from "@/lib/form";
import { siteUrl } from "@/lib/site-url";

export type FormState = { error?: string; ok?: string } | undefined;

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: str(form, "email"),
    password: String(form.get("password") ?? ""),
  });
  if (error) return { error: "E-mail ou mot de passe incorrect." };
  redirect(safeNext(form.get("suite")));
}

/**
 * Page où revenir après la connexion (lien d'invitation…) : un chemin interne seulement,
 * jamais une autre adresse (« //site » ou « /\site » mèneraient ailleurs).
 */
function safeNext(value: FormDataEntryValue | string | null | undefined) {
  const next = typeof value === "string" ? value : "";
  return /^\/(?![/\\])[^\s]*$/.test(next) ? next : "/";
}

const BUSY = "Beaucoup d'inscriptions en même temps : réessaie dans quelques minutes.";

/** Refus de Supabase Auth (en anglais) traduits pour la page d'inscription. */
function signUpError(error: { code?: string; status?: number; message: string }) {
  switch (error.code) {
    case "user_already_exists":
    case "email_exists":
      return "Un compte existe déjà avec cette adresse : connecte-toi (ou « Mot de passe oublié »).";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return BUSY;
    case "weak_password":
      return "Mot de passe trop simple : au moins 8 caractères, en mélangeant lettres et chiffres.";
    case "email_address_invalid":
    case "validation_failed":
      return "Adresse e-mail invalide : vérifie-la.";
    case "signup_disabled":
      return "Les inscriptions sont fermées pour le moment. Contacte un dirigeant du club.";
  }
  if (error.status === 429) return BUSY;
  console.error("inscription", error.code, error.message);
  return "Inscription impossible pour le moment. Réessaie dans un instant.";
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { error: "Le mot de passe doit faire au moins 8 caractères." };
  if (!form.get("consent")) return { error: "Merci d'accepter l'utilisation de tes données par le club." };

  const role = str(form, "role");
  const children = str(form, "children");
  // Lien d'invitation d'une équipe : la base crée la demande de rattachement avec le compte (handle_new_user)
  const inviteCode = str(form, "invite_code");
  const childName = str(form, "child_name");
  const note = [role, children || (childName && `${childName} (lien d'invitation)`)].filter(Boolean).join(" · ");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: str(form, "email"),
    password,
    options: {
      emailRedirectTo: `${siteUrl()}/auth/confirm`,
      data: {
        first_name: str(form, "first_name"),
        last_name: str(form, "last_name"),
        phone: str(form, "phone") || null,
        request_note: note || null,
        ...(inviteCode && childName
          ? { invite_code: inviteCode, child_name: childName, link_kind: role === "Parent" ? "parent" : "self" }
          : {}),
        club_id: (await getClub()).id, // au pire, une demande en attente dans un club existant
      },
    },
  });
  if (error) return { error: signUpError(error) };
  // Adresse déjà inscrite : Supabase répond comme pour un nouveau compte (sans e-mail), d'où le rappel
  if (!data.session) {
    return {
      ok: "Compte créé. Ouvre l'e-mail reçu pour confirmer ton adresse (pense aux indésirables). Rien reçu ? Si tu avais déjà un compte, connecte-toi ou utilise « Mot de passe oublié ».",
    };
  }
  redirect("/");
}

/** Un compte existant demande à rejoindre le club de cette adresse. */
export async function joinClub() {
  const supabase = await createClient();
  const { error } = await supabase.rpc("join_club");
  if (error) throw new Error(error.message);
  redirect("/en-attente");
}

/** Envoie le lien de réinitialisation. Même réponse que l'adresse existe ou non. */
export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const email = str(form, "email");
  if (!email) return { error: "Indique ton adresse e-mail." };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl()}/auth/confirm?next=/nouveau-mot-de-passe`,
  });
  if (error?.status === 429) return { error: "Trop de demandes. Réessaie dans quelques minutes." };
  return {
    ok: "Si un compte existe avec cette adresse, un e-mail vient de partir. Ouvre le lien qu'il contient pour choisir un nouveau mot de passe (pense aux indésirables).",
  };
}

/** Enregistre le nouveau mot de passe (session ouverte par le lien reçu par e-mail). */
export async function updatePassword(_: FormState, form: FormData): Promise<FormState> {
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { error: "Le mot de passe doit faire au moins 8 caractères." };
  if (password !== String(form.get("confirm") ?? "")) return { error: "Les deux mots de passe ne correspondent pas." };

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "Le lien a expiré. Refais une demande de réinitialisation." };

  const { error } = await supabase.auth.updateUser({ password });
  if (error?.code === "same_password") return { error: "Choisis un mot de passe différent de l'ancien." };
  if (error) return { error: "Impossible d'enregistrer le mot de passe. Réessaie." };
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/connexion");
}

/** RGPD : chacun peut supprimer son compte et ses données. */
export async function deleteMyAccount() {
  const v = await requireActive();
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(v.profile.id);
  if (error) throw new Error(error.message);
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/connexion");
}
