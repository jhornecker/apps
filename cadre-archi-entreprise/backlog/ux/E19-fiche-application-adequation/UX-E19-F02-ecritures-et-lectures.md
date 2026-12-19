# UX-E19-F02-ecritures-et-lectures · Écritures et lectures par onglet

**Epic** : UX-E19 · Fiche application : adéquation fonctionnelle et technique  
**Périmètre** : application, API  
**Sources** : demande du porteur du 13 décembre 2026 (fil « Corriger les onglets de la fiche »)  
**PNG** : 01, 02, 03  
**LLD** : `docs/lld/UX-E19.md`

## Story

En tant qu'architecte ou métier habilité, je veux enregistrer un onglet d'adéquation à la fois, avec mon avis, pour mettre la fiche à jour sans toucher à l'autre axe.

## Règles

| RG-ADQ-010 | Deux commandes : `noterAdequationFonctionnelle` et `noterAdequationTechnique`. Chacune exige l'avis général de son onglet, **sauf** `noterAdequationTechnique` quand seuls des verdicts, niveaux de famille ou la note globale sont envoyés (écriture au clic, 18 déc. : l'avis en place est conservé, la date `revueTechniqueLe` bouge). Critères ou retenue sans avis : `avis_requis`. |
| RG-ADQ-011 | Les droits sont ceux de la notation actuelle (geste `noter`), appliqués par le serveur. |
| RG-ADQ-012 | Enregistrer un onglet date et signe sa mise à jour (RG-ADQ-008). |
| RG-ADQ-013 | Un verdict Non conforme peut ouvrir une NC (geste existant, rattaché à l'application et à la règle). |
| RG-ADQ-014 | Les propositions de l'assistant (critères, verdicts) restent des propositions, retenues ou écartées par un humain. |
| RG-ADQ-015 | Trois lectures d'écran : synthèse, onglet fonctionnel, onglet technique ; le front n'affiche que ce que rend le serveur. |

## Critères d'acceptation

- [ ] Enregistrer sans avis est refusé (`avis_requis`).
- [ ] Enregistrer l'onglet technique ne change ni la note ni la date du fonctionnel, et inversement.
- [ ] La lecture technique rend les règles actives par famille, les niveaux calculés, forcés ou saisis, et la note globale.
