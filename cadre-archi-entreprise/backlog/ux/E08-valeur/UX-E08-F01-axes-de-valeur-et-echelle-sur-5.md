# UX-E08-F01 · Axes de valeur sur 5 et migration de l'échelle WSJF

**Epic** : UX-E08 · Valeur  
**Périmètre** : cœur ; domaine, application, API, fichiers (migration) ; retouche minimale de l'écran de priorisation (échelle)  
**Sources** : décisions V1 à V3 ; EPIC Q1 et Q2 ; maquette validée le 6 décembre 2026, `docs/maquettes/valeur/index.html`, écran 1 (encadré « À valider » : 5 → 4, 8 → 5, taille inchangée)  
**Dépend de** : rien dans l'epic (premier lot)  
**LLD** : oui, `docs/lld/UX-E08-F01.md` (schéma `Wsjf`, étape de migration, commande composite, aperçu)

## Contexte

L'initiative porte déjà les notes du WSJF (`initiative.wsjf` : `valeurMetier`, `urgence`, `reductionRisque`, `taille`, sur l'échelle `ECHELLE_WSJF = [1, 2, 3, 5, 8]`, `priorisation.ts`) et une valeur décrite (`initiative.valeur` : `nature`, `valeurAttendue`, `horizonMois`, `cout`). Le porteur veut une valeur simple et déclarative sur **quatre axes notés sur 5** (V1, V2) : les trois notes du coût du retard du WSJF, plus **effet de levier**. Rien n'est saisi deux fois (EPIC Q1). Cette feature pose l'axe ajouté, l'échelle sur 5, la valeur moyenne, la commande qui écrit l'onglet Valeur et la migration des notes existantes.

## Story

En tant qu'architecte ou porteur, je veux noter une initiative sur quatre axes de 1 à 5 et décrire librement sa valeur attendue, pour comparer des projets métier et techniques sans chiffrer en euros.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-VAL-01 | **Quatre axes**, chacun une note entière de **1 à 5**, tous facultatifs : valeur métier (`valeurMetier`), urgence (`urgence`), réduction de risque (`reductionRisque`), effet de levier (`effetLevier`). Les trois premiers sont les notes du WSJF, inchangées de sens. | V2, EPIC Q1, Q2 |
| RG-VAL-02 | **Taille inchangée** : la note `taille` du WSJF garde l'échelle 1, 2, 3, 5, 8 et n'est pas un axe de valeur. Elle ne se saisit pas dans l'onglet Valeur (elle reste dans la priorisation). | EPIC Q1 (« taille inchangée »), maquette écran 1 |
| RG-VAL-03 | **Valeur métier qualifiée librement** : la qualification (image, k€, délai…) reste dans `valeur.nature` (liste existante) et `valeur.valeurAttendue` (texte libre). Aucun champ ajouté, aucune unité imposée ; la note sur 5 suffit à comparer. | V3, EPIC Q2 |
| RG-VAL-04 | **Valeur (niveau)** = moyenne des notes **saisies** parmi les quatre, arrondie au dixième par le domaine ; `null` si aucune note. Une note vide est ignorée, elle ne vaut jamais 0. Le résultat rend aussi le nombre de notes comptées (« 3 notes sur 4 »). | maquette écran 1 (« Calculé »), V1 |
| RG-VAL-05 | **WSJF inchangé dans sa formule** : coût du retard = valeur métier + urgence + réduction de risque (`null` tant qu'une des trois manque) ; score = coût du retard ÷ taille, arrondi au centième. L'effet de levier n'entre pas dans le WSJF. Le score reste proposé, jamais décisif. | EPIC Q1, `priorisation.ts` |
| RG-VAL-06 | **Commande composite `noterValeur`** (initiative, quatre notes, natures, valeur attendue) : écrit en **une seule version** les notes dans `wsjf` (la taille est conservée) et `valeur.nature`, `valeur.valeurAttendue`. Une note `null` efface la note. Rien de changé : aucune écriture. Note d'écriture `noterValeur`. Rôles : ceux de `noterWsjf` (architecte, porteur). `noterWsjf` reste pour la priorisation (avec l'échelle RG-VAL-01 pour les trois notes). | `stockage.md`, `permissions.ts`, F08 d'UX-E10 Q3 (même choix) |
| RG-VAL-07 | **Aperçu sans écriture** : une requête rend, pour des notes non enregistrées, la valeur (RG-VAL-04), le coût du retard et le score WSJF (RG-VAL-05). L'écran ne calcule rien. | `front-nuxt.md` |
| RG-VAL-08 | **Migration de l'échelle** (étape `valeur_sur_5`, idempotente) : dans `wsjf`, les notes valeur métier, urgence et réduction de risque passent de 1, 2, 3, 5, 8 à 1, 2, 3, **4**, **5** (5 → 4, 8 → 5 ; 1, 2, 3 inchangées). La taille n'est pas touchée. Une initiative sans `wsjf` n'est pas réécrite. | EPIC Q1, maquette écran 1 |
| RG-VAL-09 | **Idempotence** : un fichier déjà migré n'est jamais remappé (sinon un 5 migré deviendrait 4). Défaut retenu (LLD V1-2) : l'étape écrit la clé `wsjf.effet_levier` (même nulle) ; un fichier qui la porte est « déjà migré ». Journal : `modifie` avec les notes avant → après, `ignore` sinon. | `stockage.md` (migration) |
| RG-VAL-10 | **Lecture avant migration** : une note 8 n'est plus valide pour le schéma ; l'étape lit donc l'en-tête brut (pas `analyser`), et `pnpm migrer` passe avant le démarrage de l'API (règle existante : « à lancer API arrêtée »). | `stockage.md` |
| RG-VAL-11 | **Écran de priorisation** : l'échelle proposée pour les trois notes du coût du retard devient 1 à 5 ; celle de la taille reste 1, 2, 3, 5, 8 (deux listes côté front, rendues ou testées contre le domaine). | cohérence entre lots |

## Critères d'acceptation

- [ ] `Wsjf` : `valeurMetier`, `urgence`, `reductionRisque`, `effetLevier` en `1..5` nullable, `taille` en `1 | 2 | 3 | 5 | 8` nullable ; `ECHELLE_VALEUR = [1, 2, 3, 4, 5]` et `ECHELLE_TAILLE = [1, 2, 3, 5, 8]` (remplacent `ECHELLE_WSJF`)
- [ ] Fonction pure `niveauValeur(wsjf)` → `{ valeur, notes, comptees }` ; `scoreWsjf` inchangé
- [ ] Commande `noterValeur` et route API ; requête d'aperçu ; refus hors rôle ; refus d'une note hors 1..5
- [ ] Étape `valeur_sur_5` ajoutée en fin d'`ETAPES_MIGRATION`, idempotente, `--a-blanc` sans écriture, journal
- [ ] `TableauClassement` (priorisation) propose 1 à 5 pour les trois notes et 1, 2, 3, 5, 8 pour la taille
- [ ] `typage.md` et `stockage.md` mis à jour (clé `effet_levier`, échelle, étape, note d'écriture `noterValeur`)

## Critères Étant donné / Quand / Alors

Données fictives de la maquette (INI-004 Portail client unifié).

- Étant donné valeur métier 4, urgence 3, réduction de risque 2, levier 5, taille 3, alors valeur = 3,5 (4 notes sur 4), coût du retard = 9, score = 3.
- Étant donné valeur métier 4 et levier 5 seulement, alors valeur = 4,5 (2 notes sur 4), coût du retard et score `null`.
- Étant donné aucune note, alors valeur `null`.
- Étant donné un fichier `wsjf: { valeur_metier: 8, urgence: 5, reduction_risque: 3, taille: 8 }`, quand on migre, alors `{ 5, 4, 3, taille 8, effet_levier: null }` ; quand on migre une seconde fois, alors rien ne change (`ignore`).
- Étant donné `noterValeur` avec les mêmes valeurs que le fichier, alors aucune version n'est écrite.

## Impacts modèle et stockage (existant → cible)

- `priorisation.ts` : schéma `Wsjf` (axe ajouté, deux échelles), `niveauValeur`. Clé YAML `wsjf.effet_levier`.
- `adaptateurs/fichiers/src/migration.ts` : `etapeValeurSur5`, ajoutée à `ETAPES_MIGRATION`.
- `application` : `commandes/valeur.ts` (`noterValeur`), `requetes/valeur.ts` (aperçu), `permissions.ts`, `composition.ts` ; `api/routes.ts`.
- `front/utils/priorisation.ts` et `TableauClassement.vue` : échelles (RG-VAL-11).
- Décisions de priorisation déjà rédigées : leur corps cite des scores calculés sur l'ancienne échelle ; ce texte historique n'est pas réécrit.
- Pas d'ADR : la décision est écrite ici et dans `typage.md`, `stockage.md`.

## Fichiers touchés

`packages/domaine/src/priorisation.ts`, `packages/domaine/src/index.ts`, `packages/application/src/commandes/valeur.ts` (nouveau), `packages/application/src/requetes/valeur.ts` (nouveau), `packages/application/src/securite/permissions.ts`, `packages/application/src/composition.ts`, `packages/api/src/routes.ts`, `packages/api/src/sorties.ts`, `packages/adaptateurs/fichiers/src/migration.ts`, `packages/front/utils/priorisation.ts`, `packages/front/components/priorisation/TableauClassement.vue`, `packages/front/locales/fr/historique.json` (action `noterValeur`), `docs/conventions/typage.md`, `docs/conventions/stockage.md`.

## Tests

- Domaine : schéma (1..5, taille sur 1, 2, 3, 5, 8, refus de 8 sur un axe) ; `niveauValeur` (moyenne, arrondi au dixième, notes vides ignorées, aucune note) ; `scoreWsjf` inchangé.
- Application (adaptateurs en mémoire) : `noterValeur` écrit en une version, efface une note, conserve la taille, n'écrit rien sans changement, refus hors rôle ; aperçu.
- Migration (répertoire temporaire) : correspondance 5 → 4, 8 → 5 ; taille intacte ; idempotence ; à blanc ; fichier sans `wsjf` ignoré ; fichier illisible en erreur.
- Historique : une version archivée qui porte encore une note 8 reste lisible (onglet Historique, comparaison).
- Front : test des deux échelles (`priorisation.test.ts`).

## Questions

1. ~~Réutiliser le WSJF ou des notes à part~~ **Tranché (porteur, EPIC Q1)** : on réutilise les trois notes, on ajoute effet de levier.
2. ~~Correspondance de l'ancienne échelle~~ **Tranché (porteur, maquette validée)** : 5 → 4, 8 → 5.
3. **Où ranger l'effet de levier** : **défaut retenu** (L1, 7 décembre 2026, ajustable par le porteur) : dans `wsjf` (`effet_levier`, après `taille`), hors du calcul du WSJF ; la clé, toujours écrite, sert de marqueur de migration (RG-VAL-09). LLD `docs/lld/UX-E08-F01.md` V1-1, V1-2.
4. **Arrondi de la valeur** : **défaut retenu** (L1, 7 décembre 2026, ajustable par le porteur) : au dixième par le domaine (`niveauValeur`), et c'est cette valeur arrondie qui sert au quadrant (F04). LLD V1-3.
