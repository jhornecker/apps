# UX-E43 · Technologies : fiche latérale et suivi automatique endoflife.date

> **Demandé par le porteur le 18 décembre 2026** (« Technologies : fiche latérale et endoflife.date automatisé »). La fiche `/fiches/TEC-…` est remplacée par le panneau latéral de `/technologies` ; endoflife.date travaille seul (rattachement, versions, dates), l'architecte ne traite que les exceptions, rassemblées dans un bloc unique « À traiter ». Maquette : branche `claude/project-thread-6rc6sa` (calcul de « À traiter » simulé côté front). Conception détaillée : `docs/lld/technologies-suivi-automatique.md`.

**Principe** : la source fait foi ; une correction à la main est une exception marquée ; seul ce qui est utilisé par une application réclame un geste. Calculs, tris, raisons et gestes servis par le serveur. Garde-fous de sécurité inchangés. Données fictives seulement.

## Features

| Feature | Objet | Étape LLD |
| --- | --- | --- |
| F01 | Fiche d'une technologie = panneau latéral (redirection `/fiches/TEC-…`, applications impactées, suivi, versions, nom et catégorie) | T4, T6 |
| F02 | Rattachement automatique à endoflife.date (création et passage), « rattachement à trancher » sinon | T1, T2, T3 |
| F03 | On ne suit que nos versions ; un ajout va chercher ses dates à la source (Q1 tranchée) ; position héritée « à confirmer » | T1, T3 |
| F04 | Correction à la main = exception (« corrigée », « Revenir à la source », « Garder ma correction », source changée → à traiter) | T1, T3 |
| F05 | Technologie suivie à la main : rappel de relecture annuel | T1, T3 |
| F06 | Bloc « À traiter » servi par le serveur, légendes en infobulle, « Synchroniser » dans un menu | T4, T6 |
| F07 | Conversion des technologies existantes (à blanc d'abord), jeux fictifs | T5 |

## Questions au porteur (une à la fois, LLD § 9)

Q1 TRANCHÉE (18 déc.) : aucune version ajoutée d'office, un ajout lit ses dates à la source ; Q2 TRANCHÉE (18 déc.) : « Revenir à la source » ou « Garder ma correction » dans « À traiter » ; Q3 TRANCHÉE (18 déc.) : rappel annuel pour les seules technologies utilisées ; Q4 TRANCHÉE (18 déc.) : à la conversion, la date saisie est gardée, marquée « corrigée », et mise dans « À traiter ». **LLD close.**

## Règles de travail

Développement sur feu vert du coordinateur, après les réponses du porteur ; un seul travail serveur à la fois ; tests ciblés seulement ; branche poussée sans PR.
