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
- `CLIENT_SECRET`, `DASHBOARD_URL`, `DASHBOARD_PORT` : le dashboard, voir plus bas

Permissions nécessaires au bot : gérer les salons, gérer les rôles, bannir, expulser, exclure temporairement, gérer les messages.

## Dashboard

Il démarre avec le bot sur http://localhost:3000. Dans le [portail développeur Discord](https://discord.com/developers/applications), sur l'application du bot :

1. Page **OAuth2** : ajouter la redirection `http://localhost:3000/auth/callback`.
2. Même page : copier le **Client Secret** dans `CLIENT_SECRET`. Il est aussi secret que le token du bot.
3. Page **Bot** : activer **Message Content Intent**. Sans cette option le bot marche, mais le texte des messages des membres n'apparaît pas dans les tickets du dashboard.

Chacun y voit seulement les serveurs où il a un rôle de gestion, avec ses droits Discord :

| Section | Permission Discord |
| --- | --- |
| Modifier l'XP | Gérer le serveur |
| Sanctions | Bannir, expulser ou exclure temporairement, selon l'action |
| Liste noire | Bannir des membres |
| Tickets | Gérer le serveur, ou un des rôles de l'équipe choisis dans les réglages |
| Réglages | Administrateur |

Avec une adresse en `localhost`, le dashboard n'est joignable que depuis la machine du bot. Pour l'héberger, le mettre derrière un serveur HTTPS, changer `DASHBOARD_URL` et ajouter la nouvelle redirection dans le portail.

## Tickets

`/tickets` publie le panneau, réglable sur le dashboard. Un membre clique, remplit le formulaire, et un salon privé s'ouvre avec l'équipe. L'équipe le gère avec les boutons, avec `/ticket` ou depuis le dashboard. La conversation est enregistrée à la fermeture.

`npm run typecheck` vérifie les types.
