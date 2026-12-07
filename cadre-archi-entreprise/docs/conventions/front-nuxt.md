# Front Nuxt / Vue

## Principes

- **Fidèle aux maquettes** (`docs/maquettes/`) : c'est une exigence du MVP. Soigner aussi les états vides, les chargements et les erreurs.
- Nuxt 3, Vue 3, Composition API, `<script setup lang="ts">`, TypeScript strict.
- Le front est un **client de l'API via le BFF** (routes serveur Nuxt). Aucun appel direct du navigateur à l'API.
- Pas de logique métier dans le front : il affiche et appelle des use cases.

## Structure

```
packages/front/
  server/              BFF : session, OIDC, proxy vers l'API, CSRF
  components/
    socle/             AppMenu, AppTopbar, Pill, IdLink, Onglets, Carte, Tableau, EtatVide, Historique
    fiches/            sections de fiche génériques (liens, commentaires, pièces jointes)
    <rubrique>/        composants propres à une rubrique
  pages/               une page par écran de la spec (flash, revues, initiatives…)
  composables/         useApi, useEnvoi, useObjet, useListe, useI18nStatut
  locales/fr/          fichiers de langue (un par rubrique)
  assets/themes/       clair.css (défaut), ardoise.css, sombre.css, chaud.css
```

## Règles

- **Aucun texte en dur** : tout passe par vue-i18n (`t('initiative.statut.en_instruction')`). Les statuts et énumérations sont traduits à l'affichage à partir des codes neutres.
- Dates et nombres formatés par `Intl` selon la langue.
- **Composants partagés d'abord** : une pastille de statut, un lien d'ID, un tableau, une fiche s'écrivent une fois dans `components/socle/`.
- Toute mention d'un ID (`INI-009`) est rendue par `<IdLink>` et mène à sa fiche.
- **Thèmes par variables CSS** (`--couleur-accent`, `--fond`, `--texte`…). Aucune couleur en dur dans les composants. Les couleurs de statut sont identiques dans tous les thèmes.
- **Configuration d'affichage par type** : les sections de fiche (quels liens, quel ordre, quels attributs) viennent d'une configuration, pas d'un écran codé à la main par relation.
- Formulaires générés ou guidés par les schémas JSON dérivés de zod ; validation côté serveur dans tous les cas.
- Contenu markdown : rendu assaini uniquement (voir `securite.md`), jamais de `v-html` brut.
- Accessibilité : contrastes AA, navigation au clavier, libellés sur les contrôles.

## Saisie et affichage des objets liés (E12)

- **Un champ qui désigne un objet du référentiel est une recherche libre à autocomplétion** (`ReferenceRecherche`) : on tape un morceau d'ID ou de libellé, des suggestions « ID · libellé · statut » apparaissent, on en retient une. Jamais un ID à taper de mémoire, jamais une liste déroulante fermée. Le champ ne propose que les types attendus ; la valeur envoyée est l'ID.
- **On n'affiche pas un ID seul quand son libellé est connu** : « INI-006 · Référentiel client unique » (`IdLink` avec `titre`). Le libellé vient de la donnée de l'écran, jamais d'une requête par cellule.
- **Le champ montré est celui que l'utilisateur connaît** : une revue se retrouve par sa date, pas par son identifiant.
- **Modifier = les mêmes champs, en édition.** Ce qui est modifiable est décrit une seule fois, par type, côté serveur (liste blanche) ; le formulaire en dérive. Ne sont jamais modifiables : ID, type, auteur et dates, historique, liens, statut.
- Un test interdit tout retour d'un champ « ID à taper » pour un objet existant dans la configuration des formulaires.

## Listes de liens d'une fiche (E12)

- **Une liste de liens sortants se gère sur place** : « Ajouter » (cible par `ReferenceRecherche`, attributs du lien dans le même dialogue) et « Retirer » par ligne. Le serveur annonce ce qui est gérable (`liensGerables`) ; le front n'affiche les boutons que pour ces listes, le serveur revalide. Les liens à effet de bord gardent leur action dédiée.
- Ajouter un type de lien gérable = une entrée dans `LIENS_GERABLES` (domaine) et ses attributs dans `utils/liens.ts` ; un test vérifie les textes.

## Composants communs des listes et des pastilles (E12)

Une liste d'objets, un ajout, un statut : **un seul composant chacun**, piloté par configuration. On n'en recode pas un par écran.

| Besoin | Composant | Configuré par |
| --- | --- | --- |
| Une liste avec « + » et gestes par ligne | `ListeGeree` (carte + `Tableau` + `BoutonPlus` + recherche) | `ajout` (absent = lecture seule), `colonnes`, slots `cell-*` et `gestes` |
| Chercher l'objet à ajouter | `RechercheObjet` (écran ouvert par tout « + », résultats visibles) | types, statuts, `pour`, `multiple` |
| Les listes de liens d'une fiche | `SectionLiens` (sur `ListeGeree`) | `utils/fiches/configuration.ts`, `LIENS_GERABLES` (serveur), `utils/liens.ts` |
| Un statut ou une valeur énumérée cliquable | `PastilleEditable` ← `MenuStatut`, `PastilleChamp`, `CelluleLien` | `statutsAtteignables` / `modifiable` annoncés par le serveur |
| Une cellule de tableau modifiable | `CelluleChamp` (choix : pastille ; texte, nombre, date : saisie sur place) | `modifiable` de la ligne, descripteurs de `utils/edition.ts` |
| Une cellule de tableau numérique du budget (k€, %, ETP, j/h) | `ChampSaisie` (socle) dans un slot de `Tableau` (`aligne`, `dense`, `classeLigne`) | écart connu : `CelluleChamp` ne gère ni le séparateur de milliers ni le repli grisé « valeur reprise », d'où `ChampSaisie` pour l'extension Budget ; à fusionner dans `CelluleChamp` au prochain lot |
| Un formulaire de commande | `FormulaireCommande` | `ActionConfig` (`utils/actions.ts`) |
| Un appel à l'API et son erreur | `useEnvoi()` (états `envoi` et `erreur`, `executer`, `dire`, `traduire`) + `MessageErreur` | l'erreur est traduite une seule fois : détail connu (`erreur.detail.<x>`), code (`erreur.<code>`), sinon `erreur.generique` |

Règles : un « + » n'apparaît que si l'utilisateur peut ajouter (le serveur l'annonce) ; toute pastille de statut ou de valeur est une `PastilleEditable` — modifiable si le serveur le dit, simple pastille sinon ; aucune liste n'a son propre bouton « Ajouter » ni son propre champ de recherche.

## Saisie de texte et dépôt de fichiers (E12)

- **Une zone de texte occupe la largeur de son conteneur**, grandit avec le contenu (bornée, puis défile) et reste redimensionnable en hauteur ; `Ctrl/Cmd+Entrée` envoie un commentaire. La hauteur se règle par le CSSOM, jamais par un attribut `style` en ligne (CSP).
- **Jamais l'`<input type="file">` natif brut** : on utilise `ZoneDepot` (glisser-déposer ou « parcourir »). L'`input` reste dans le DOM, masqué visuellement, pour garder le clavier et le focus. Le type est vérifié tout de suite, le serveur reste l'autorité sur le type et la taille.
- **Une personne se montre par son avatar** (initiales) à côté de son nom.

## Campagne budgétaire : tableau étendu, infobulle, cadre commun (UX-E04-F05, F08)

- **`Tableau`** accepte `groupes` (première ligne d'en-tête : `{ libelle, colonnes }`), `triExterne` (tri piloté par l'appelant : le tableau ne trie ni ne filtre, affiche la flèche reçue et annonce `trier`) et le slot `entete-<cle>` (contenu libre d'un en-tête : case « tout sélectionner »). Ajouts additifs : sans eux, rendu inchangé. Une ligne synthétique (flottaison, en-tête de bloc) s'écrit par `etendue` et `classeLigne`.
- **`Infobulle`** : bulle `role="tooltip"` au survol et au focus, fermée par Échap ; contenu structuré (titre, lignes libellé / valeur, liste) déjà traduit par l'appelant, jamais de HTML injecté. `focalisable: false` quand la cible est un bouton. Aucun `title` natif pour un contenu structuré.
- **`InterrupteurChoix`** : segments radio génériques (un segment `desactive` reste affiché et dit pourquoi). `InterrupteurVue` reste propre à « liste / portefeuilles ».
- **Cadre commun** : `VUES_CAMPAGNE` (`utils/campagne.ts`) décrit les vues et leur état (`livree`). `BandeauCampagne`, `CapaciteBandeau`, `useBandeauCampagne` et le cookie `cadre_bandeau` sont retirés au lot L11 (code mort depuis F17).
- **Grille d'arbitrage (F05)** : retirée au lot L10, remplacée par l'étape Arbitrer (`GrilleCampagne`, section suivante). Restent les gestes d'une ligne (`useGrilleGestes`, `gestesDeLigne` côté serveur) et les types de ligne de `utils/grille.ts` (`LigneGrilleApi`, `PrioriteGrille`, `ResultatArbitrageApi`), partagés par la fiche d'arbitrage, la grille de campagne et le lissage. Aucun composant au-delà de 250 lignes.
- **Étaler, réduire, fiche commune (UX-E04-F06, F07)** : la case Build de la grille est un `ChampSaisie` en k€ quand le serveur annonce `modifiable.etalement` ; le crayon du coût total (`modifiable.ajustement`), l'ID et la loupe ouvrent la **fiche d'arbitrage** (`FicheArbitrage` : `Dialogue` en `tiroir` avec la prop `voile`, c'est-à-dire modal, fermé par ✕, Échap ou clic sur le voile), onglets Arbitrer, Détail (`OngletDetail` : résumé des montants, durée, lots et lien vers l'onglet Budget de la fiche complète) et Ajuster (revue du reste à faire depuis F20, `OngletResteAFaire` ; l'ajustement du coût total L6, `AjusterCout`, est dans l'onglet Budget de la fiche complète ; `?onglet=reduire` reste un alias d'Ajuster). Une seule instance, montée par `pages/arbitrage.vue` ; `useFicheArbitrage` en tient l'état dans l'URL (`?fiche=&onglet=`). Les gestes sont ceux de la grille (`useGrilleGestes`, `LigneGeste`) ; l'impact d'une réduction vient de `previsualiserArbitrage`, le front n'affiche que ce que le serveur rend (montants, refus, droits).
- Variables de thème : `--grille-reliquat`, `--grille-entete-fond|texte|discret|ko|ok|bordure` (en-tête de portefeuille, contrastes ≥ 4,5:1 vérifiés par `contraste-grille.test.ts`), `--bandeau-fond`, définies dans les quatre thèmes (garde de parité). `--grille-flottaison`, `--grille-provisoire`, `--grille-modifiee`, `--grille-selection` et `--bandeau-alerte` ne servaient qu'à la grille F05 retirée.

## Tests front

- Composants du socle : tests unitaires (Vitest + Vue Test Utils).
- Parcours clés en Playwright : se connecter, ouvrir une initiative, rédiger un ADR, l'inscrire en revue, saisir l'issue.
- Capture d'écran Playwright des écrans principaux, comparée aux maquettes lors de l'audit.

## Roadmap de campagne et passage d'exercice (UX-E04-F09, F10)

- `PisteTrimestres` (`components/roadmap`) : piste commune à `/roadmap` et à la vue Simplifiée de la campagne (colonnes, bandes, rangées, slots `bande`, `vide`). La vue Simplifiée pose une rangée par bloc (`rangerBlocs` retiré en L11).
- `BarresEmpilees` (socle) : histogramme SVG sans `style` en ligne, `Infobulle` par segment, tableau équivalent pour l'accessibilité. Variables de thème `--graphe-run`, `-reliquat`, `-capacite`, `-moyenne`, `-repere`, `-alerte`, `-axe`, définies dans les quatre thèmes.
- Les trois vues (`CampagneSimplifiee`, `CampagneBudget`, `CampagneCapacitaire`) sont montées par `pages/arbitrage.vue`; la vue Capacitaire n'existe qu'avec l'extension Capacité. Le front ne somme rien : il affiche les séries et les infobulles du serveur. Le lissage (`LissageCampagne`) est un `Dialogue` : proposition affichée, jamais stockée, application par un geste.
- **Barres et infobulles par portefeuille (L6)** : le domaine calcule segments, légende et infobulle de chaque trimestre (`budget-roadmap-infobulle.ts`, arrondi hiérarchique au plus fort reste) ; le front les affiche tels quels. `BarresEmpilees` : segment `hachure` (rectangle teinté + voile `MotifHachure variante="voile"`, `--graphe-hachure`), `groupe` (tableau équivalent regroupé par portefeuille), prop `legende`. `InfobulleTrimestre` (`components/budget/roadmap`) est l'infobulle commune des vues Budget et Capacitaire. Dans ces deux vues, elle est rendue dans un **panneau fixe à droite du graphique** (maquette L6), sous le graphique en largeur étroite : `BarresEmpilees` prop `detail="panneau"` (région nommée `aria-live="polite"`, dernier trimestre de l'exercice par défaut, suit le survol et le focus ; `BarresEmpileesDetail`, `BarresEmpileesColonne` en sont les sous-composants). Sans cette prop, la bulle flottante reste inchangée. La teinte d'un portefeuille est le rang dans l'exercice (`teinteDeRang` du domaine = `teintePortefeuille` du front, tables identiques testées des deux côtés).
- **`Accordeon`** (socle, L6) : en-tête (titre, compteur, résumé, ton `neutre` ou `alerte`) et volet `inert` fermé ; `FiltresAccordeon` en est une enveloppe. Les alertes « pas de compensation » de la vue Capacitaire y sont rangées, ouvertes à chaque ouverture de la vue. Texte sur fond de statut : `--couleur-sur-statut`.
- `PassageExercice` (`components/budget`) : dialogue de la page Budget, aperçu serveur puis `ouvrirExerciceSuivant` (une commande, idempotente).

## Snapshots sans restauration (RV33, lot L7)

- L'onglet Snapshots ne propose plus que Comparer et Acter (`SnapshotsExercice`) ; `DialogueRestauration` est supprimé. Un ancien snapshot « avant restauration » reste listé avec sa pastille « auto », et l'historique regroupe toujours les anciennes écritures `restaurerSnapshot`.
- En L7, les campagnes de période n'avaient pas encore d'écran (F16 en L9, ci-dessous ; F17 à F20 à venir) : seuls les textes des nouveaux codes d'erreur, des actions et des champs d'historique sont posés.

## Calculs de période et reste à faire (lot L8)

- Aucun écran en L8. Les vues Budget et Capacitaire reçoivent des champs en plus (`reperes`, `arrondi`, `chargeArrondie`) et ne s'en servent pas encore : la vue Capacitaire continue d'afficher le besoin au centième (barres, infobulle) jusqu'à F18 ; seuls `depasse` (séries et pools) et la surcharge des alertes « pas de compensation » suivent désormais l'arrondi au demi-ETP. Le front n'arrondit rien lui-même.
- Textes posés : action `reviserResteAFaire` et champ `resteAFaire` de l'historique, détails d'erreur `reste_a_faire_revu`, `montant_invalide`, `duree_invalide`, `campagne_hors_portefeuille`, `campagne_hors_exercice`.

## Écran « Exercice et campagnes » (UX-E04-F16, lot L9)

- Premier onglet de la page Budget, ouvert par défaut : `ExerciceCampagnes` (`components/budget/exercice/`) lit `GET /budget/exercices/:id/syntheses-campagnes` et se relit à chaque nouvelle empreinte de l'exercice ; sous-composants `CartoucheCampagnes`, `FriseCampagnes`, `TableauCampagnes`, `CarteAtterrissage` (+ `GrapheAtterrissage`), `TableauPortefeuillesExercice`, `DialogueOuvrirCampagne`, chacun sous 250 lignes.
- Le serveur rend bases (figées pour une campagne clôturée ; par portefeuille, prévues comprises), retenus, écarts et leur part (`ecartPart`), atterrissage, périodes « prévues » (`aOuvrir`), lecture par portefeuille (avec sa `periode`), `dernierTraite`, l'ordre des lignes (`ordre`) et, dans les compléments de l'exercice, `chargesFixes` et `disponibleParMois` ; `utils/exercice-campagnes.ts` ne fait que suivre cet ordre, placer la frise (classes `debut-N` / `duree-N`, jamais de `style`) et la géométrie du graphe (retenu en trait plein jusqu'à la fin du trimestre traité le plus avancé, projection en pointillé au-delà).
- Le dialogue d'ouverture ne calcule rien : `GET .../apercu-ouverture?nature=&debut=&duree=&portefeuilles=` rend les portefeuilles proposés (pré-cochés), la base et le conflit ; « Ouvrir la campagne » est désactivé tant qu'un conflit est annoncé. Composants du socle : `Tableau` (tri ; `triExterne` pour garder les lignes fixes en bas), `Dialogue`, `InterrupteurChoix`, `Infobulle` (gestes désactivés « Clôturer », « Voir la clôture » jusqu'à F19), `Carte`, `Pill`.
- `useFormatBudget` gagne `ecartK` (« +150 », « −400 », « — ») et `partSignee` (formate en % signé une part rendue par le serveur ; le front ne divise rien).
- Accessibilité : la frise a un équivalent textuel masqué (base par portefeuille), la grille visuelle est `aria-hidden` ; le SVG d'atterrissage est décrit (`aria-describedby`) par le détail du calcul, qui nomme le dernier trimestre traité.

## Étape « Arbitrer » et fiche latérale (UX-E04-F17, F20, lot L10)

- **Exercice par défaut (décision du porteur, 7 décembre 2026)** : sélecteur d'exercice sur Budget et Arbitrage ; sans `?exercice=`, l'exercice ouvert est celui que le serveur désigne (`campagneParDefaut` de `GET /budget/exercices` : le plus récent ouvert qui a une campagne en cours). Le front ne calcule aucun exercice par défaut (Budget, Arbitrage, chiffrage de la fiche initiative) ; Budget inscrit l'exercice choisi dans l'URL.
- `pages/arbitrage.vue` : en-tête (fil et titre « Campagne T1 2027 », mois de la période nommés par `Intl` depuis ses trimestres ; `BasculeEdition`), `EtapesCampagne` (« 3 · Clôturer » désactivée jusqu'à F19 ; « en fin d'exercice » dans l'annuelle tant qu'une période est ouverte, `bandeau.clotureEnFinExercice` rendu par le serveur), puis `SelecteursCampagne` (`SelecteurExercice` dès qu'il y a plusieurs exercices, puis `SelecteurCampagne`), puis l'étape ; l'en-tête est `EnteteArbitrage`. Changer d'exercice recharge ses campagnes, remet `?campagne=` à son défaut et ferme la fiche. `?vue=grille` est l'étape Arbitrer ; les vues Roadmap sont l'étape Planifier, qui garde le cadre F08 (`BarreVue` réduite aux sous-vues, `BarreCampagne`, `BandeauCampagne`) jusqu'à F18. `?campagne=` porte la campagne ; `useCampagneCourante` lit les synthèses, la synthèse et la grille de la campagne et jette une réponse périmée.
- Étape Arbitrer (`components/budget/campagne/`) : `BandeauCampagnePeriode` (`GET /budget/campagnes/:id/synthese`), `SansBudgetCampagne`, **`GrilleCampagne`, vue de l'étape et composant à part entière** (UX-E08 y ajoutera « Coût × valeur »), `GrilleCampagneCellule`, `GrilleCampagneRepere`. Le serveur groupe, trie, cumule et place la ligne de base ; `utils/grille-campagne.ts` range (`lignesCampagne`) et porte les critères (`affichage`, `tri`). La case est une commande existante (`useChoixCampagne`).
- Fiche latérale : cases Retenue / Projetée (`FicheCasesCampagne`), stylo propre à la fiche, onglet Ajuster = revue du reste à faire (`OngletResteAFaire`, aperçu serveur, enregistrement par un bouton) ; l'ajustement du coût total (L6, `AjusterCout`) passe dans l'onglet Budget de la fiche complète (`AjustementInitiative`). Fiche initiative : `TableauSousEnveloppes` (colonne « années précédentes » seulement si non nulle).
- Variables de thème : `--grille-base`, `--grille-au-dela`, `--grille-au-dela-trait`, `--grille-atterrissage` (rouge : la seule ligne « Disponible… » finale), `--grille-dedans`, `--grille-depasse` (ocre : atterrissage et écart qui dépassent), `--grille-groupe-*` (teintes des intitulés de groupe, RV4), `--bandeau-depasse-fond`, `--bandeau-dedans-fond`, définies dans les quatre thèmes ; contrastes vérifiés par `contraste-grille.test.ts`. Portefeuille : un point coloré (`teintePortefeuille`) suivi du nom. Priorité et démarrage restent des `PastilleValeur`, grisées hors édition (RG-VAR-08).
- Ancienne grille F05 retirée en L10 : composants `GrilleArbitrage`, `GrilleOutils`, `GrilleActions`, `GrilleEntetePortefeuille`, `GrilleCellules*`, `useSelectionGrille`, `grille-teintes.css`, requête `lireGrilleArbitrage` et route `GET /budget/exercices/:id/grille`. Gardés : `gestesDeLigne`, `AffichageGrille`, `AlerteLigne`, `arbitrerInitiatives` et les types de `utils/grille.ts`.
- Petits calculs rendus par le serveur : liste des durées et leur écart (`apercu.durees`, depuis `dureeMax`), `inchange` / `hausse` de la revue du reste à faire, `arbitrage.ajuste` (carte d'ajustement visible en lecture). Signes, parenthèses et séparateurs « · » passent par l'i18n (`budget.symbole.point`, `budget.symbole.suite`).

## Notation des applications (UX-E10-L4 : F08, F09)

- `components/notation/` : onglet Notation de la fiche application (`?onglet=notation`, `OngletNotation`) et sa synthèse dans l'onglet Synthèse (`SyntheseNotation`) ; page `/notation` (« Noter le parc », `TableauParc`, `CelluleNote`) ; carte TIME en bulles sur `/applications` (`CarteTime`, `CarteTimeSvg`, `LegendeCarteTime`, `TableauCarteTime` équivalent, `PanneauxCarteTime`), bascule Carte / Liste (`?vue=liste`). `MatriceTime.vue` et `utils/time.ts` sont retirés.
- Partagés : `PastilleProvenance` (saisi, importé, assistant, calcul ; auteur et date en infobulle), `ChoixNiveau` (cartes radio, « — non renseigné »), `BoutonGeste` (geste annoncé par le serveur : désactivé avec sa raison `role` ou `a_venir`).
- Le brouillon de l'onglet est local (`useNotationBrouillon`) : chaque changement relance `GET applications/:id/notation/apercu` (dernier appel gagnant) ; « Enregistrer » est désactivé tant que l'aperçu n'est pas à jour (`apercuAJour`), attend l'aperçu en cours, envoie la seule commande `noterApplication` puis relit la fiche, même en cas d'échec. Le front ne calcule ni note, ni TIME, ni priorité, ni position : `utils/carte-time.ts` ne fait que la géométrie (notes → coordonnées, rang, place de l'étiquette).
- Variables de thème `--provenance-{saisi,importe,assistant,calcul}-{fond,texte}`, `--carte-time-{migrate,invest,eliminate,tolerate}`, `--carte-time-basse`, `--carte-time-sans-objet`, définies dans les quatre thèmes.
- Signaux « à revoir » : textes composés par `useSignalRevue` (`texteSignal`) depuis `SignalEcran` (`objet`, `fin`, `dansMois` rendus par le serveur), pluriels vue-i18n. Technologies ajoutables annoncées par le serveur (`ajoutables`), recherchées par `RechercheObjet` (prop additive `choixEnPlace`, slot par défaut et slot `actions`) ; chaque technologie est un `IdLink` vers sa fiche (configuration générique `technologie`).
- `pages/fiches/[id].vue` : onglet choisi par l'URL et onglets propres au type dans `utils/fiches/onglets.ts`, synthèse dans `SyntheseFiche`. Barre du haut : `definirEcran({ sousTitre })` (compteurs de la carte TIME). Carte TIME à 390 px : SVG dans un conteneur défilant, bulles de la légende à l'échelle du dessin.

## Étapes « Planifier » et « Clôturer » (UX-E04-F18, F19, lot L11)

- `pages/arbitrage.vue` : `EnteteCampagne` (fil avec l'étape, titre, pastille d'état, `BarreVue` à l'étape Planifier), `EtapesCampagne` (les trois étapes actives ; `?vue=cloture` est l'étape Clôturer), `SelecteurCampagne`, `BandeauCampagnePeriode` commun, puis `EtapeArbitrer`, `EtapePlanifier` ou `EtapeCloturer`. Le cadre F08 (`SelecteurExercice`, `BarreCampagne`, `BandeauCampagne`, snapshot de travail) et `?portefeuille=` sont retirés de la page. Libellés de campagne : `useLibellesCampagne`.
- Planifier : les trois vues lisent la Roadmap **de la campagne** (`requeteCampagne`). Simplifiée : une rangée d'en-tête par bande puis une rangée par bloc ; Budget : repère par colonne (`reperes`), segment clair des projetées, `TableauBudgetTrimestres` ; Capacitaire : repère de capacité totale, `PanneauCapacite`, ETP arrondis (`EtpArrondi`, valeur au centième en texte masqué). L'infobulle (`ouvrable`) ouvre la fiche latérale. `BarresEmpilees` gagne `initiale`, `libelleRepere`, le repère par colonne et le segment `clair`.
- Clôturer (`components/budget/cloture/`) : `GET /budget/campagnes/:id/cloture` ; `ClotureBilan` (motif), `ClotureActe` (réunion par `planifierRevue`, `cloturerCampagne` ou `cloturerExercice`), `ClotureResteAFaire` (`reviserResteAFaire` par ligne), `ClotureEtApres`, `ClotureBilanExercice` (annuelle). Le front ne calcule ni bilan ni marge. Les liens « Clôturer » et « Voir la clôture » de F16 mènent à `?vue=cloture`.
- Variable de thème `--texte-attente`, définie dans les quatre thèmes. `--bloc-retenu-texte` et `--bloc-retenu-voile` (`#rrggbbaa`) : bloc retenu de la Simplifiée en plein, teinte du portefeuille sous le voile ; contrastes vérifiés par `contraste-grille.test.ts`.
- Audit L11 : le statut clos vient de la liste des exercices, la vue Capacitaire de l'extension Capacité (plus de `GET …/bandeau`) ; l'année suivante vient de `lecture.anneeSuivante` ; le lissage part avec `campagne` ; les projetées de l'annuelle ont leur colonne dans le tableau équivalent de `BarresEmpilees` ; `.ligne.total > *` dans `Tableau` (en-tête de ligne compris).

## Référentiel des technologies, évaluation d'architecture et seuils (UX-E10-L5 : F10, F11)

- `/technologies` (`components/technologies/`) : critères dans l'URL (`criteresDe`, `requeteEcran` ; `?tec=` ouvre le détail), catalogue en `Tableau` (`dense`, lignes de catégorie par `etendue` et `classeLigne`, `triExterne`), positions en `PastilleEditable` (`positionnerVersion`, libellés anglais), correction manuelle par version (`DialogueVersion`, « Revenir à la source »), synchronisation par `BoutonGeste`. Rubrique du menu après Applications, badge des technologies actives.
- `/evaluations/:id` (`components/evaluation/`) : deux pages (`?etape=graphe|regles`, `pageDeUrl` ; un graphe validé ouvre la seconde). `SchemaSvg` gagne la prop additive `traits` (classes `mode--<mode>` et `en-question` par lien, en pointillés : aucune variable de thème) ; la note sous l'aperçu en est l'équivalent textuel. Le graphe s'édite entier (`grapheAvec`, `cleLibre`) : le serveur revalide. Onglet Évaluations de la fiche application (`?onglet=evaluations`, `OngletEvaluations`) ; `lienFiche` mène un `EVA-` à sa page.
- Paramétrage, onglet Qualification (`?onglet=qualification`, `SeuilsNotation`) : aperçu serveur à chaque saisie (dernier appel gagnant), « Enregistrer » désactivé tant que l'aperçu n'est pas à jour ou refuse ; seules les clés modifiées partent ; un champ numérique reste un texte (`:value` + `@input`), le serveur valide.
- Extension Architecture inactive : le serveur annonce `gestes.creerNc: null` et `creations.nc: null` ; le front **masque** (jamais désactivé) tout ce qui parle de NC et prend des libellés neutres (« écarts »). La note d'architecture vient de la lecture de l'évaluation (`architecture`, geste `noterArchitecture`) ; aucun contrôle de rôle dans le front. Compteurs (points de l'ADR, sources, étape d'une évaluation, date de synchronisation d'une technologie, écart « n (+d) » des seuils) : rendus par le serveur. Séparateurs et parenthèses par l'i18n (`notation.symbole.point`, messages paramétrés, `i18n-t` quand un `IdLink` s'insère dans une phrase). Onglets propres à l'application : `OngletsApplication` (la page de la fiche ne grossit pas).
- Gestes : `BoutonGeste` partout (raisons `contradictions`, `graphe_valide`, `aucune_nc`, `adr_deja_redige`, `extension_inactive`, `a_venir`…). Données des tests front générées par `packages/application/tests/l5-fixtures.test.ts` (`-u` régénère) ; aides de montage communes dans `tests/socle/l5-commun.ts`.

## Valeur des initiatives (UX-E08-L2 : F03, F04)

- Onglet Valeur de la fiche initiative (`?onglet=valeur`, `components/valeur/` : `OngletValeur`, `AxesValeur`, `AttenduValeur`, `CalculValeur`) : quatre axes notés de 1 à 5 (boutons `aria-pressed`, « effacer »), natures et description libre, carte « Calculé » rendue par l'aperçu serveur (`GET objets/:id/valeur/apercu`, qui dit aussi `modifiable`). Brouillon local (`useValeurBrouillon`, même schéma que `useNotationBrouillon`) : « Enregistrer » envoie la seule commande `noterValeur`, puis la fiche se relit ; hors droit, lecture seule. La synthèse (`CarteValeur`) montre le niveau et « Noter → » ; la porte B montre « Valeur déclarée » (`DetailValeurDeclaree`, `ValidationVue.valeurDeclaree`) et « Compléter ».
- UX-E08-L3 : la porte B dit « Requise pour franchir la porte B » ; « Proposer la décision » (`ProposerPorte`) est un `BoutonGeste` qui suit le geste de l'issue choisie (`issuesProposables`, raison `valeur_non_declaree`) et n'apparaît que si le serveur annonce `proposer` (plus de `aRole` dans l'onglet Gouvernance). Écran de décision (séance et fiche) : « Décider » lit `GET objets/:id/decision/gestes` puis ouvre `FormulaireCommande` avec `ActionConfig.gestes` (`avecGestesDecision`, par valeur du champ `issue`) ; une valeur refusée remplace « Valider » par un `BoutonGeste` désactivé avec sa raison. Lecture en échec : formulaire sans gestes, le serveur refuse à l'envoi.
- Vue Coût × valeur de l'étape Arbitrer (`components/budget/campagne/` : `CoutValeurCampagne`, `CoutValeurSvg`, `CoutValeurTableau`) : l'interrupteur « Vue : Grille / Coût × valeur » est dans `EtapeArbitrer` ; `?presentation=cout_valeur` et `?portefeuille=` rejoignent les critères de la campagne (`CriteresCampagneApi`, jamais envoyés à la grille). Lit `GET /budget/campagnes/:id/cout-valeur`, se relit à chaque nouvelle grille ; un point (bouton focalisable posé par le CSSOM sur le dessin `aria-hidden`, avec son `Infobulle`) ouvre la fiche latérale, dont l'onglet Détail montre la valeur (`FicheArbitrageApi.valeur`). `utils/cout-valeur.ts` ne fait que la géométrie (échelle, graduations ; forme et teinte par rang du portefeuille dans l'exercice, `ordrePortefeuilles` rendu par le serveur et `teintePortefeuille`, stables d'une campagne à l'autre ; sans portefeuille, rond neutre). Tableau équivalent dans un `details`.
- Valeur sur 5 (niveau, moyenne des axes) **toujours au dixième** (« 3,0 », décision du 7 décembre 2026, UX-E08-L3) : format nommé `dixieme` de vue-i18n (`n(valeur, 'dixieme')`), jamais de concaténation, dans l'onglet Valeur, `CarteValeur`, la ligne de la porte B, la vue Coût × valeur (infobulles, tableau, seuil) et la fiche latérale ; les notes 1 à 5 d'un axe et les graduations de l'axe restent des entiers.
- `Infobulle` gagne `alignement` (`gauche` par défaut, `droite` pour une cible près du bord droit).
- Variables de thème `--cout-valeur-1` à `-6` (palette des portefeuilles, rangs 1, 3, 4, 5, 6 puis 2 ; sombre : `#338ced`, `#c98a1e`, `#1fa37a` pour les trois premières) et `--cout-valeur-quick-wins`, définies dans les quatre thèmes ; contrastes (≥ 3:1 sur la surface et la zone Quick wins) et alignement vérifiés par `contraste-grille.test.ts`.

## Assistant et import du parc (UX-E10-L6 : F12, F13, F14)

- Textes dans `locales/fr/assistant.json` (pluriels vue-i18n, séparateurs `assistant.symbole.*`). `PropositionAssistant` (une proposition : valeur, motif, citations en `Infobulle`, effet rendu par le serveur, Retenir / Rejeter), dans le slot de `ChampCritere`, sous la note d'architecture et sous la carte « Note d'architecture » de l'évaluation ; `BandeauAssistant` (onglet Notation : Demander, Tout retenir (n)) ; `BandeauVerdictsAssistant` (en-tête de la carte des règles) et `VerdictProposeAssistant` (colonne Statut : pastille du statut proposé, question ou explication, Retenir ou « Créer la NC », Rejeter), page 2 de l'évaluation, comptés et filtrés par le serveur (`affiche`, `compteursAffiches`). Libellés des sources composés par `useSourcesAssistant` depuis les descripteurs du serveur (jamais le nom d'un bloc). Synthèse de la fiche : `PropositionsSynthese` (effet rendu par le serveur).
- Parc : `GestesParc` (export, import, assistant pour les applications sans note) remplace les trois boutons de la page ; `DialogueImportNotation` (`ZoneDepot`, aperçu du serveur, cases à cocher, Appliquer) ; case ✓ de l'assistant dans `CelluleNote` (geste `parc.gestes.propositions`).
- Gestes et raisons (`assistant_inactif` en mode dégradé, `role`) viennent du serveur. Données des tests front : `packages/application/tests/assistant-fixtures.test.ts` (`-u` régénère).

## Collecte en masse par le chat (UX-E11-L1)

- Aucun composant nouveau : `CarteSynthese` affiche une collecte (comptes, issue et identifiant par ligne, erreurs par colonne même après application) ; « Modifier » n'apparaît que si le serveur annonce `modifiable`. `FichiersChat` accepte `.xlsx`.
- Textes : `chat.synthese.issue.*`, `chat.synthese.collecte.comptes`, `chat.synthese.avertissement.collecte_*` ; `fiche.type.portefeuille`.
- Écran Import : lien de gabarit `collecte`, avertissement `extension_inactive` dans `SignalAgent`.
- Données des tests front : `packages/application/tests/chat-collecte.test.ts` (`-u` régénère `tests/socle/collecte-fixtures.ts`).
- Écart connu : `CarteSynthese` dépasse 250 lignes (297 avant le lot, 312 après) ; à découper au prochain lot.

## Rattachement des technologies à endoflife.date (UX-E10-L7 : F15)

- `RechercheProduit` (proposition d'après le nom, résultats, « Vouliez-vous dire », case « Pas suivi », mode libre non vérifié) est utilisée par `DialogueTechnologie` (« Créer » désactivé tant qu'aucun choix) et `DialogueRattachement` (« Choisir… »). Le serveur rend tout (`GET technologies/produits?nom=&q=` : proposition, résultats, `connu`, `vouliezVousDire`) ; **une réponse n'est retenue que si sa recherche égale encore la saisie et le nom** (correction d'audit n° 1) ; nom et saisie bornés à 80 caractères (`MAX_RECHERCHE_PRODUIT`).
- `BlocRattachement` (carte de `/technologies`) : non rattachées et suivies à la main rendues par `technologies/ecran` ; un clic rattache à la proposition, y compris « non vérifiée » quand endoflife.date ne répond pas (décision du porteur) ; « Pas suivi », « Choisir… », « Annuler » (`rattacherTechnologie`, geste `rattacher` par `BoutonGeste`). Les lignes faites pendant la session sont gardées par le navigateur (`ligneApres`, écho de ce que le serveur a accepté) pour pouvoir être annulées. Séparateurs et parenthèses dans les messages i18n ou par `i18n-t`, jamais de « : » en dur (correction n° 2).
- Compteur « n non rattachées » de la page : bouton bascule (`aria-pressed`) qui pose `?rattachement=non_rattachee` ; le serveur filtre le catalogue (`LigneCatalogue.rattachement`), le front ne filtre rien. `rattachement=rattachee` élargit seulement la carte.
- La recherche de produit rend `retenu` (saisie normalisée par le serveur) : le front l'envoie sans la recalculer ; elle est anti-rebondée (250 ms). La carte dit « liste lue le … · N produits » (`liste.lueLe`, `liste.nombre`). Données des tests front : `packages/application/tests/l7-fixtures.test.ts` (`-u` régénère `tests/socle/l7-fixtures.ts`).
- Écarts à la maquette : les liens « Choisir… » et « Pas suivi » sont des boutons de geste ; aucune vérification visuelle en navigateur à ce jour.

## Menu sans Planification, Scénarios, Capacité (UX-E12-L3 : F05)

- Le menu n'a plus Planification, Scénarios ni Capacité, ni le groupe « Capacité » (`extension_capacite`) ; Priorisation est retirée par UX-E12-L4 (menu final : Flash, Roadmap, Initiatives, Adhérences, Décisions, Instances, Applications, Technologies, puis les extensions et la configuration). Les adresses `/planification`, `/scenarios`, `/capacite` et `/priorisation` sont supprimées **sans redirection** (404 de l'application). Les aides de géométrie de la piste des trimestres sont dans `utils/piste.ts` et la grille dans `components/roadmap/GrilleTemps.vue` ; l'étape Planifier de la campagne et l'onglet Planning de la fiche restent.

## Roadmap en lecture seule et onglet Lots (UX-E12-L2 : F03, F04)

- Page `roadmap.vue` : lecture seule, pilotée par l'URL (`vue` = `simple` | `detaillee` | `dependances` | `capacitaire`, `exercice` ou `annee`, `nonRetenues=1`) ; la dernière réponse l'emporte ; l'export pptx de la vision simple est le seul appel d'écriture (`commandes/exporterRoadmap`). Aucun filtre, insight, losange de porte, pastille d'état ni matrice des flux. Initiatives par portefeuille avec Budget, par priorité sans ; liste « À dater » pour les initiatives sans date.
- Composants `components/roadmap/` : `EnteteRoadmap`, `RoadmapLignes` (Simple et Détaillée sur `PisteTrimestres`), `RoadmapDependances` (métro SVG par lot) et `DependancesRoadmapTableau` (équivalent sur `Tableau`), `RoadmapCapacitaire` et `LotsParEquipe`, `LegendeRoadmap`, `ADaterRoadmap`, `TableauRoadmap`. Les placements, situations, badges, « à la suite » et alertes viennent du serveur ; le front ne dessine que la géométrie (`utils/roadmap.ts`).
- `CampagneCapacitaire` et `PanneauCapacite` gagnent la prop `lectureSeule` (ETP issus de Planifier, sans recalcul, aucun geste).
- Onglet Lots : `DemarrageLots` (démarrage de l'initiative, « + Lot »), `DatesLot` dans `CarteLot` (trimestre ou « à la suite », durée et équipe modifiables sur place via `modifierLot`, avertissement de croissance de la taille avant envoi), `ChampsDatesLot` (partagé avec `FormulaireLot`), `FriseLots`, `ConsolidationLots`, `PopupsLots`, `DependancesFormulaireLot`. Le trimestre effectif, `suiteDe`, les équipes suggérées et l'alerte non bloquante `lot_avant_demarrage` viennent du serveur.
- Onglet Planning : au repos, chaque lot est dessiné à la `periode` servie (`placementsServis`), un lot sans période est « à dater » et n'a pas de barre ; seul l'aperçu d'un tirage (décalage de l'initiative, redimensionnement d'un lot) est calculé côté client (`apercuPlacements`), puis la relecture du serveur fait foi. `sequenceLots` est retiré.


## Retrait de la Priorisation, priorité et taille WSJF (UX-E12-L4)

- `pages/priorisation.vue`, `TableauClassement` et leurs textes sont supprimés ; `utils/priorisation.ts` ne garde que priorité, notes et échelles WSJF. Plus aucun `rang` dans les types front (adhérences, fiche d'arbitrage, pastille de priorité). Le test `anciennes-adresses.test.ts` interdit tout lien vers une ancienne adresse et toute trace du classement.
- Priorité P1 à P3 dans le bandeau de la fiche initiative : `PastilleChamp` la rend modifiable quand `Fiche.modifiable` contient `priorite` (`pastilleModifiable`, commande `definirPriorite`), sans contrôle de rôle côté front.
- Onglet Valeur : la taille WSJF (1, 2, 3, 5, 8, effacer) est saisie dans `AxesValeur`, envoyée à l'aperçu et à `noterValeur` (`null` : effacée). « WSJF* » renvoie à sa traduction (`valeur.wsjf.*`), en pied de la carte « Calculé ».
- Flash : le lien de l'alerte de plafond P1 mène à `/arbitrage` ; le front n'affiche que les alertes reçues (sans Budget, le serveur n'en envoie pas).
