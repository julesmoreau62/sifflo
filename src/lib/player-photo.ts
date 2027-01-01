/** Adresse publique d'une photo de carte (bucket « players »). */
export const playerPhotoUrl = (path: string | null | undefined) =>
  path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/players/${path}` : null;
