# UX-E18-F13 · Générer les clients du front depuis l'OpenAPI

**Epic** : UX-E18 · Catalogue d'API et de tools  
**Étape** : C1-d (après F03 et après la fin de la LLD [clients-api-front](../../../docs/lld/clients-api-front.md), avant F11)  
**Périmètre** : front (`app/api/`), dépendance de développement `openapi-typescript`, générateur maison (catalogue)  
**Source** : idée du porteur du 12 décembre 2026, 14 h 23 (« un composable par domaine et un port/adapter hexa pour le lien BFF »). Les clients, le port et la garde sont conçus et codés dans [clients-api-front](../../../docs/lld/clients-api-front.md) (PR 100) ; cette feature ne fait que les générer.  
**LLD** : [catalogue-api-tools § 2.6](../../../docs/lld/catalogue-api-tools.md)

## Story

En tant que développeur du front, je veux que les clients `app/api/<domaine>.ts` soient produits depuis l'OpenAPI, afin de ne plus tenir à la main une liste de routes qui peut diverger du serveur, et qu'un changement de chemin (F11) se résume à une régénération.

## Règles

| RG | Règle |
| --- | --- |
| RG-CAT-F13-1 | Mêmes noms que les clients écrits à la main : fonction = `operationId`, fichier = `domaine` du catalogue (14 domaines de clients-api-front). Les écrans ne changent pas. |
| RG-CAT-F13-2 | Types produits par `openapi-typescript` depuis `docs/api/openapi.json` (développement seulement) ; les types nommés de `app/api/<domaine>.types.ts` deviennent des alias (`Reponse<'op'>`, `Corps<'op'>`). |
| RG-CAT-F13-3 | Un seul objet d'entrée par commande (le corps actuel) ; le client place lui-même l'identifiant dans le chemin quand la route l'y attend. |
| RG-CAT-F13-4 | `executerCommande(nom, corps)` s'appuie sur une table générée `nom → { verbe, chemin }`. |
| RG-CAT-F13-5 | Fichiers générés versionnés dans `app/api/genere/` ; un test régénère et compare ; une fonction de client sans opération du catalogue fait échouer le test. |

## Critères d'acceptation

- [ ] `app/api/<domaine>.ts` réexporte le client généré pour chaque domaine ; tests de client et garde de clients-api-front verts.
- [ ] Test de non-dérive vert ; un champ renommé dans un schéma de route casse la compilation du front (essai décrit dans la PR).
- [ ] `build:maquette` passe, rendu identique.
