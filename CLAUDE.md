# TheKarmaBot

## Règles de travail

- Ne jamais pousser directement sur `main` : une branche et une pull request pour chaque changement.
- Ne fusionner une pull request que si on le demande explicitement.
- Ne jamais ajouter `src/util/config.ts` au dépôt : il contient les secrets. Toute nouvelle option va aussi dans `src/util/config.example.ts`, sans valeur secrète.

## Vérifier

`npm run typecheck` a besoin d'un `src/util/config.ts` (copier `config.example.ts`). Il n'y a pas de tests automatiques dans le dépôt.
