# UX-E22-F06 · Schémas C1/C2 de la fiche application avec le même composant

**Epic** : UX-E22 · **Périmètre** : domaine, application, front · **LLD** : `docs/lld/editeur-graphe-c1c2.md` § 2.8 · **PNG** : 01, 04 (rendu des boîtes et calques)

## Story

En tant que lecteur de la fiche application, je vois ses schémas C1/C2 dessinés comme dans l'éditeur de l'initiative, avec les mêmes calques.

## Règles

| RG-GRA-40 | Même forme de disposition pour les deux fiches ; une boîte liée porte l'ID de son application. |
| RG-GRA-41 | Le mode d'un échange du graphe de l'application est repris sur le flux ; une boîte liée affiche la `stack` de l'application. |
| RG-GRA-42 | Consultation seulement : ni déplacement ni enregistrement des positions pour l'application. |

## Critères d'acceptation

- [ ] Un seul composant de consultation (`VueSchema`) pour l'initiative et l'application ; calques TIME, criticité, fin de support, zoom, mini-carte, export image.
- [ ] Les gestes de la fiche application (valider le graphe, contradictions, export en slide) restent disponibles.
- [ ] Captures des deux fiches comparées.
