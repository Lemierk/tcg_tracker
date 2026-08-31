# Feuille de match — TCG Tracker

App de suivi de duels/tournois (Yu-Gi-Oh!, Riftbound, One Piece) avec statistiques.
Stockage : Supabase (Postgres). Déploiement : Vercel.

## 1. Créer le projet Supabase

1. Va sur https://supabase.com → New project.
2. Une fois le projet créé, ouvre **SQL Editor** → **New query**.
3. Colle le contenu de `supabase-schema.sql` et exécute-le. Ça crée les tables
   `tournaments` et `duels`, avec les policies d'accès public (voir note de
   sécurité dans le fichier).
4. Va dans **Project Settings → API**. Note :
   - `Project URL` → sera `VITE_SUPABASE_URL`
   - `anon public` key → sera `VITE_SUPABASE_ANON_KEY`

## 2. Tester en local (optionnel)

```bash
npm install
cp .env.example .env.local
# édite .env.local avec ton URL et ta clé Supabase
npm run dev
```

## 3. Déployer sur Vercel

1. Pousse ce dossier sur un repo GitHub (ex : `tcg-tracker`).
2. Sur https://vercel.com → **Add New Project** → importe le repo.
3. Vercel détecte Vite automatiquement (build command `vite build`, output `dist`).
4. Dans **Environment Variables**, ajoute :
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Déploie. Tu obtiens une URL type `tcg-tracker.vercel.app` à partager.

## Notes

- Les données sont **partagées entre tous les visiteurs** du lien (pas de
  comptes utilisateurs). Toute personne avec le lien peut ajouter et
  supprimer des duels/tournois.
- Pour restreindre l'accès en écriture plus tard (comptes, mot de passe,
  rôle admin...), il faudra ajouter l'authentification Supabase et resserrer
  les policies RLS dans `supabase-schema.sql`.
- Le style et les fonctionnalités (duels, tournois, statistiques) sont
  identiques à la version artifact — seule la couche de stockage a changé.
