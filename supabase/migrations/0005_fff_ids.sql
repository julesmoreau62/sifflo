-- Identifiants FFF : permettent de réimporter calendrier et résultats sans doublon.
alter table teams add column fff_code text unique;      -- ex. 2026_12345_SEM_1
alter table matches add column fff_id text unique;      -- n° de match FFF
alter table teams add column competition text;          -- championnat principal (ex. SENIORS D1)
