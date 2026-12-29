# The Karma
This is a discord bot full made in TypeScript.

## Installation

Node.js 22 ou plus récent est nécessaire.

```sh
npm install
cp src/util/config.example.ts src/util/config.ts
npm start
```

Remplir `src/util/config.ts` avant de lancer le bot :

- `TOKEN` : le token du bot Discord
- `MONGOSTRING` : l'URL de connexion MongoDB
- `BLAGUES_TOKEN` : le token de [Blagues-API](https://www.blagues-api.fr) (commande `/joke`)

`npm run typecheck` vérifie les types.
