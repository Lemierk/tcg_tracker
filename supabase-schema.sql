-- À exécuter dans Supabase : Dashboard > SQL Editor > New query

create table if not exists tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tcg text not null,
  date date not null,
  created_at timestamptz not null default now()
);

create table if not exists duels (
  id uuid primary key default gen_random_uuid(),
  tcg text not null,
  date date not null,
  player1 text not null,
  deck1 text,
  player2 text not null,
  deck2 text,
  winner text not null check (winner in ('p1', 'p2', 'draw')),
  tournament_id uuid references tournaments(id) on delete set null,
  round int,
  created_at timestamptz not null default now()
);

create index if not exists duels_tournament_id_idx on duels(tournament_id);

-- Row Level Security : activée, mais avec des règles ouvertes,
-- car l'app n'a pas de système de comptes/authentification.
-- Toute personne qui a le lien Vercel + les clés publiques peut lire et écrire.
-- C'est suffisant pour un tracker partagé entre amis, mais garde le lien
-- semi-privé si tu veux éviter que n'importe qui sur le web y accède.

alter table tournaments enable row level security;
alter table duels enable row level security;

create policy "public read tournaments" on tournaments for select using (true);
create policy "public insert tournaments" on tournaments for insert with check (true);
create policy "public delete tournaments" on tournaments for delete using (true);

create policy "public read duels" on duels for select using (true);
create policy "public insert duels" on duels for insert with check (true);
create policy "public delete duels" on duels for delete using (true);
