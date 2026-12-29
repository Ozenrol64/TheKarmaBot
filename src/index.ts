import { client } from './structures/client';

let newClient = new client();

// Une erreur isolée (message supprimé, permission retirée...) ne doit pas éteindre le bot et le dashboard
process.on('unhandledRejection', err => console.error(err));

newClient.start().catch(err => {
  console.error(err);
  process.exit(1);
});