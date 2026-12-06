# UX-E10-F08 · Écran : onglet Notation de la fiche application et synthèse

**Epic** : UX-E10 · Notation des applications  
**Périmètre** : front (et requêtes déjà posées par F01 à F03, F06)  
**Sources** : N1 à N8 ; maquette validée le 6 décembre 2026, `06_saisie_criteres.html` (vue « Une application »), `01_fiche_qualification.html` (blocs « Poids et état », « Notation », « Classement TIME »)  
**Dépend de** : F01, F02, F03, F04 (fin de support affichée), F06  
**LLD** : non (maquette validée + schémas des requêtes) ; les composants nouveaux se décrivent dans `front-nuxt.md` au dev

## Contexte

La fiche application gagne un onglet **Notation** où l'on note une application : criticité et poids, critères des deux axes avec leur provenance, note proposée et son explication, retenue ou forcée avec motif, TIME et priorité en direct, « à revoir ». La fiche montre une **synthèse** de la notation et y renvoie (« Noter → ») : on ne note pas dans la synthèse.

## Story

En tant qu'architecte, je veux noter une application dans un seul écran, voir l'effet de chaque critère en direct et retenir ou forcer la note, puis retrouver la synthèse sur la fiche.

## Règles d'affichage

| RG | Règle | Source |
| --- | --- | --- |
| RG-ONO-01 | Onglet **Notation** de la fiche application, URL propre (`?onglet=notation`). Bascule « Une application / Tout le parc » en tête ; « Tout le parc » mène à F09. | maquette 06 |
| RG-ONO-02 | Bloc **Criticité et poids** : criticité (trois choix commentés), nombre d'utilisateurs (« un poids, pas un critère »). | maquette 06 |
| RG-ONO-03 | Bloc **Santé technique** : fin de support (versions utilisées et leur date, « + Ajouter une technologie » par recherche dans le référentiel, niveau calculé) ; dette ; stabilité ; évaluation de l'architecture (trois onglets de F06, rappel de la règle par règle, « Ouvrir l'évaluation »). Bloc **Adéquation fonctionnelle** : complétude, satisfaction, contournements. Chaque critère : choix « — non renseigné » + trois niveaux commentés. | maquette 06 |
| RG-ONO-04 | **Note proposée** de chaque axe et son explication, rendues par le serveur à chaque changement (aperçu sans écriture), jamais calculées par le front. | `front-nuxt.md`, F01 |
| RG-ONO-05 | Panneau **Résultat, en direct** : santé et adéquation proposées ; retenue (« = proposée » ou « forcée à n ») ; motif demandé dès qu'une note est forcée ; TIME depuis les notes retenues ; priorité de refonte. **Enregistrer** appelle `renseignerCriteres` puis `retenirNotes` ; **Annuler** revient à l'état lu. | maquette 06 |
| RG-ONO-06 | **Propositions de l'assistant** dans le critère concerné (« Assistant propose … », preuve dépliable, Retenir / Rejeter) et bandeau « N propositions · Tout retenir (N) » ; masqués sans proposition ou en mode dégradé. Le contenu vient de F12. | maquette 06, N7 |
| RG-ONO-07 | Bloc **À revoir** : motifs (F03), revue planifiée et prochaine date, « Marquer comme revue ». Pastille d'état en tête (« À revoir : INI-014 livrée le … » / « Revue le … »). | maquette 06 |
| RG-ONO-08 | **Synthèse sur la fiche** : « Poids et état » (utilisateurs, priorité de refonte, à revoir, revue planifiée), « Notation » (santé et adéquation retenues, mode, proposée, auteur et motif du forçage, propositions de l'assistant en attente), « Classement TIME » (depuis les notes, décidé et sa décision ; sans notes : « le TIME se saisit à la main sur ses deux axes ») ; lien « Noter → » et « Voir sur la carte TIME → ». | maquette 01 |
| RG-ONO-09 | Chaque valeur montre sa provenance (pastille Saisi, Importé, Assistant, Calcul) et, au survol, son auteur et sa date. | maquette 01, 06 |
| RG-ONO-10 | Hors rôle architecte : lecture seule (champs grisés, aucun bouton d'écriture), selon ce que le serveur annonce. | `front-nuxt.md` |

## Critères d'acceptation

- [ ] Fidèle à `06_saisie_criteres.html` (vue une application) et aux trois blocs de synthèse de `01_fiche_qualification.html`
- [ ] Composants partagés : `PastilleEditable`, `ReferenceRecherche` (technologie), `Onglets`, `Carte` ; un composant `PastilleProvenance` partagé avec F09 et F11 ; aucun composant au-delà de 250 lignes
- [ ] Requête d'aperçu (critères non enregistrés → notes proposées et explication) côté serveur
- [ ] Aucun texte en dur (`locales/fr/notation.json`) ; contrastes AA ; navigation au clavier
- [ ] Playwright : renseigner la dette « forte » et voir la santé proposée passer à 2 (plafond) ; forcer la santé avec un motif ; enregistrer ; retrouver la synthèse

## Maquette de référence

`06_saisie_criteres.html` (vue « Une application ») ; `01_fiche_qualification.html` (trois blocs du haut seulement).

## Tests

- Composants : critère à trois crans, provenance, panneau résultat (motif visible si forcée), bloc à revoir.
- Playwright : parcours ci-dessus.

## Questions ouvertes

1. ~~**Où placer la synthèse**~~ **Tranché (porteur, 6 décembre 2026)** : dans l'onglet **Synthèse** existant ; l'onglet Qualification attend la grille. Détail d'origine : la maquette 01 la met dans un onglet « Qualification » au-dessus de la **grille de 22 critères**, qui est hors de cet epic (vision § 7 : « plus tard, option »). Proposition : la synthèse va dans l'onglet Synthèse existant ; l'onglet Qualification attend la grille.
2. Les onglets « Évaluations (2) » de la maquette 01 : ajoutés par F11 (proposé).
3. Enregistrer critères et retenue en **un seul** geste (une commande composite) ou deux appels successifs ? Proposition : une commande composite pour éviter un état intermédiaire tracé.
