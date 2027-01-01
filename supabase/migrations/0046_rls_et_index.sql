-- Optimisation de la base, sans changer aucun droit (conseils de performance de Supabase, 26 novembre 2026).
--
-- 1. Règles d'accès : auth.uid(), is_admin(), is_active(), is_secretary(), is_treasurer(), is_any_staff()
--    et current_club_id() ne dépendent pas de la ligne lue. Écrites seules, Postgres les recalcule pour
--    chaque ligne ; entre parenthèses avec SELECT, une seule fois par requête (« initplan »). Les conditions
--    sont recopiées telles quelles depuis la production, seul cet emballage change : mêmes droits.
-- 2. Index sur les clés étrangères qui n'en avaient pas : lectures par équipe, par match, par joueur, et
--    suppressions (compte, match, équipe) qui parcouraient sinon la table entière.

-- ---------------------------------------------------------------------------
-- 1. Règles d'accès
-- ---------------------------------------------------------------------------

alter policy audit_log_select on audit_log
  using ((SELECT is_admin()));
alter policy calendar_feeds_delete on calendar_feeds
  using ((user_id = (SELECT auth.uid())));
alter policy calendar_feeds_insert on calendar_feeds
  with check (((user_id = (SELECT auth.uid())) AND (SELECT is_active())));
alter policy calendar_feeds_select on calendar_feeds
  using (((user_id = (SELECT auth.uid())) AND (SELECT is_active())));
alter policy carpool_offers_delete on carpool_offers
  using (((driver_id = (SELECT auth.uid())) OR is_staff(match_team(match_id))));
alter policy carpool_offers_insert on carpool_offers
  with check (((driver_id = (SELECT auth.uid())) AND is_team_member(match_team(match_id)) AND carpool_open(match_id)));
alter policy carpool_offers_update on carpool_offers
  using (((driver_id = (SELECT auth.uid())) AND carpool_open(match_id)))
  with check (((driver_id = (SELECT auth.uid())) AND carpool_open(match_id)));
alter policy carpool_passengers_delete on carpool_passengers
  using (((player_id IN ( SELECT my_player_ids() AS my_player_ids)) OR (EXISTS ( SELECT 1
   FROM carpool_offers o
  WHERE ((o.id = carpool_passengers.offer_id) AND (o.driver_id = (SELECT auth.uid()))))) OR is_staff(match_team(match_id))));
alter policy carpool_requests_insert on carpool_requests
  with check (((created_by = (SELECT auth.uid())) AND carpool_open(match_id) AND player_in_team(player_id, match_team(match_id)) AND ((player_id IN ( SELECT my_player_ids() AS my_player_ids)) OR is_staff(match_team(match_id)))));
alter policy club_events_write on club_events
  using ((SELECT is_admin()))
  with check ((SELECT is_admin()));
alter policy club_members_select on club_members
  using (((club_id = ( SELECT current_club_id() AS current_club_id)) AND ((user_id = (SELECT auth.uid())) OR (SELECT is_admin()) OR (SELECT is_secretary()))));
alter policy registrations_admin on event_registrations
  using ((SELECT is_admin()))
  with check ((SELECT is_admin()));
alter policy fee_payments_treasurer on fee_payments
  using ((SELECT is_treasurer()))
  with check ((SELECT is_treasurer()));
alter policy field_closures_select on field_closures
  using ((SELECT is_admin()));
alter policy reactions_delete_own on goal_reactions
  using ((user_id = (SELECT auth.uid())));
alter policy reactions_insert on goal_reactions
  with check (((user_id = (SELECT auth.uid())) AND (SELECT is_active()) AND goal_reactable(event_id)));
alter policy reactions_select_own on goal_reactions
  using ((user_id = (SELECT auth.uid())));
alter policy guardians_select on guardians
  using (((SELECT is_admin()) OR (user_id = (SELECT auth.uid())) OR (EXISTS ( SELECT 1
   FROM team_players tp
  WHERE ((tp.player_id = guardians.player_id) AND is_staff(tp.team_id))))));
alter policy guardians_write on guardians
  using ((SELECT is_admin()))
  with check ((SELECT is_admin()));
alter policy helloasso_payments_treasurer on helloasso_payments
  using ((SELECT is_treasurer()));
alter policy ledger_entries_treasurer on ledger_entries
  using ((SELECT is_treasurer()))
  with check ((SELECT is_treasurer()));
alter policy licence_claims_delete on licence_claims
  using ((is_staff_of_player(player_id) OR (SELECT is_treasurer()) OR (SELECT is_secretary())));
alter policy licence_claims_select on licence_claims
  using (((player_id IN ( SELECT my_player_ids() AS my_player_ids)) OR is_staff_of_player(player_id) OR (SELECT is_treasurer()) OR (SELECT is_secretary())));
alter policy link_requests_delete on link_requests
  using (((user_id = (SELECT auth.uid())) OR (SELECT is_secretary())));
alter policy link_requests_select on link_requests
  using (((user_id = (SELECT auth.uid())) OR (SELECT is_secretary())));
alter policy officials_select on match_officials
  using ((SELECT is_active()));
alter policy match_sponsors_write on match_sponsors
  using ((SELECT is_admin()))
  with check ((SELECT is_admin()));
alter policy reads_insert on message_reads
  with check (((user_id = (SELECT auth.uid())) AND (EXISTS ( SELECT 1
   FROM messages m
  WHERE (m.id = message_reads.message_id)))));
alter policy reads_select on message_reads
  using (((user_id = (SELECT auth.uid())) OR can_manage_message(message_id)));
alter policy messages_delete on messages
  using (((author_id = (SELECT auth.uid())) OR (SELECT is_admin())));
alter policy messages_insert on messages
  with check (((author_id = (SELECT auth.uid())) AND (((team_id IS NULL) AND (SELECT is_admin())) OR ((team_id IS NOT NULL) AND is_staff(team_id)))));
alter policy messages_select on messages
  using ((((team_id IS NULL) AND (SELECT is_active())) OR ((team_id IS NOT NULL) AND (is_staff(team_id) OR ((audience = ANY (ARRAY['all'::msg_audience, 'parents'::msg_audience])) AND is_parent_in_team(team_id)) OR ((audience = ANY (ARRAY['all'::msg_audience, 'players'::msg_audience])) AND is_player_in_team(team_id))))));
alter policy motm_insert on motm_votes
  with check (((voter_id = (SELECT auth.uid())) AND (SELECT is_active()) AND motm_open(match_id) AND (player_id IN ( SELECT c.player_id
   FROM motm_candidates(motm_votes.match_id) c(player_id, player_name)))));
alter policy motm_select_own on motm_votes
  using ((voter_id = (SELECT auth.uid())));
alter policy motm_update on motm_votes
  using (((voter_id = (SELECT auth.uid())) AND motm_open(match_id)))
  with check (((voter_id = (SELECT auth.uid())) AND motm_open(match_id) AND (player_id IN ( SELECT c.player_id
   FROM motm_candidates(motm_votes.match_id) c(player_id, player_name)))));
alter policy news_write on news
  using ((SELECT is_admin()))
  with check ((SELECT is_admin()));
alter policy partner_private_admin on partner_private
  using ((SELECT is_admin()))
  with check ((SELECT is_admin()));
alter policy partner_private_treasurer on partner_private
  using ((SELECT is_treasurer()));
alter policy partners_write on partners
  using ((SELECT is_admin()))
  with check ((SELECT is_admin()));
alter policy plateau_games_insert on plateau_games
  with check ((is_staff(match_team(match_id)) AND is_hosted_plateau(match_id) AND (created_by = (SELECT auth.uid()))));
alter policy absences_insert on player_absences
  with check (((created_by = (SELECT auth.uid())) AND ((player_id IN ( SELECT my_player_ids() AS my_player_ids)) OR is_staff_of_player(player_id))));
alter policy licences_insert on player_licences
  with check ((is_staff_of_player(player_id) OR (SELECT is_treasurer()) OR (SELECT is_secretary())));
alter policy licences_select on player_licences
  using ((is_staff_of_player(player_id) OR (SELECT is_treasurer()) OR (SELECT is_secretary())));
alter policy licences_update on player_licences
  using ((is_staff_of_player(player_id) OR (SELECT is_treasurer()) OR (SELECT is_secretary())))
  with check ((is_staff_of_player(player_id) OR (SELECT is_treasurer()) OR (SELECT is_secretary())));
alter policy player_notes_delete on player_notes
  using (((author_id = (SELECT auth.uid())) OR (SELECT is_admin())));
alter policy player_notes_insert on player_notes
  with check ((is_staff_of_player(player_id) AND (author_id = (SELECT auth.uid()))));
alter policy players_delete on players
  using ((SELECT is_admin()));
alter policy players_insert on players
  with check ((SELECT is_any_staff()));
alter policy players_select on players
  using (((SELECT is_admin()) OR (user_id = (SELECT auth.uid())) OR (id IN ( SELECT my_player_ids() AS my_player_ids)) OR (EXISTS ( SELECT 1
   FROM team_players tp
  WHERE ((tp.player_id = players.id) AND is_staff(tp.team_id))))));
alter policy players_update on players
  using (((SELECT is_admin()) OR (id IN ( SELECT my_player_ids() AS my_player_ids)) OR (EXISTS ( SELECT 1
   FROM team_players tp
  WHERE ((tp.player_id = players.id) AND is_staff(tp.team_id))))));
alter policy answers_select on poll_answers
  using (((user_id = (SELECT auth.uid())) OR can_manage_poll(poll_id)));
alter policy votes_select on poll_votes
  using (((user_id = (SELECT auth.uid())) OR can_manage_poll(poll_id)));
alter policy polls_insert on polls
  with check (((created_by = (SELECT auth.uid())) AND poll_manager(team_id)));
alter policy prediction_league_members_delete on prediction_league_members
  using (((user_id = (SELECT auth.uid())) AND (NOT (EXISTS ( SELECT 1
   FROM prediction_leagues l
  WHERE ((l.id = prediction_league_members.league_id) AND (l.owner_id = (SELECT auth.uid()))))))));
alter policy prediction_league_members_select on prediction_league_members
  using ((user_id = (SELECT auth.uid())));
alter policy prediction_leagues_delete on prediction_leagues
  using ((owner_id = (SELECT auth.uid())));
alter policy prediction_leagues_update on prediction_leagues
  using (((owner_id = (SELECT auth.uid())) AND (SELECT is_active())))
  with check ((owner_id = (SELECT auth.uid())));
alter policy predictions_delete on predictions
  using (((user_id = (SELECT auth.uid())) AND prediction_open(match_id)));
alter policy predictions_insert on predictions
  with check (((user_id = (SELECT auth.uid())) AND (SELECT is_active()) AND prediction_allowed(match_id)));
alter policy predictions_select_own on predictions
  using ((user_id = (SELECT auth.uid())));
alter policy predictions_update on predictions
  using (((user_id = (SELECT auth.uid())) AND (SELECT is_active()) AND prediction_allowed(match_id)))
  with check (((user_id = (SELECT auth.uid())) AND (SELECT is_active()) AND prediction_allowed(match_id)));
alter policy profiles_select on profiles
  using (((id = (SELECT auth.uid())) OR (((SELECT is_admin()) OR (SELECT is_secretary())) AND is_current_member(id))));
alter policy profiles_update on profiles
  using (((id = (SELECT auth.uid())) OR ((SELECT is_admin()) AND is_current_member(id))));
alter policy push_own on push_subscriptions
  using ((user_id = (SELECT auth.uid())))
  with check ((user_id = (SELECT auth.uid())));
alter policy staff_thread_reads_select on staff_thread_reads
  using ((user_id = (SELECT auth.uid())));
alter policy follows_own on team_follows
  using ((user_id = (SELECT auth.uid())))
  with check (((user_id = (SELECT auth.uid())) AND (SELECT is_active())));
alter policy team_invites_select on team_invites
  using ((is_staff(team_id) OR (SELECT is_secretary())));
alter policy staff_select on team_staff
  using ((SELECT is_active()));
alter policy staff_write on team_staff
  using ((SELECT is_admin()))
  with check ((SELECT is_admin()));
alter policy teams_write on teams
  using ((SELECT is_admin()))
  with check ((SELECT is_admin()));
alter policy vsignups_delete on volunteer_signups
  using (((user_id = (SELECT auth.uid())) OR (SELECT is_admin())));
alter policy vsignups_select on volunteer_signups
  using ((SELECT is_active()));
alter policy vslots_select on volunteer_slots
  using ((SELECT is_active()));
alter policy vslots_write on volunteer_slots
  using ((SELECT is_admin()))
  with check ((SELECT is_admin()));

-- ---------------------------------------------------------------------------
-- 2. Index des clés étrangères
-- ---------------------------------------------------------------------------

create index if not exists audit_log_actor_id_idx on audit_log (actor_id);
create index if not exists calendar_feeds_user_id_idx on calendar_feeds (user_id);
create index if not exists carpool_offers_club_id_match_id_idx on carpool_offers (club_id, match_id);
create index if not exists carpool_offers_driver_id_idx on carpool_offers (driver_id);
create index if not exists carpool_passengers_added_by_idx on carpool_passengers (added_by);
create index if not exists carpool_passengers_club_id_match_id_idx on carpool_passengers (club_id, match_id);
create index if not exists carpool_passengers_club_id_offer_id_idx on carpool_passengers (club_id, offer_id);
create index if not exists carpool_passengers_club_id_player_id_idx on carpool_passengers (club_id, player_id);
create index if not exists carpool_requests_club_id_match_id_idx on carpool_requests (club_id, match_id);
create index if not exists carpool_requests_club_id_player_id_idx on carpool_requests (club_id, player_id);
create index if not exists carpool_requests_created_by_idx on carpool_requests (created_by);
create index if not exists convocation_players_club_id_convocation_id_idx on convocation_players (club_id, convocation_id);
create index if not exists convocation_players_club_id_player_id_idx on convocation_players (club_id, player_id);
create index if not exists convocation_players_responded_by_idx on convocation_players (responded_by);
create index if not exists convocations_club_id_match_id_idx on convocations (club_id, match_id);
create index if not exists convocations_created_by_idx on convocations (created_by);
create index if not exists event_registrations_club_id_event_id_idx on event_registrations (club_id, event_id);
create index if not exists event_registrations_user_id_idx on event_registrations (user_id);
create index if not exists fee_payments_club_id_player_id_idx on fee_payments (club_id, player_id);
create index if not exists fee_payments_created_by_idx on fee_payments (created_by);
create index if not exists field_closures_created_by_idx on field_closures (created_by);
create index if not exists goal_reactions_club_id_event_id_idx on goal_reactions (club_id, event_id);
create index if not exists guardians_club_id_player_id_idx on guardians (club_id, player_id);
create index if not exists guardians_user_id_idx on guardians (user_id);
create index if not exists image_consent_log_club_id_player_id_idx on image_consent_log (club_id, player_id);
create index if not exists image_consent_log_decided_by_idx on image_consent_log (decided_by);
create index if not exists ledger_entries_created_by_idx on ledger_entries (created_by);
create index if not exists licence_claims_claimed_by_idx on licence_claims (claimed_by);
create index if not exists licence_claims_club_id_player_id_idx on licence_claims (club_id, player_id);
create index if not exists link_requests_club_id_team_id_idx on link_requests (club_id, team_id);
create index if not exists match_duties_club_id_match_id_idx on match_duties (club_id, match_id);
create index if not exists match_duties_club_id_player_id_idx on match_duties (club_id, player_id);
create index if not exists match_events_club_id_assist_player_id_idx on match_events (club_id, assist_player_id);
create index if not exists match_events_club_id_match_id_idx on match_events (club_id, match_id);
create index if not exists match_events_club_id_player_id_idx on match_events (club_id, player_id);
create index if not exists match_events_created_by_idx on match_events (created_by);
create index if not exists match_lineups_club_id_match_id_idx on match_lineups (club_id, match_id);
create index if not exists match_lineups_club_id_player_id_idx on match_lineups (club_id, player_id);
create index if not exists match_officials_assigned_by_idx on match_officials (assigned_by);
create index if not exists match_officials_club_id_match_id_idx on match_officials (club_id, match_id);
create index if not exists match_sponsors_club_id_match_id_idx on match_sponsors (club_id, match_id);
create index if not exists match_sponsors_club_id_partner_id_idx on match_sponsors (club_id, partner_id);
create index if not exists match_substitutions_club_id_match_id_idx on match_substitutions (club_id, match_id);
create index if not exists match_substitutions_club_id_player_in_idx on match_substitutions (club_id, player_in);
create index if not exists match_substitutions_club_id_player_out_idx on match_substitutions (club_id, player_out);
create index if not exists match_substitutions_created_by_idx on match_substitutions (created_by);
create index if not exists matches_club_id_team_id_idx on matches (club_id, team_id);
create index if not exists message_reads_club_id_message_id_idx on message_reads (club_id, message_id);
create index if not exists message_reads_user_id_idx on message_reads (user_id);
create index if not exists messages_author_id_idx on messages (author_id);
create index if not exists messages_club_id_team_id_idx on messages (club_id, team_id);
create index if not exists motm_votes_club_id_match_id_idx on motm_votes (club_id, match_id);
create index if not exists motm_votes_club_id_player_id_idx on motm_votes (club_id, player_id);
create index if not exists motm_votes_voter_id_idx on motm_votes (voter_id);
create index if not exists news_author_id_idx on news (author_id);
create index if not exists partner_private_club_id_partner_id_idx on partner_private (club_id, partner_id);
create index if not exists plateau_games_club_id_match_id_idx on plateau_games (club_id, match_id);
create index if not exists plateau_games_created_by_idx on plateau_games (created_by);
create index if not exists player_absences_club_id_player_id_idx on player_absences (club_id, player_id);
create index if not exists player_absences_created_by_idx on player_absences (created_by);
create index if not exists player_licences_club_id_player_id_idx on player_licences (club_id, player_id);
create index if not exists player_licences_updated_by_idx on player_licences (updated_by);
create index if not exists player_notes_author_id_idx on player_notes (author_id);
create index if not exists player_notes_club_id_idx on player_notes (club_id);
create index if not exists player_notes_club_id_player_id_idx on player_notes (club_id, player_id);
create index if not exists players_image_consent_by_idx on players (image_consent_by);
create index if not exists players_user_id_idx on players (user_id);
create index if not exists poll_answers_club_id_poll_id_idx on poll_answers (club_id, poll_id);
create index if not exists poll_answers_user_id_idx on poll_answers (user_id);
create index if not exists poll_options_club_id_poll_id_idx on poll_options (club_id, poll_id);
create index if not exists poll_votes_club_id_option_id_idx on poll_votes (club_id, option_id);
create index if not exists poll_votes_club_id_poll_id_idx on poll_votes (club_id, poll_id);
create index if not exists poll_votes_user_id_idx on poll_votes (user_id);
create index if not exists polls_club_id_team_id_idx on polls (club_id, team_id);
create index if not exists polls_created_by_idx on polls (created_by);
create index if not exists prediction_league_members_club_id_idx on prediction_league_members (club_id);
create index if not exists prediction_league_members_club_id_league_id_idx on prediction_league_members (club_id, league_id);
create index if not exists predictions_club_id_idx on predictions (club_id);
create index if not exists predictions_club_id_match_id_idx on predictions (club_id, match_id);
create index if not exists push_subscriptions_user_id_idx on push_subscriptions (user_id);
create index if not exists staff_thread_messages_author_id_idx on staff_thread_messages (author_id);
create index if not exists staff_thread_messages_club_id_thread_id_idx on staff_thread_messages (club_id, thread_id);
create index if not exists staff_thread_reads_club_id_thread_id_idx on staff_thread_reads (club_id, thread_id);
create index if not exists staff_thread_reads_user_id_idx on staff_thread_reads (user_id);
create index if not exists staff_threads_club_id_player_id_idx on staff_threads (club_id, player_id);
create index if not exists staff_threads_club_id_team_id_idx on staff_threads (club_id, team_id);
create index if not exists staff_threads_created_by_idx on staff_threads (created_by);
create index if not exists standings_club_id_team_id_idx on standings (club_id, team_id);
create index if not exists team_follows_club_id_team_id_idx on team_follows (club_id, team_id);
create index if not exists team_invites_club_id_idx on team_invites (club_id);
create index if not exists team_invites_club_id_team_id_idx on team_invites (club_id, team_id);
create index if not exists team_players_club_id_player_id_idx on team_players (club_id, player_id);
create index if not exists team_players_club_id_team_id_idx on team_players (club_id, team_id);
create index if not exists team_staff_club_id_team_id_idx on team_staff (club_id, team_id);
create index if not exists team_staff_user_id_idx on team_staff (user_id);
create index if not exists training_attendance_checked_by_idx on training_attendance (checked_by);
create index if not exists training_attendance_club_id_player_id_idx on training_attendance (club_id, player_id);
create index if not exists training_attendance_club_id_training_id_idx on training_attendance (club_id, training_id);
create index if not exists training_players_club_id_player_id_idx on training_players (club_id, player_id);
create index if not exists training_players_club_id_training_id_idx on training_players (club_id, training_id);
create index if not exists training_players_responded_by_idx on training_players (responded_by);
create index if not exists training_slots_club_id_team_id_idx on training_slots (club_id, team_id);
create index if not exists trainings_club_id_slot_id_idx on trainings (club_id, slot_id);
create index if not exists trainings_club_id_team_id_idx on trainings (club_id, team_id);
create index if not exists volunteer_signups_club_id_slot_id_idx on volunteer_signups (club_id, slot_id);
create index if not exists volunteer_signups_user_id_idx on volunteer_signups (user_id);
create index if not exists volunteer_slots_club_id_event_id_idx on volunteer_slots (club_id, event_id);
create index if not exists volunteer_slots_club_id_match_id_idx on volunteer_slots (club_id, match_id);
