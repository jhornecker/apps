# UX-E18-F14 · Lecture par agrégats

**Epic** : UX-E18 · Catalogue d'API et de tools  
**Étape** : C2-c (avec F06)  
**Périmètre** : application (requêtes composites, critères sur l'index), API (`/agregats`, `/recherche`), mcp (trois tools), banc de questions d'essai  
**Source** : décision du porteur du 12 décembre 2026, 18 h 38 – 18 h 54  
**LLD** : [catalogue-api-tools § 3.4](../../../docs/lld/catalogue-api-tools.md)

## Story

En tant qu'utilisateur qui interroge Cadre par un assistant (celui de Cadre, Copilot ou Claude), je veux que l'assistant trouve de quoi je parle, puis lise d'un coup l'objet avec tout ce qui s'y rattache, afin d'obtenir une réponse juste en peu d'appels, dans la limite de mes droits.

## Règles

| RG | Règle |
| --- | --- |
| RG-CAT-F14-1 | Trois tools de lecture : `rechercher(texte, agregats?)` (plein texte, tous objets), `chercher(agregat, criteres, tri?, limite?)`, `lire(ids[], detail?)`. |
| RG-CAT-F14-2 | Dix agrégats : initiative, application, décision, enjeu, capacité métier, instance (calendrier), portefeuille, exercice budgétaire, règle et NC, technologie. Contenu et critères : tableau du LLD § 3.4. |
| RG-CAT-F14-3 | L'agrégat Initiative porte son volet gouvernance : portes passées et à venir, attendus manquants, instances, décisions liées. |
| RG-CAT-F14-4 | Un agrégat est une requête composite qui appelle les lectures existantes avec la même identité ; aucune règle de droit n'y est écrite. |
| RG-CAT-F14-5 | Une partie refusée sort `{ partie, etat: "non_autorise" }`, sans contenu ni compte ; de même pour une colonne de `chercher`. |
| RG-CAT-F14-6 | Critère de plage de dates sur tout agrégat qui porte une échéance ; critères de plage, de tags et oui/non servis par l'index en mémoire. |
| RG-CAT-F14-7 | Parties résumées par défaut, `detail` pour développer, listes tronquées avec le compte du reste, aucun champ d'affichage. |
| RG-CAT-F14-8 | Les cas d'usage du LLD figurent dans les consignes de l'assistant et dans la description des tools. |
| RG-CAT-F14-9 | Banc de questions d'essai versionné (pièges compris), rejoué sur un jeu de démonstration : tools appelés, nombre d'appels, justesse. |

## Critères d'acceptation

- [ ] « Qu'est-ce qui porte le CRM ? » : une recherche puis une lecture groupée suffisent (jeu de démonstration).
- [ ] Un lecteur sans droit sur le budget reçoit la grappe d'une initiative avec la partie budget masquée, et l'assistant le dit.
- [ ] `chercher(initiative, portefeuille, échéance avant aujourd'hui)` rend les initiatives en retard avec leur porte.
- [ ] `chercher(instance, plage de dates)` rend les séances de la période.
- [ ] Le banc de questions est rejoué et son relevé joint à la PR.
