# Spec d'epic — L5-E01b · Vues capacitaires de la planification et de la roadmap

**Branche d'epic** : `epic/L5-E01b-vues-capacitaires` (dérivée de `develop-cadre`, qui contient L5-E01 Capacité). **Lot** : `lot/L5-E01b-L1`.

**Origine** : `docs/spec-roadmap.md` (fait foi), sections « Écran : planification d'un portefeuille › Vue Capacitaire », « Écran : roadmap › Vue capacitaire » et « Export », « Complexité et ressources transverses › Affichage » (bande « Ressources transverses »), règles RG-CAP-01 à 05, RG-PF-02, RG-TRV-03 et 04, RG-SCN-03. Maquettes : `docs/maquettes/roadmap/04_planification_capacitaire.png` (planification) et `09_roadmap_capacitaire.png` (roadmap ; `07_roadmap_capacitaire.png` est l'ancienne version). Cadre légal : `docs/adr/ADR-PROJET-capacite.md` : **aucun schéma de type n'est modifié** (aucune donnée nouvelle ; seules des lectures et un champ d'export s'ajoutent), donc pas d'ADR nouvelle.

**Objectif** : livrer les trois pièces reportées par L5-E01 : **L4-E04-F03** (vue capacitaire par squad de `/planification`), **L4-E09-F03** (vue capacitaire agrégée de `/roadmap`, avec sa diapositive pptx, complément de **L4-E09-F04**) et la **bande « Ressources transverses »** de L4-E10/L5-E01-F06 dans ces deux vues. Principes non négociables : tout chiffre vient du moteur déterministe de L5-E01 (`calculerCapacite`, `calculerTransverse`), jamais de l'IA ; rien ne bloque (alertes) ; **extension inactive : aucune trace** (vue, onglet, libellé, requête, export).

**Chaîne** : refinement (fiches `L4-E04-F03`, `L4-E09-F03`, `L4-E09-F04`) → architecte-lld (`docs/lld/L5-E01b-F01.md`, `L5-E01b-F02.md`) → dev-back puis dev-front → audit. Aucun sous-agent n'est disponible : l'auteur endosse chaque rôle, puis relit à froid dans le rôle `audit`.

## Lotissement

| Lot | Branche | Features | Pourquoi ensemble | État |
| --- | --- | --- | --- | --- |
| L1 | `lot/L5-E01b-L1` | L4-E04-F03 vue capacitaire par squad ; L4-E09-F03 vue capacitaire agrégée (+ pptx, F04) ; bande transverse | Les deux vues consomment le même moteur figé par L5-E01 et partagent la bande transverse, la lecture calculée et le garde d'extension ; en séquence : domaine → application → API → rendu → écrans | réalisé |

## Décisions techniques

| Sujet | Choix |
| --- | --- |
| Réutilisation | `lireCapacite` n'est pas modifié. Deux lectures s'ajoutent : `lireCapacitaireSquads({ scenario, annee? })` (`GET /capacite/:scenario/squads`) et `lireCapacitaireRoadmap({ selection?, composition?, annee? })` (`GET /capacitaire/roadmap`), qui appellent `contexteCapacite` (donc `calculerCapacite`). La planification relit ses dépendances de lots par `lirePlanification` (mêmes liens, mêmes origines). La bande transverse relit `lireTransverse` côté planification (`GET /capacite/:scenario/transverse`) et additionne les portefeuilles côté roadmap (`calculerTransverse` sur toutes les initiatives de la composition) |
| Répartition par squad | Le moteur de L5-E01 est **agrégé** (besoin du portefeuille face à sa capacité) : il ne dit pas quelle squad porte quel lot. Fonction pure nouvelle `repartirParSquad` (`packages/domaine/src/capacite-squads.ts`) : un lot est porté par **une seule squad** ; ordre de priorité (lots en cours ou livrés, puis P1 classées, P1, P2, P3 ; début puis clé) ; la squad de l'initiative d'abord, puis la première qui a la place **en nominal**, puis **en extension** (RG-CAP-01) ; sinon « hors capacité » avec sa cause (`capacite` : un trimestre dépasse la capacité étendue du portefeuille ; `fragmentation` : le total tient mais aucune squad seule n'a la place). Voies de rangement (`rangerBlocs`) par squad. Déterministe, testée par propriétés (conservation, ordre sans effet). Le verdict affiché reste celui du moteur |
| Occupation d'une squad | Charge portée ÷ capacité nominale, sur les trimestres de la fenêtre où la squad existe (moyenne de la fenêtre de 24 mois) ; **pic** : la plus forte charge sur le nominal d'un trimestre (au-delà de 100 %, la squad est en extension). La phrase « squad pleine » s'appuie sur le pic |
| Relais | Dépendance de lot (`dependances.liens` de la planification) dont les deux lots sont portés par deux squads différentes : étiquette « relais ← lot » sur le lot qui attend |
| Roadmap : un portefeuille sans scénario | **Dates souhaitées** (même composition que la roadmap) : besoin estimé, squads « proposées » (RG-CAP-04), annoncé par une phrase calculée |
| Courbe | Ce que rend `VueCapacite` : besoin, nominal utilisé, extension, capacité engagée inoccupée, hors capacité (besoin au-delà de l'étendue), plafond = **capacité étendue** (`squads × effectif étendu`), unité : **personnes** (profils du gabarit). Écart à la maquette : celle-ci compte en dev seuls et trace « squads × 5 » ; le moteur de L5-E01 compte les personnes du gabarit (spec : « 5 personnes → 220 j/h, 7 → 310 j/h ») |
| Phrases | Un code et des paramètres rendus par le serveur (`InsightCapacite`) : l'écran (vue-i18n) et le service de rendu (libellés Python) composent le texte. Aucune IA |
| Export pptx | `VUES_EXPORTABLES` gagne `capacitaire` **seulement si l'extension est active** (sinon la vue est inconnue : erreur de validation, rien n'est calculé ni envoyé). `DonneesRoadmap.capacite` (faits de `calculerCapacitaireRoadmap`, mêmes chiffres que l'écran) est ajouté au port `RenduDocuments` ; le service Python (`DemandeRoadmap.capacite`, validé : la vue et ses faits vont ensemble) dessine une 3e diapositive : règles, résumé, courbe en formes natives par portefeuille, squads, lecture, bande transverse |
| Front | `useExtensions().active('capacite')` gouverne l'offre de la vue (`VUES_OFFERTES` de `planification.vue`, `BarreComposition` de la roadmap) et sa lecture dans l'URL ; les requêtes de capacité ne partent que vue ouverte. `InterrupteurVue` prend un libellé par vue d'extension (`libelles`) : les espaces de noms `planification` et `roadmap` des libellés restent **sans mot de capacité** (testé) ; les libellés vivent dans `capacite.*` |
| Sécurité | Deux nouveaux use cases dans `PERMISSIONS` (lecture, tout rôle reconnu), `controle-acces.test.ts`, `composition.ts` ; `exigerCapacite` en tête ; entrées validées par zod (`strictObject`) ; aucune écriture ; le front reste lecture seule |

## Critères de sortie

- [x] L4-E04-F03 : une ligne par squad avec occupation, relais, ligne « hors capacité », bascule compacte/détaillée, bandeau (verdict, propositions, coût), lecture du scénario, bande transverse ; absente sans extension
- [x] L4-E09-F03 : une bande par portefeuille (besoin, nominal utilisé, extension, inoccupé, hors capacité, plafond), barres de squads (engagement minimum puis libérable, « proposée »), bandeau des règles et résumé, lecture, bande transverse ; absente sans extension
- [x] L4-E09-F04 : 3e diapositive pptx capacitaire (extension active seulement)
- [x] Pièce transverse de L4-E10 : la bande « Ressources transverses » est livrée dans les deux vues (voir « Pièce transverse de L4-E10 » ci-dessous)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent ; pytest du service de rendu vert ; audit « fusion possible »

## Pièce transverse de L4-E10 : intégrée

La charge transverse de L4-E10 (attendu `charge_transverse` de porte, complexité validée, portes A et B) alimente déjà `lireTransverse` (L5-E01-F06). Elle s'intègre naturellement aux deux vues, car la spec dit qu'« une bande « Ressources transverses » s'ajoute aux vues capacitaires de la planification et de la roadmap » : **livrée**. Côté roadmap, les équipes étant communes aux portefeuilles, la bande additionne le besoin des initiatives de toute la composition affichée. **Non fait** (hors périmètre, inchangé) : l'attendu de porte `charge_transverse` de L4-E10-F02 reste un attendu déclaratif (il ne se déduit pas du calcul : la spec en fait une saisie).

## Hypothèses prises

1. Un lot est porté par une seule squad ; la fragmentation peut classer « hors capacité » un lot que le verdict agrégé ferait rentrer (la cause est dite).
2. Ordre de remplissage : nominal avant extension, squad de l'initiative d'abord ; ordre de priorité de la spec (P1 classées d'abord). Les squads « proposées » par le calcul (nouvelles squads) ne reçoivent pas de lots dans la vue par squad ; elles figurent dans la roadmap (« X1 · proposée par le calcul »).
3. Plafond = capacité étendue (voir ci-dessus) ; unité = personnes.
4. Une squad d'enveloppe prêtée à un autre portefeuille se retranche de la **dernière** squad de l'enveloppe.
5. Occupation affichée = moyenne sur la fenêtre de 24 mois (nominal) ; le pic est dans l'infobulle.
6. La roadmap capacitaire n'offre ni filtres (origine, maturité, priorité) ni regroupement : sans objet sur la courbe ; l'unité n'est pas paramétrable.
7. Montants affichés en euros (`Intl`, devise du formateur du front) : prospectif.
8. Coût de la bande de planification = coût total du scénario (`VueCapacite.cout.total`).

## Bilan

- **Livré** : L4-E04-F03 (vue par squad), L4-E09-F03 (vue agrégée) et sa diapositive pptx (complément de L4-E09-F04), bande « Ressources transverses » dans les deux vues. `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent (4 191 tests, contre 4 114 au départ ; 0 violation de dépendance) ; pytest du service de rendu : 42 tests verts (38 au départ).
- **Reporté / non fait** : vue par projet de la roadmap (maquette 09 « à revoir ») ; squads « proposées par le calcul » comme lignes porteuses de lots dans la vue par squad ; lot porté par plusieurs squads ; attendu de porte `charge_transverse` (reste déclaratif) ; regroupement et unité paramétrables de la roadmap ; édition du paramétrage à l'écran (inchangé).
- **Écarts aux maquettes** : plafond = capacité étendue en personnes (la maquette 09 compte en dev et trace « squads × 5 ») ; occupation moyennée sur 24 mois (maquette 04 : 88 %, 100 %) ; pas de bouton propre à la vue dans l'en-tête (ceux de F01) ; densité et couleurs par variables de thème, pas au pixel.
- **Audit** (relecture par l'auteur, rôle `audit`, un passage) : rôle contrôlé en première ligne de chaque use case (`PERMISSIONS`, `controle-acces.test.ts` : 26 actions de capacité), extension exigée avant tout calcul, entrées en `strictObject`, aucune écriture, aucun `any` ni `!` ajouté dans domaine et application, calculs purs et déterministes testés (propriétés : conservation, ordre sans effet), aucune IA, aucun texte ni couleur en dur (clés i18n, variables de thème), espaces de noms `planification` et `roadmap` sans mot de capacité (test existant), service Python : modèles bornés, la vue et ses faits vont ensemble. Corrigé pendant l'audit : (a) les classes `.engagement` et `.libre` de la légende héritaient du style des barres (une barre bleue traversait la page) ; (b) débord horizontal à 390 px (grille de la bande transverse sans `minmax(0, 1fr)`, `sr-only` hors du conteneur défilant) ; (c) étiquettes de squad sur deux lignes qui se chevauchaient ; (d) un lot de plus de 7 personnes (extension) est toujours « hors capacité » même s'il pèse peu face au total : la cause « fragmentation » ou « capacité » est dite en vue détaillée. Verdict : **fusion possible**.
- **Vérification réelle** : écrans lancés dans Chrome headless (CDP) sur une page isolée Vite montant les vraies pages `planification.vue` et `roadmap.vue`, branchées sur l'**API réelle en mémoire** (données fictives de deux portefeuilles, squads du scénario, prêt de squad, deux équipes transverses), à 1 440 px et 390 px : vue par squad (relais, hors capacité, squads proposée et empruntée, hachures) et vue roadmap (courbes, plafonds, barres de squads, lecture, bande transverse), sans débord horizontal ; extension inactive côté front (`ext=architecture`) : deux vues seulement, aucun mot de capacité, même avec `?vue=capacitaire`. Diapositive pptx : produite par le service réel (pytest) puis rendue par LibreOffice et relue visuellement.
- **Non vérifié** : stack complète (Nuxt, BFF, API, IdP) ; export pptx réel de bout en bout depuis le navigateur (le service est exercé par pytest et l'API par `RenduFactice`) ; ouverture dans PowerPoint (rendu LibreOffice seulement) ; capture Playwright comparée pixel à pixel aux maquettes (comparaison visuelle à la main) ; interactions à la souris ; gabarit pptx d'un vrai client ; référentiel volumineux (la vue par squad rejoue `lirePlanification` : coût non mesuré) ; Docker.
- **Hypothèses importantes** : voir ci-dessus (une squad par lot, nominal avant extension, prêt retranché de la dernière squad, occupation sur la fenêtre).
