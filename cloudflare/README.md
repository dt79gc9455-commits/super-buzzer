# Zinzin Party sur Cloudflare

Adresse : https://zinzin-party.zinzins.workers.dev (Worker `zinzin-party`, offre gratuite). Le quiz et le kart restent sur Render.

- `build.js` prépare `dist/` : seulement les fichiers du jeu. `worker.js` fait le reste : l'accueil et le jeu en ligne.
- L'arbitre des parties est un Durable Object unique, `Salons`, placé en Europe de l'Ouest. Il utilise le même code que Render : `server/party-salons.js`.
- Les salons sont en mémoire : une mise à jour coupe les parties en cours. Regarder `/party/sante` avant (il faut 0 connecté).
- Limites gratuites par jour : 100 000 demandes (20 messages en ligne comptent pour une) et 13 000 Go-s, soit environ 28 h avec quelqu'un en ligne. Au-delà, le jeu en ligne s'arrête jusqu'au lendemain ; rien n'est facturé.

## Mettre à jour
Avec un jeton Cloudflare : `node cloudflare/build.js`, puis `npx wrangler deploy -c cloudflare/wrangler.jsonc`.

Sans jeton, par l'API : `build.js`, `wrangler deploy --dry-run --minify --outdir <dossier>`, puis `depot.js <dossier>/worker.js <sortie.sql>`. Importer ce SQL dans une base D1 provisoire
(`import` : init, envoi, ingest, poll), y relire les fichiers pour `assets-upload-session`, `assets/upload` et `PUT workers/scripts/zinzin-party`, puis supprimer la base.
La migration `v1` est déjà passée : ne plus l'envoyer.

## Essayer ici
`npx wrangler dev -c cloudflare/wrangler.jsonc --port 8788`
