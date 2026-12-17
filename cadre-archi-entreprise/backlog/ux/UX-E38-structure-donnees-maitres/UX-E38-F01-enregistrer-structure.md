# UX-E38-F01 · Enregistrer la structure d'une donnée maître

**Epic** : UX-E38 · Structure des données maîtres
**Sources** : PNG « Structure » v5 (17 décembre 2026), maquette 1e247f17
**LLD** : `docs/lld/donnees-maitres-structure.md` (§ 2, § 3, étapes T1-T3)

## Story

En tant qu'architecte, je veux décrire ce que contient une donnée maître (les attributs de l'agrégat, ses Value objects avec leur cardinalité, ses références vers d'autres données maîtres) et l'enregistrer, pour que tout le monde partage la même définition.

## Règles

| RG | Règle |
| --- | --- |
| RG-DMS-01 | Une référence se pose vers une donnée maître active, par son ID ; une donnée retirée après coup reste citée et se lit « retirée ». |
| RG-DMS-02 | Retirer une donnée citée par d'autres n'est jamais refusé (signal, pas blocage). |
| RG-DMS-03 | Pas de référence à soi (`reference_a_soi`), pas de Value object en double (clé ou nom, `cle_dupliquee`, `nom_duplique`). |
| RG-DMS-04 | Contrôle de version : une révision périmée est refusée (`conflit_version`, 409) ; rien de changé, aucune écriture. |
| RG-DMS-05 | Écriture par l'architecte seulement, extension Architecture requise ; contrôle dans le use case. |
| RG-DMS-06 | Bornes : 30 attributs par bloc (120 caractères), 20 Value objects (nom de 80), 20 références. |

## Critères d'acceptation

- [ ] `PATCH /master-data/:id/structure` enregistre la structure entière et rend la nouvelle révision.
- [ ] Un fichier sans structure se lit sans erreur (structure vide) ; une structure vide n'est pas écrite dans le fichier.
- [ ] Refus journalisés pour un rôle non autorisé ; un lecteur ne peut pas écrire.
- [ ] Note d'écriture `enregistrerStructure` dans l'historique.

## Tests

Domaine : schéma, bornes, `erreursStructure`, nettoyages, omission dans le fichier. Use case : droits, extension, version, référence inconnue ou retirée, donnée retirée, rien de changé. API : route, entrée stricte, dérive OpenAPI.
