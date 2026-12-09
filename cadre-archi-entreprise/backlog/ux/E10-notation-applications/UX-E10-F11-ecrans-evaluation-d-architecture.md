# UX-E10-F11 · Écrans : évaluation d'architecture (sources et graphe, règles)

**Epic** : UX-E10 · Notation des applications  
**Périmètre** : front (requêtes et commandes de F06, F07)  
**Sources** : N3, N3 bis, N3 ter ; maquette validée le 6 décembre 2026, `03_evaluation_sources_graphe.html`, `04_evaluation.html`  
**Dépend de** : F06, F07 ; F08 (composants partagés)  
**LLD** : non (maquette validée + schémas des requêtes)

## Contexte

Deux pages enchaînées par des étapes (1 · Sources et graphe → 2 · Évaluation → 3 · Créations validées), ouvertes depuis l'onglet « Évaluations » de la fiche application. La première montre les diagrammes C1 / C2 **avant** les éléments et les échanges ; la seconde porte la note d'architecture à trois niveaux et les règles par famille.

## Story

En tant qu'architecte, je veux relire et corriger le graphe d'une application, voir ses C1 et C2, trancher les contradictions, puis évaluer les règles et créer d'un geste les NC et les questions, pour mener une évaluation d'architecture sans sortir de Cadre.

## Règles d'affichage

| RG | Règle | Source |
| --- | --- | --- |
| RG-VEV-01 | Onglet **Évaluations (N)** de la fiche application : liste datée (état, auteur, note de niveau 3), « Nouvelle évaluation ». | maquette 01, 03 |
| RG-VEV-02 | **Étapes** en tête, état (« Brouillon », « Graphe non validé » / « validé le … · auteur »), fil d'Ariane application / évaluation du <date>. | maquette 03, 04 |
| RG-VEV-03 | **Page 1** dans cet ordre : aperçu C4 (onglets C1 · Contexte, C2 · Conteneurs, « produit par le code depuis le graphe, sans IA »), « Valider le graphe », « Exporter en pptx (C1, C2) » ; **contradictions** à trancher (deux sources face à face, Retenir l'une, l'autre, Question à la prochaine revue) ; **Éléments** (type, nom, application du référentiel, preuve en infobulle, confiance, Modifier / Retirer, « + Ajouter un élément ») ; **Échanges** (de → vers, mode, libellé, preuve, confiance ; légende des modes) ; **Sources** (dépôt, état de lecture, « Relancer l'extraction » si F13 est livrée) ; légende de confiance. | maquette 03 |
| RG-VEV-04 | « Valider le graphe » est désactivé tant qu'une contradiction est ouverte, avec la raison. | RG-EVA-03 |
| RG-VEV-05 | **Page 2** : bloc **Note d'architecture** (trois onglets : Note de l'architecte, Par principe ou famille avec la colonne « Règle par règle (si faite) », Règle par règle ; proposition de l'assistant « Retenir n » si F12 est livrée ; note qui compte et « alimente la santé technique », lien « Voir dans la notation → »). | maquette 04 |
| RG-VEV-06 | Compteurs (applicables, conformes, NC proposées, indéterminées, non applicables) ; filtres (statut, famille, vérification) ; règles **groupées par famille** : ID, intitulé, critère, vérification, statut proposé, explication, preuve en infobulle ; gestes Créer la NC / Rejeter, Contester, Inscrire en revue / Modifier la question. | maquette 04 |
| RG-VEV-07 | Encadré **À créer après validation** : « Créer les N NC », « Inscrire les N questions », prochaine revue (date). **Non applicables** : liste avec raison, « Rendre applicable… ». | maquette 04 |
| RG-VEV-08 | Une évaluation validée s'affiche en lecture seule. Hors rôle architecte : lecture seule. | RG-EVA-10 |

## Critères d'acceptation

- [ ] Fidèle à `03_evaluation_sources_graphe.html` (C4 avant éléments et échanges) et `04_evaluation.html`
- [ ] Aperçus C1 / C2 rendus par le composant existant des schémas (`SchemaSvg.vue`), étendu aux modes d'échange plutôt que doublé
- [ ] `PastilleProvenance` (F08), `Tableau` groupé, `Infobulle` pour les preuves (comme la maquette, décision L5), `ZoneDepot` pour les sources
- [ ] Aucun texte en dur ; contrastes AA (confiance, modes) ; Playwright : trancher une contradiction, valider le graphe, créer une NC (**non fait en L5** : pas d'outillage e2e, dette d'epic)

## Maquette de référence

`03_evaluation_sources_graphe.html`, `04_evaluation.html`.

## Tests

- Composants : contradiction, ligne d'élément et d'échange, règle (quatre statuts), note d'architecture (trois onglets).
- Playwright : parcours ci-dessus.

## Questions ouvertes

1. « Redéposer un pptx modifié » (maquette 03) : hors epic (F07 Q4) ; le bouton n'est pas affiché.
2. Sources « Contrats OpenAPI / Avro » et « Rapports de revue de la chaîne agentique » (« à venir » dans la maquette) : affichées désactivées ou retirées ? Proposition : retirées (UX-E09).
3. Mode dégradé (sans assistant) : la page 1 démarre vide, graphe saisi à la main ; confirmer que c'est acceptable.
