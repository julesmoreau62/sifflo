-- Durcissement suite à l'audit de sécurité Supabase.

alter function is_minor(date) set search_path = public;
alter function touch_updated_at() set search_path = public;

-- Déclencheur uniquement : personne ne doit l'appeler via l'API
revoke execute on function handle_new_user() from public, anon, authenticated;

-- Actions et lectures réservées aux comptes connectés (elles vérifient ensuite les droits elles-mêmes)
revoke execute on function admin_set_member(uuid, member_status, boolean) from public, anon;
revoke execute on function respond_convocation(uuid, uuid, conv_response) from public, anon;
revoke execute on function team_roster(uuid) from public, anon;
revoke execute on function display_names(uuid[]) from public, anon;
revoke execute on function team_staff_names(uuid) from public, anon;
revoke execute on function generate_trainings(int) from public, anon;
grant execute on function admin_set_member(uuid, member_status, boolean) to authenticated;
grant execute on function respond_convocation(uuid, uuid, conv_response) to authenticated;
grant execute on function team_roster(uuid) to authenticated;
grant execute on function display_names(uuid[]) to authenticated;
grant execute on function team_staff_names(uuid) to authenticated;
grant execute on function generate_trainings(int) to authenticated;

-- Les petites fonctions is_admin(), is_staff()… restent exécutables par anon :
-- les règles RLS les appellent aussi pour les visiteurs (elles renvoient alors « faux »).
