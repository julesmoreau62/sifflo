"use client";

import { useFormStatus } from "react-dom";

/**
 * Bouton d'envoi d'un formulaire branché sur une Server Action : grisé (avec une petite roue) pendant
 * l'enregistrement. Évite le double appui sur un réseau lent et montre que l'appui a été pris en compte.
 * `confirmMessage` : demande de confirmation avant l'envoi (suppression…).
 */
export function SubmitButton({ confirmMessage, disabled, onClick, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { confirmMessage?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      {...props}
      type={props.type ?? "submit"}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      onClick={(e) => {
        if (confirmMessage && !confirm(confirmMessage)) e.preventDefault();
        onClick?.(e);
      }}
    />
  );
}
