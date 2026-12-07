# UX-E08-F02 · La valeur, attendu de la porte B

**Epic** : UX-E08 · Valeur  
**Périmètre** : domaine (attendu calculé, paramétrage par défaut), application (refus et gestes annoncés), API (sorties de la validation, gestes de l'écran de décision), front (texte de l'attendu et lien « Compléter »)  
**Sources** : décision V4 (révisée le 7 décembre 2026, lot L3 : V4 révisée, V6, V7, V8 de l'EPIC) ; EPIC Q3 ; maquette validée le 6 décembre 2026, `docs/maquettes/valeur/index.html`, écran 2 (« Porte B · passage en réalisation »)  
**Dépend de** : F01 (axes et valeur)  
**LLD** : non ; la règle tient en une fonction pure, décrite ici et reprise dans le LLD de F01 (même lot)

## Contexte

Les portes A et B de l'initiative ont des attendus (`validation.ts`) : chacun est fourni, partiel ou non démarré, compte dans le score de préparation et ne bloque jamais (RG-GAT-04). Certains se calculent depuis l'initiative (`attendusDerives` : `valeur` de la porte A, « Valeur et ROI », depuis la valeur attendue et le coût ; `complexite`, `portefeuille_origine`, `lots`). Le porteur voulait la valeur **présente à la porte B, jamais obligatoire** (V4) : elle est devenue un attendu calculé de la porte B (L1). **Le 7 décembre 2026, il révise V4 : « on n'engage pas sans valeur »** : la porte B ne se franchit pas sans valeur déclarée, et quatre notes suffisent à la déclarer (lot L3).

## Story

En tant que membre du comité DSI, je veux voir à la porte B si la valeur de l'initiative est déclarée, et ne pas pouvoir engager (franchir la porte B) une initiative sans valeur.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-VPB-01 | Nouvel attendu **`valeur_declaree`** (« Valeur déclarée »), **calculé** (non déclarable à la main : `attendu_calcule`, comme les autres attendus dérivés). | V4, `commandes/validation.ts` |
| RG-VPB-02 | Statut : **fourni** dès que les quatre notes sont saisies, que la valeur attendue soit décrite ou non (révisé le 7 décembre 2026 ; avant : quatre notes **et** valeur attendue décrite) ; **partiel** si au moins une note est saisie ; **non démarré** sinon. La description reste affichée et conseillée (« valeur attendue non décrite (conseillée) »), sans effet sur le statut. | maquette écran 2 (`valeurEtat`), décision V6 |
| RG-VPB-03 | Ajouté aux attendus **par défaut de la porte B** (`PORTE_B.attendus`), après `chiffrage_ferme`. La porte A garde son attendu `valeur` (« Valeur et ROI »), inchangé. | EPIC Q3 |
| RG-VPB-04 | Il compte dans le score de préparation, le pourcentage de complétude de la porte B (`scoreAttendus` ; confirmé par le porteur le 7 décembre 2026 : « la valeur doit être évaluée, c'est clé » ; un dossier à 100 % passe à 86 % tant que la valeur manque) et dans l'alerte « attendus incomplets » à l'approche de la séance, comme les autres. ~~Aucune issue de porte n'est refusée faute de valeur~~ : remplacé par RG-VPB-06 le 7 décembre 2026. | V4, V7 |
| RG-VPB-05 | À l'écran de la porte (onglet Gouvernance), la ligne montre la valeur, toujours au dixième (« 3,0 / 5 · 4 notes sur 4 · valeur attendue décrite » ou « Aucune note »), la mention « Requise pour franchir la porte B » et un lien **« Compléter »** vers l'onglet Valeur de l'initiative (`?onglet=valeur`, F03). | maquette écran 2, V8 |
| RG-VPB-06 | **On n'engage pas sans valeur** : la porte B ne peut pas être **franchie** (issue go ou go avec réserves) tant que la valeur n'est pas déclarée (RG-VPB-02, quatre notes). Exception explicite à RG-GAT-04, limitée à l'issue franchie de la porte B : ajournée, refusée et toute issue de la porte A restent libres. Règle métier, appliquée même quand le paramétrage de la porte B ne liste pas `valeur_declaree`. Contrôlée par le domaine (`refusFranchissement`, refus `valeur_non_declaree`) dans `proposerPorte` (issue proposée) et à l'acceptation de la décision (`deciderAdr` → `effetValidation`, valeur relue à ce moment : la décision reste non validée, erreur métier `valeur_non_declaree`). Les écrans reçoivent le geste désactivé avec sa raison : la proposition de porte (`issuesProposables`) et l'écran de décision, en séance ou depuis la fiche (`GET /objets/:id/decision/gestes`, `lireGestesDecision` : « accepter » refusé quand le lien `franchit` fait franchir la porte B sans valeur ; les autres issues permises). Les initiatives qui ont déjà franchi la porte B ne changent pas (aucune migration). La campagne budgétaire n'est pas touchée. | décision V4 révisée (7 décembre 2026) |

## Critères d'acceptation

- [ ] `attendusDerives` rend `valeur_declaree` (RG-VPB-02) ; `renseignerAttendu` le refuse (`attendu_calcule`)
- [ ] `PORTE_B.attendus` le contient ; un paramétrage qui ne nomme pas les attendus de la porte B le reçoit
- [ ] Le score de préparation et l'alerte « attendus incomplets » le comptent
- [ ] Porte B : go et go avec réserves refusés sans valeur déclarée, à la proposition et à l'acceptation ; ajourné, no-go et la porte A libres (RG-VPB-06)
- [ ] Le geste « Proposer la décision » d'une issue franchie est annoncé désactivé par le serveur (`valeur_non_declaree`), affiché par `BoutonGeste`
- [ ] À l'écran de décision (séance, fiche), « accepter » une décision de porte B franchie sans valeur est annoncé désactivé (`valeur_non_declaree`) ; refuser, reporter, demander un complément restent permis
- [ ] Libellé et détail dans `locales/fr/validation.json` ; lien « Compléter » sur la ligne
- [ ] `typage.md` (ou section validation) mentionne l'attendu calculé

## Critères Étant donné / Quand / Alors

- Étant donné quatre notes et une valeur attendue décrite, alors l'attendu est fourni.
- Étant donné quatre notes sans valeur attendue, alors il est fourni (révisé le 7 décembre 2026 ; avant : partiel).
- Étant donné une valeur attendue décrite et aucune note, alors il est non démarré (règle de la maquette).
- Étant donné une porte B à 10 jours de sa séance et la valeur non démarrée, alors l'alerte « attendus incomplets » s'affiche ; une décision d'ajournement reste possible.
- Étant donné trois notes sur quatre, quand l'architecte propose un go de porte B ou que le décideur accepte une décision de porte B en go, alors c'est refusé (`valeur_non_declaree`) et rien n'est écrit ; un ajournement est accepté.
- Étant donné une note effacée entre la proposition d'un go et son acceptation, alors l'acceptation est refusée (la valeur est relue à la validation).

## Fichiers touchés

`packages/domaine/src/validation.ts` (`attendusDerives`, signature élargie à `wsjf`), `packages/domaine/src/parametrage-validation.ts` (`PORTE_B`), `packages/front/locales/fr/validation.json`, `packages/front/components/validation/CartePorte.vue` (détail et lien), `packages/front/utils/fiches/onglets.ts` (`valeur` dans `ONGLETS_URL`, avec F03), `docs/conventions/typage.md`.

L3 (RG-VPB-06) : `packages/domaine/src/validation.ts` (`statutValeurDeclaree`, `refusFranchissement`), `packages/application/src/commandes/validation.ts` (`proposerPorte`, `effetValidation`), `packages/application/src/requetes/validation.ts` (`proposer`, `issuesProposables`), `RaisonGeste` (`valeur_non_declaree`), `packages/api/src/sorties.ts`, `packages/front/components/validation/` (`ProposerPorte`, `DetailValeurDeclaree`), `locales/fr/{validation,notation,erreur}.json` ; écran de décision : `packages/application/src/requetes/gestes-decision.ts` (`lireGestesDecision`), `packages/api/src/routes-valeur.ts` (`GET /objets/:id/decision/gestes`), `packages/front/components/socle/FormulaireCommande.vue`, `packages/front/utils/decision.ts` (`avecGestesDecision`), `packages/front/components/fiches/ActionsFiche.vue`, `packages/front/components/fiches/OngletSeance.vue`.

## Tests

- Domaine : les trois statuts ; la porte A inchangée ; `PORTE_B` par défaut ; score d'une porte avec et sans l'attendu.
- Application : `renseignerAttendu` sur `valeur_declaree` refusé ; lecture de la porte (requête de validation) avec le détail.
- Front : la ligne et son lien (composant).
- RG-VPB-06 (L3) : domaine `refusFranchissement` et `refusAcceptationPorte` (go et go avec réserves de la porte B refusés sans valeur déclarée, porte A et autres issues libres) ; application `proposerPorte` et acceptation (`deciderAdr`) refusées `valeur_non_declaree`, `lireValidation` (`issuesProposables`, la raison `role` passe avant `valeur_non_declaree`) et `lireGestesDecision` ; API `GET /objets/:id/decision/gestes` ; front `ProposerPorte`, `FormulaireCommande` (BoutonGeste désactivé, rien n'est envoyé) et « Décider » depuis la fiche décision.

## Questions

1. ~~Obligatoire ou non~~ **Tranché (porteur, V4)** : jamais obligatoire, attendu de la porte B. **Révisé le 7 décembre 2026** : requise pour franchir la porte B (RG-VPB-06).
2. **Paramétrage déjà enregistré** : **défaut retenu** (L1, 7 décembre 2026, ajustable par le porteur) : un fichier de paramétrage qui liste déjà ses propres attendus de porte B n'est pas modifié (pas de migration du paramétrage) ; l'architecte ajoute `valeur_declaree` dans Paramétrage. Les déploiements sur les défauts le reçoivent d'office.
3. **Pourcentage de complétude** : **tranché (porteur, 7 décembre 2026)** : la valeur déclarée compte dans le pourcentage de la porte B (RG-VPB-04).
4. **« Partiel compte pour moitié »** (texte de la maquette, écran 2) : **défaut retenu** (L1, 7 décembre 2026, ajustable par le porteur) : on garde la règle existante du score (seuls les attendus fournis comptent), commune à tous les attendus ; la phrase de la maquette n'est pas reprise.
