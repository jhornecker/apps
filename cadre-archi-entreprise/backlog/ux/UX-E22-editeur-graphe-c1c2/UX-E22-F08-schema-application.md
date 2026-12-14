# UX-E22-F08 · Schéma C1/C2 propre à l'application

**Epic** : UX-E22 · **Périmètre** : domaine, application, API, BFF, front, maquette · **LLD** : `docs/lld/editeur-graphe-c1c2.md` § 2.10 · **Maquette** : commit `c80bdc7c`

## Story

En tant qu'architecte, je modifie les schémas C1/C2 d'une application avec le même éditeur que l'initiative ; le schéma enregistré devient celui de
la fiche et de l'export en slide, et le référentiel me signale les flux apparus depuis.

## Règles

| RG-GRA-60 | Schéma enregistré sur l'application (pièce `schema-<niveau>-<APP>.source.md`, format de l'initiative), une seule face, pas de pptx stocké. |
| RG-GRA-61 | Premier enregistrement parti du calculé : genèse « faits » ; chaque écriture : origine « manuel », révision + 1, `conflit_version` (409) sous verrou. |
| RG-GRA-62 | Flux du référentiel absents du schéma et inconnus à la dernière écriture : signalés et nommés par le serveur ; rien n'est ajouté sans clic ; un flux retiré à la main n'est pas redemandé. |
| RG-GRA-63 | La cible d'une initiative ne remplace jamais le schéma de l'application. |
| RG-GRA-64 | Droit d'architecte (geste `schema` servi) ; mise en page et import par les cœurs de l'initiative, mêmes limites ; rien n'est écrit par l'IA. |
| RG-GRA-65 | « Exporter en slide » dessine le schéma enregistré s'il existe, sinon le calculé. |

## Critères d'acceptation

- [x] Commandes `enregistrerSchemaApplication`, `proposerMiseEnPageSchemaApplication`, `reconstruireSchemaApplicationDepuisFichier` (routes, `CHEMINS`, `PERMISSIONS`, contrôle d'accès, catalogue).
- [x] Lecture `graphe.propres` (révision, dernière version, flux absents) dans l'onglet d'adéquation technique.
- [x] Front branché sur le serveur, mentions « simulé » retirées ; concordance maquette / vrai serveur.
- [ ] Lignes de `commandes-assistant.ts` (`COMMANDES_JAMAIS_PROPOSEES`) demandées au fil « Refonte API ».
