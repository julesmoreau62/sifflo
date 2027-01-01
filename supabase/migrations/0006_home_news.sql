-- Une photo et un choix éditorial pour l'accueil. Les politiques de news restent applicables.
alter table public.news add column image_url text;
alter table public.news add column featured_at timestamptz;
create index news_home_order on public.news (featured_at desc nulls last, published_at desc);
