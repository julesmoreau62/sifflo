-- Retrait de team_scorers : plus aucun écran ne l'appelle depuis les classements d'équipe
-- (team_leaders, migration 0027), qui donnent les buteurs avec les passeurs et les hommes du match.
-- Une fonction security definer sans appelant reste appelable par l'API : on la supprime.
--
-- À appliquer APRÈS la mise en ligne du code (`npm run deploy`) : un worker plus ancien
-- que les classements d'équipe l'appelle encore sur la page d'une équipe.

drop function if exists team_scorers(uuid);
