# UX-E18-F12 · Lectures agrégées

**Epic** : UX-E18 · Catalogue d'API et de tools  
**Étape** : C2-d  
**Dépend de** : F02 (catalogue) ; F06 pour l'exposition comme tools  
**Périmètre** : application (requêtes composites), API (routes de lecture)  
**Source** : demande du porteur du 12 décembre 2026, 14 h 21  
**LLD** : [catalogue-api-tools § 3.3](../../../docs/lld/catalogue-api-tools.md) (liste à valider, Q7)

## Story

En tant qu'utilisateur de l'assistant (ou d'un assistant externe), je veux demander « où en est INI-012 ? » ou « comment va le portefeuille Digital ? » et obtenir une réponse complète en un seul appel, afin que l'assistant n'oublie rien et réponde vite.

## Règles

| RG | Règle |
| --- | --- |
| RG-CAT-F12-1 | Une lecture agrégée est une route de l'API (nature `lecture`), écrite comme requête composite dans `application/`, qui appelle les requêtes existantes avec la même identité. |
| RG-CAT-F12-2 | Une partie refusée sort `{ partie, etat: "non_autorise" }` sans contenu ; le reste est rendu. |
| RG-CAT-F12-3 | Faits et signaux calculés seulement (codes, nombres, dates, identifiants, titres) ; aucun texte rédigé. |
| RG-CAT-F12-4 | Listes bornées avec le compte du reste ; extensions inactives masquées. |
| RG-CAT-F12-5 | P1 : `etat_initiative`, `synthese_portefeuille`, `impact_application`, `preparer_instance`, `okr_en_retard`, `ecarts_budget_capacite`. P2 : `blocages`, `comparer_initiatives`, `trajectoire_capacite`, `parc_a_risque`. P3 : `changements_recents` (nouvelle requête sur l'historique, à concevoir). |

## Critères d'acceptation

- [ ] Chaque lecture P1 a un test : même contenu que les lectures unitaires, pour un architecte ; parties refusées marquées pour un rôle qui n'y a pas droit.
- [ ] Chaque lecture est au catalogue et dans le socle listé des tools, avec nom et description rhabillés.
- [ ] Calibrage : « où en est INI-004 ? » est servi par `etat_initiative` en un appel.
