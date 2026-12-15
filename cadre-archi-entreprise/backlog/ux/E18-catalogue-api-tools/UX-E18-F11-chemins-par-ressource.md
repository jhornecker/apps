# UX-E18-F11 · Chemins par ressource et alias de transition

**Epic** : UX-E18 · Catalogue d'API et de tools  
**Étape** : C1-e (après F13 : les écrans passent déjà par les clients générés)  
**Périmètre** : API (tous les `routes-*.ts`, catalogue), clients générés du front (`app/api/genere/`, régénérés), BFF (`proxy.ts`), maquette (`routeur.ts`, scénarios), tests  
**Source** : décision du porteur du 12 décembre 2026, 14 h 18  
**LLD** : [catalogue-api-tools § 2.5](../../../docs/lld/catalogue-api-tools.md)

## Story

En tant qu'intégrateur ou architecte qui lit le catalogue, je veux que chaque route nomme sa ressource (`PATCH /initiatives/INI-012`, `POST /decisions/ADR-004/decider`), afin de voir sur quoi elle agit sans qu'un `/commandes/` le masque.

## Règles

| RG | Règle |
| --- | --- |
| RG-CAT-F11-1 | Créer : `POST /<ressources>`. Modifier : `PATCH /<ressources>/{id}` ou `/<ressources>/{id}/<partie>` quand le groupe de champs a son propre droit. Sous-objets : `POST`, `PATCH`, `DELETE /<ressources>/{id}/<sous-objets>[/{sid}]`. Geste métier : `POST /<ressources>/{id}/<geste>` ; sur une collection : `POST /<ressources>/<geste>`. |
| RG-CAT-F11-2 | Une route = une action de `PERMISSIONS` ; jamais deux actions derrière le même chemin et le même verbe. |
| RG-CAT-F11-3 | Le nom d'opération (`operationId`, nom du tool) ne change pas. |
| RG-CAT-F11-4 | L'identifiant est dans le chemin (validé par son motif), plus dans le corps ; corps d'un `PATCH` = champs à changer, `null` efface, `empreinte` gardée. |
| RG-CAT-F11-5 | (RETIRÉ le 14 déc. : plus d'alias) Ancien chemin `/commandes/<nom>` en **alias** sur le même gestionnaire, `deprecated` dans l'OpenAPI, en-têtes `Deprecation` et `Link`, compteur d'appels sans argument. |
| RG-CAT-F11-6 | Geste métier = dernier segment du chemin, à l'infinitif (`/decisions/{id}/decider`) ; décision du porteur du 14 décembre (pas de deux-points). |
| RG-CAT-F11-7 | Exports : `GET …/export` si les paramètres tiennent dans l'URL, sinon `POST /<ressources>/exporter` (nature `lecture`). |

## Critères d'acceptation

- [ ] Table « ancienne → nouvelle » générée (`docs/api/chemins.md`) et relue par le porteur.
- [ ] Test : chaque alias et son nouveau chemin donnent la même réponse (statut, corps) sur un même scénario.
- [ ] Clients du front régénérés, aucun écran modifié ; maquette et tests migrés ; tests de concordance de la maquette verts.
- [ ] Alias retirés en fin d'étape : aucun fichier n'appelle `/commandes/` (test), compteur à zéro sur la recette.
