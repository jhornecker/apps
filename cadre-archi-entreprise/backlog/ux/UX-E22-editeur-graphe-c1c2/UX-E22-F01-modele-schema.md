# UX-E22-F01 · Positions, technologies et mode d'échange dans le schéma

**Epic** : UX-E22 · **Périmètre** : domaine, rendu Python · **LLD** : `docs/lld/editeur-graphe-c1c2.md` § 2.1 à 2.4 · **PNG** : 01, 02, 03

## Story

En tant qu'architecte, je retrouve mon schéma tel que je l'ai rangé, avec les technologies des boîtes et le mode de chaque flux.

## Règles

| RG-GRA-01 | Une boîte porte `technologies` (80 caractères) et, si elle a été placée, `x` et `y` (entiers, 0 à 20 000, pas de 10). |
| RG-GRA-02 | Un flux porte `mode` (`ModeEchange`) ou rien (non précisé). |
| RG-GRA-03 | Sans aucune position : disposition automatique ; avec positions : boîtes aux positions, celles qui n'en ont pas posées sous la plus basse. |
| RG-GRA-04 | Flux vers soi refusé ; flux en double (même départ, même arrivée, même libellé sans casse ni espaces) refusé. |
| RG-GRA-05 | Écart actuel → cible : boîtes ajoutées, retirées, modifiées ; flux ajoutés, retirés, modifiés ; avec leurs noms ; les positions ne comptent pas. |

## Critères d'acceptation

- [ ] Une source d'avant se relit sans changement (valeurs par défaut).
- [ ] Le pptx et le dossier sont dessinés aux positions enregistrées, avec les technologies dans la boîte.
- [ ] Tests du domaine : disposition manuelle, écart, doublon normalisé.
