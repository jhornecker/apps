# UX-E04 · Campagne budgétaire (extension Capacité & Budget)

Arbitrer le budget d'un exercice : poser le cadre (enveloppes, charges fixes, capacités), chiffrer les demandes à grosse maille, les prioriser et les dater dans une grille, voir l'effet sur la roadmap, le budget par trimestre et la capacité interne, figer et restaurer des états de travail, acter les arbitrages au registre.

**Périmètre** : extension Budget (et Capacité pour la vue en ETP) ; un macro-chiffrage en K€ dans le cœur reste un point ouvert (spec § 0, § 10)  
**Branche** : `epic/UX-E04-campagne-budgetaire`, dérivée de `develop-cadre` (branche parallèle : UX-E02 et UX-E03 ne sont pas fusionnées, voir « Ce que l'epic remplace »)  
**Spec qui fait foi** : [`spec-campagne-budgetaire.md`](spec-campagne-budgetaire.md) (décisions du 4 décembre 2026), complétée par les décisions du porteur ci-dessous  
**Référence ergonomique** : prototype `docs/maquettes/campagne-budgetaire/cadre-proto/` (ouvrir `index.html`) : **maquette validée par le porteur le 4 décembre 2026** pour les écrans restants (F05 à F10). Son comportement fait référence ; son style n'est pas copié (composants du socle) ; captures dans `img/`  
**Ordre d'autorité** : décisions ci-dessous > spec > prototype > PNG  
**État** : réalisée, en attente de validation par le porteur. F01 à F04 livrées (lots L1 et L2) ; F05 à F10 développées, auditées, corrigées et fusionnées (lots L3 à L5, avec le bouton « Ouvrir un exercice » ; LLD `docs/lld/UX-E04-F05.md` à `F10.md`). Les points « À valider par le porteur » des LLD sont appliqués avec leur proposition par défaut, en attente d’arbitrage  
**Méthode** : pas d'ADR (décision du porteur) ; le prototype HTML tient lieu de maquette validée (4 décembre 2026) ; chaque choix structurant et chaque écart au prototype est écrit dans le LLD de la feature (« Décisions prises », « À valider par le porteur ») ; les ajouts de modèle sont décrits dans la feature concernée.

## Décisions du porteur (4 décembre 2026, après la spec)

| Sujet | Décision |
| --- | --- |
| Brouillon de roadmap | **Abandonné** (UX-E02 non fusionnée). On travaille en **mode édition** sur la version courante, avec des **snapshots** pour revenir en arrière (spec § 6) |
| Sous-enveloppes | Le coût d'une initiative se **découpe en sous-enveloppes**, chacune typée **capex ou opex** et **interne ou externe**, avec un libellé et un montant. Le coût total est leur somme. Sans découpage : **une sous-enveloppe par défaut, capex interne**. C'est ce qui clôt le débat capex / opex : la nature se porte là où elle est connue, sur chaque morceau |
| Run | Libre dans l'absolu ; règle retenue : **chaque projet porte son run nouveau pendant un an**, puis, à l'exercice suivant, ce run est **réintégré au global** comme paramètre (« run existant ») (spec § 9) |
| Étaler, réduire | S'appliquent **au coût total et à chaque sous-enveloppe, au prorata** ; les projets réaffinent ensuite leurs sous-enveloppes |
| Développeurs, squads | **Hors campagne** : on ne parle ni de développeurs ni de squads. La capacité se lit en **ETP** déduits des montants internes. L'opérationnalisation (squads, staffing, lots) viendra plus tard, au lancement de l'initiative |
| Capacité | Interne uniquement, par portefeuille, sans compensation entre portefeuilles ; l'externe ne consomme que son accompagnement (15 %) |
| Accompagnement | Tout montant externe (forfait) appelle **15 % d'accompagnement interne, ajouté** au coût de l'initiative et à sa charge interne (480 interne + 160 externe → +24 → 664 K€) |
| Run par portefeuille | Le **run existant est centralisé** (global). Le run d'un portefeuille est le **run nouveau de l'année** porté par ses projets : il se défalque de l'enveloppe du portefeuille, pas du run existant |
| Transferts d'enveloppe | Saisis dans les paramètres ; l'arbitrage est tracé (historique), sans écran dédié |

## Modèle

```
Exercice (« Budget 2027 »)
  enveloppe globale · enveloppes par portefeuille (optionnelles) · réserve non affectée (calculée)
  frais de structure · run existant (dont run induit de N-1) · reliquats engagés (part de l'exercice)
  TJ moyen interne global (surchargeable par portefeuille) · jours productifs par ETP et par an (200)
  capacité interne en ETP par portefeuille · pools transverses (% du build, capacité ETP)
  accompagnement de l'externe (15 %) · plafond de montée en charge (20 %) · coût d'intégration d'un ETP (20 j)
  disponible = enveloppe − structure − run existant − reliquats engagés

Initiative (champs ajoutés, omis du fichier tant qu'ils sont vides)
  sous_enveloppes: [{ libelle, montant, nature: capex|opex, source: interne|externe }]
  cout_total_demande · cout_total_alloue (= demandé, sauf réduction explicite, motif obligatoire)
  run: { annuel, debut, nature: licences|tma|hebergement|autre } (peut être négatif)
  demarrage (trimestre, ou à placer) · duree_trimestres · build_exercice (étalement) · report N+1 (calculé)
  statut budget : entrant roadmap | qualifiée | engagée | non retenue

Snapshot (= cliché) : enveloppes, montants, priorités d'un instant ; nommé ; officiel ou non ; acté ou non
```

- **Phasage** linéaire par trimestre depuis le démarrage (ou le trimestre souhaité tant que l'initiative n'est pas datée) ; la **part de l'exercice** en découle ; le reste part en **report N+1**.
- **Charge interne** (ETP) = part de l'exercice × (sous-enveloppes internes + accompagnement de 15 % des externes) ÷ TJ du portefeuille ÷ jours productifs par trimestre. Le run ne consomme pas de capacité build.
- **Charges transverses** = % par fonction × build **accompagnement compris** (décision du porteur, livrée en F02 ; le prototype prend interne + externe), imputées en structure : aucun € ajouté à l'initiative, seulement de la charge sur les pools transverses.

## Features

| Feature | Titre | Spec | État |
| --- | --- | --- | --- |
| UX-E04-F01 | Exercice et paramètres (enveloppes, charges fixes, TJ, capacités, transverses) | § 2 | fait (lot L1) |
| UX-E04-F02 | Modèle de montants : sous-enveloppes, coût total, run, phasage, part de l'exercice, report | § 3, § 9 | fait (lot L1) |
| UX-E04-F03 | Mode édition et historique par objet | § 6 | fait (lot L2) |
| UX-E04-F04 | Snapshots : prendre, comparer, restaurer, acter en décision | § 6 | fait (lot L2), purge des snapshots non implémentée |
| UX-E04-F05 | Grille d'arbitrage : colonnes, deux affichages, ordre, cumul et flottaison, sélection multiple, alertes | § 4 | réalisée, lot L3, auditée, en attente de validation |
| UX-E04-F06 | Étaler et réduire | § 4.3, § 4.4 | réalisée, lot L4, auditée, en attente de validation |
| UX-E04-F07 | Fiche initiative commune : Arbitrer, Détail, Réduire | § 5 | réalisée, lot L4, auditée, en attente de validation |
| UX-E04-F08 | Cadre commun des vues : barre de vue, bandeau en accordéon, infobulles | § 3 bis | réalisée, lot L3, auditée, en attente de validation |
| UX-E04-F09 | Roadmap pendant la campagne : simplifiée, budget, capacitaire en ETP, lissage | § 7, § 8 | réalisée, lot L5, auditée, en attente de validation |
| UX-E04-F10 | Passage d'exercice : engagé reconduit, run induit vers run existant | § 9 | réalisée, lot L5, auditée, en attente de validation |

F11 à F20 (campagnes de période, lots L7 à L11) : voir la section « Campagnes de période (revue du 6 décembre 2026) ».

### Lotissement

| Lot | Features | Pourquoi ensemble |
| --- | --- | --- |
| L1 | F01, F02 | Domaine et paramètres : le contrat commun, en séquence |
| L2 | F03, F04 | Écriture directe et retour arrière, avant tout écran qui modifie |
| L3 | F05, F08 (+ bouton « Ouvrir un exercice ») | La grille et le cadre commun qui la porte (barre de vue, bandeau, infobulles) ; 10 étapes séquentielles, après fusion de `lot/UX-E05-L3` (socle) |
| L4 | F06, F07 | Les deux gestes d'arbitrage et la fiche commune qui les porte ; 9 étapes |
| L5 | F09, F10 | Les trois vues Roadmap, le lissage et le passage d'exercice ; 14 étapes |
| L6 | Retours du porteur R1, R3, R4, R5 (F05, F06, F07, F09) | Corrections après essai : contraste de la grille, ajustement du coût total au prorata, barres et infobulles par portefeuille, alertes en accordéon ; 9 étapes, LLD `docs/lld/UX-E04-L6-retours.md`, maquette `docs/maquettes/campagne-budgetaire/l6/` validée le 6 décembre 2026 |

Lotissement revu le 4 décembre 2026 (décision du porteur : enchaîner les features restantes lot par lot). Un seul agent à la fois par branche de lot ; les étapes de chaque lot sont dans le § 11 du premier LLD du lot (F05, F06, F09).

## Ce que l'epic remplace

- **UX-E02** (brouillon de roadmap) : abandonnée, non fusionnée. À reprendre en écriture directe dans F09 : les gestes sur la roadmap (glisser un « à placer » pour le dater, allonger un bloc). Les notes et post-it d'UX-E02-F03 sont hors de cet epic.
- **UX-E03** (budget et capacité) : non fusionnée. Remplacées : lignes capex / opex / revex et leurs enveloppes, vue capacitaire en squads et son verdict (allonger, staffer), chiffrage en développeurs par trimestre et coefficient 1,8, brouillon identique à la roadmap. **Réutilisables** (à reporter à la main, pas de fusion) : mécanisme d'extension `budget` et permissions, `formaterMontant` (k€ / M€), exercice fiscal paramétrable, phasage linéaire, bande de portefeuille et bulles de coût de la roadmap, en-tête chiffrage de la fiche, champ `demarrage`, priorité modifiable sur place et sélection multiple « Démarrer en… » (UX-E03-F08).
- **L5-E01** (capacité en squads) : n'est pas utilisée dans la campagne. Gabarits, squads et développeurs restent en l'état pour l'opérationnalisation ultérieure ; aucune régression demandée.

## Correspondance prototype → application

| Écran du prototype | Accueil dans l'application | Écart |
| --- | --- | --- |
| `index.html` (exercice, état de la campagne) | page `budget` (nouvelle rubrique « Exercice ») | à créer |
| `parametres.html` | page `budget`, onglet Paramètres ; composants `socle/Carte`, `socle/Tableau` | à créer (remplace le paramétrage budget d'UX-E03-F01) |
| `grille.html` (deux affichages) | nouvelle page `arbitrage` ; `socle/Tableau` (sélection multiple, tri), `PastilleEditable` pour la priorité | à créer (F05) : page `/arbitrage`, menu « Arbitrage » du groupe Budget ; la liste `initiatives` reste inchangée |
| `roadmap-simplifiee.html` | `pages/arbitrage.vue?vue=simplifiee` ; piste extraite de `RoadmapSimplifiee.vue` | à créer (F09) ; `/roadmap` (scénarios) reste inchangée : écart au tableau d'origine, LLD F08 A8-1 |
| `roadmap-budget.html` | `pages/arbitrage.vue?vue=budget`, `CampagneBudget.vue` | à créer (F09) |
| `roadmap-capacitaire.html` | `pages/arbitrage.vue?vue=capacitaire`, `CampagneCapacitaire.vue` | à créer (F09) : ETP tirés du budget ; la vue L4-E09 (`CapaciteRoadmap.vue`, squads) n'est ni utilisée ni modifiée |
| `snapshots.html` | `pages/scenarios.vue`, `scenarios/ClichesRoadmap.vue` (clichés L4-E08) | à modifier : snapshot = cliché, restauration, acter |
| `registre.html` | `pages/decisions.vue` (registre L4-E07), `socle/Historique.vue`, `fiches/OngletHistorique.vue` | à modifier : type « arbitrage budgétaire », historique avant → après |
| Panneau fiche (Arbitrer / Détail / Réduire) | nouveau panneau latéral commun ; `fiches/FicheBandeau.vue` pour l'en-tête | à créer |
| Barre de vue et bandeau en accordéon | nouveaux composants de mise en page | à créer |

**Conflit à signaler** : les maquettes `docs/maquettes/refonte/20` à `24` (UX-E03) montrent capex / opex / revex et la capacité en squads ; elles sont **périmées** pour la campagne. Pour F05 à F10, la maquette validée est le prototype (4 décembre 2026).

## Hors périmètre

- Squads, développeurs, staffing, planification fine par lots (opérationnalisation ultérieure).
- Vue Dépendances (métro) : existe déjà, inchangée.
- Levier d'externalisation et capacité datée (non implémentés dans le prototype).
- Droits fins (restauration réservée, lecture restreinte) : tout le monde peut tout pour l'instant.

## Retours du porteur après essai (6 décembre 2026)

État : R1, R3, R4 et R5 **développés (lot L6), en attente d'audit** ; LLD (`docs/lld/UX-E04-L6-retours.md`, décisions L6-1 à L6-8, points A-L6-1 à 4 et maquette `docs/maquettes/campagne-budgetaire/l6/` **validés par le porteur le 6 décembre 2026**) ; R2 **clos par RV2** (la bascule disparaît avec les étapes, F17).

Relevés sur la grille d'arbitrage (`/arbitrage`, exercice 2027, données des seeds), à reprendre avec les arbitrages :

- *(développé, lot L6, en attente d'audit)* **R1. Affichage « Par portefeuille » : manque de contraste.** Les en-têtes de portefeuille (enveloppe, total, report, charge, capacité) se distinguent mal des lignes d'initiatives ; les blocs ne se détachent pas les uns des autres.
- *(à trancher, hors L6)* **R2. L'ordre « Arbitrage » n'apporte rien par rapport à « Construction ».** Sur les données d'essai, les deux ordres donnent la même grille. À revoir : différence réelle entre les deux ordres (RG-ARB-03), utilité de la bascule, ou suppression.
- *(développé, lot L6, en attente d'audit)* **R3. Le coût total s'arbitre à la hausse comme à la baisse.** Aujourd'hui l'onglet « Réduire » de la fiche refuse une hausse (« On ne fait que réduire : le nouveau coût dépasse le coût alloué », refus `hausse_interdite`, RG-RED du LLD F06). Le porteur veut pouvoir aussi augmenter le coût alloué. Change la règle de F06 et le libellé de l'onglet (« Réduire » → par exemple « Ajuster ») . **Décidé par le porteur (6 décembre 2026)** : en arbitrage, les décideurs font ce qu'ils veulent : **aucun plafond** (une hausse peut dépasser le demandé) et **motif facultatif**, à la hausse comme à la baisse. Imputation d'une hausse : le montant alloué suit la répartition existante **au prorata** (build de l'exercice et report augmentent dans la même proportion). **La baisse passe aussi au prorata** (décision du porteur, 6 décembre 2026) : elle remplace la règle actuelle « report d'abord, puis build ».
- *(développé, lot L6, en attente d'audit)* **R4. Vues Roadmap Capacitaire et Budget : empiler par portefeuille, pas par initiative.** Le porteur juge la vue capacitaire « pas mal », mais :
  - chaque barre trimestrielle doit être découpée par **portefeuille, chacun avec sa couleur** (la couleur du portefeuille déjà utilisée ailleurs), pour voir lequel pèse le plus ; même chose pour la vue **Budget** ;
  - **légende** rappelant le code couleur des portefeuilles sous le graphique ;
  - **infobulle de survol, dans les deux vues (Capacitaire et Budget)**, plus lisible (validé par le porteur le 6 décembre 2026) :
    ```
    T4 2027 · 1 133 k€                 capacité 22 ETP · écart −6
    ───────────────────────────────────────────────────────────────
    ● Socle technique                                       845 k€
        INI-002 Remplacement de l'ERP commercial            845 k€
    ● Digital                                               258 k€
        INI-001 Portail self-service distributeurs          258 k€
    ● Finance                                                 8 k€
        INI-004 Facturation électronique (licences)           8 k€
    ● Data                                                    0 k€
    ───────────────────────────────────────────────────────────────
      Run induit                                             30 k€
    ```
    - un en-tête par portefeuille (pastille de sa couleur, nom en gras, cumul aligné à droite), ses initiatives dessous en retrait ;
    - portefeuilles triés du plus lourd au plus léger ; **ceux à 0 sont affichés, à 0, en fin de liste** ;
    - montants alignés à droite, texte plus grand et plus contrasté qu'aujourd'hui ;
    - **run induit (et accompagnement, transverses) laissé au global**, en bas, hors des portefeuilles ;
    - vue Capacitaire : même structure en ETP, l'en-tête rappelle la capacité et l'écart du trimestre ;
    - un coût annexe (« licences », « hébergement ») reste rattaché à son initiative.
  - **Défaut à vérifier** : dans l'infobulle actuelle de la vue Budget (T4 27 · 1 133 k€), le détail des initiatives ne correspond pas aux totaux par portefeuille (INI-003, 23 k€ d'hébergement, listée alors que Finance et Data sont à 0 k€). Vérifier la cohérence détail ↔ totaux et la couvrir par un test.
- *(développé, lot L6, en attente d'audit)* **R5. Vue Capacitaire : alertes « Pas de compensation entre portefeuilles » en accordéon.** La liste des alertes (une ligne par trimestre en surcharge) occupe trop de place au-dessus des indicateurs. La regrouper dans un accordéon repliable, **ouvert à l'ouverture de la vue** ; l'en-tête replié garde le nombre d'alertes.

- **Sélecteur d'exercice (décision du porteur, 7 décembre 2026)** : un sélecteur d'exercice sur les pages Budget et Arbitrage (visible dès qu'il y a plus d'un exercice) ; à l'ouverture, l'exercice par défaut est celui qui a une campagne en cours, rendu par le serveur (`campagneParDefaut`), le front ne le calcule pas.

## Campagnes de période (revue du 6 décembre 2026)

**État** : découpé ; F11 et F12 **réalisées, lot L7, en attente d'audit** (2 features sur 10, avec le retrait de la restauration, RV33) ; F13 et F14 **réalisées (domaine, application, fichiers, API), lot L8, en attente d'audit** (LLD `docs/lld/UX-E04-F13.md`, `UX-E04-F14.md`, questions tranchées le 6 décembre 2026) ; F15 et F16 **réalisées, lot L9, en attente d'audit** (LLD `docs/lld/UX-E04-F15.md` ; cadence retirée, F16 Q1) ; F17 et F20 **réalisées, lot L10, en attente d'audit** (LLD `docs/lld/UX-E04-F17.md`) ; F18 et F19 **réalisées, lot L11, en attente d'audit** (LLD `docs/lld/UX-E04-F18.md`). Maquette `docs/maquettes/campagne-budgetaire/parcours/` (Exercice et campagnes, Arbitrer, Planifier, Clôturer) **validée et figée par le porteur le 6 décembre 2026** (RV31), prérequis C1 à C13 validés. La page `realisation.html` (coût, valeur, TCO) est **hors périmètre** : epic TCO mis en attente (RV32 ; renuméroté UX-E07, `backlog/ux/E07-tco-dette-qualite-parc/`).  
**Ordre d'autorité** : `retours-revue-2026-12-06.md` (RV1 à RV32 ; RV26 « reliquat hérité » remplacé par RV29) > maquette figée (règles de calcul en commentaires de `donnees.js`) > cette section et les features F11 à F20 > spec et sections précédentes pour ce qui ne change pas.  
**Méthode** : pas d'ADR ; les décisions s'écrivent dans les features et ici ; ce qui n'est pas tranché est dans les « Questions ouvertes » de chaque feature.

### Ce qui change

- Une **campagne** devient un objet de l'exercice : une **annuelle** (projection, tous portefeuilles, ouverte toute l'année, clôturable seulement à la fin) et des **campagnes de période** (trimestre ou semestre), chacune sur les portefeuilles cochés à son ouverture (la cadence par portefeuille, livrée en L7, est retirée en L9 : F16 Q1) ; elles coexistent (RV3, RV7, RV22).
- Deux gestes distincts : **projeter** dans l'annuelle (l'actuelle « retenue » au sens `statutBudget ≠ non_retenue`, aucun état ajouté : réponse à C11) et **retenir** dans une campagne de période (ajout, C3).
- Une campagne de période compare sa **base** (enveloppe − passé, au prorata des mois restants) au **build qui tombe dans sa période** ; l'exercice se pilote par son **atterrissage à périmètre constant** ; Cadre indique le dépassement, le comité décide (RV1, RV27, RV28, RV29).
- En fin de période, on revoit le **reste à faire** des engagées, aussi revu à tout moment depuis la fiche ; une hausse du coût total est tracée comme un ajustement (RV29, RV30).
- La **clôture** fige le bilan dans un snapshot final, trace la projection de l'annuelle et acte en décision rattachée à une séance ; rien d'autre n'est figé (RV21, RV26, RV27).
- Les écrans se mènent en trois **étapes** : 1 · Arbitrer, 2 · Planifier, 3 · Clôturer, à la place de la bascule Grille / Roadmap (RV25) ; tous les tableaux sont triables (RV20).

### Features

| Feature | Titre | Prérequis et retours | Couche | État |
| --- | --- | --- | --- | --- |
| [UX-E04-F11](UX-E04-F11-objet-campagne-et-cadence.md) | Objet campagne et cadence des portefeuilles | C1, C2 ; RV3, RV7, RV22 | domaine, application, fichiers | réalisée, lot L7, en attente d'audit |
| [UX-E04-F12](UX-E04-F12-retenue-par-campagne-et-projection.md) | Retenue par campagne, projection, initiatives sans budget | C3, C11, C12 ; RV5, RV21, RV27 | domaine, application, fichiers | réalisée, lot L7, en attente d'audit |
| [UX-E04-F13](UX-E04-F13-calculs-de-periode-et-atterrissage.md) | Calculs de période : passé, base, retenu, atterrissage, arrondi des ETP | C4, C5, C10 ; RV1, RV24, RV27, RV28, RV29 | domaine, requêtes | réalisée, lot L8, en attente d'audit |
| [UX-E04-F14](UX-E04-F14-reste-a-faire.md) | Reste à faire des initiatives engagées | C5, C6, C7 ; RV29, RV30 | domaine, application, fichiers | réalisée, lot L8, en attente d'audit |
| [UX-E04-F15](UX-E04-F15-cloture-de-campagne.md) | Clôture de campagne : snapshot final, projection, décision, clôture de l'exercice | C8, C9 ; RV21, RV22, RV26, RV27, RV28 | domaine, application, fichiers | fait (L9) |
| [UX-E04-F16](UX-E04-F16-ecran-exercice-et-campagnes.md) | Écran « Exercice et campagnes » (sans cadence : F16 Q1) | RV1, RV7, RV20, RV22 | front | fait (L9) |
| [UX-E04-F17](UX-E04-F17-ecran-arbitrer.md) | Écran « Arbitrer » : étapes, sélecteur, bandeau, grille de période | RV4, RV5, RV8, RV20, RV21, RV25, RV27 | front, requête de grille | fait (L10) |
| [UX-E04-F18](UX-E04-F18-ecran-planifier.md) | Écran « Planifier » : Roadmap de campagne par portefeuille | RV8, RV11, RV18, RV19, RV23, RV24 | front, requêtes Roadmap | fait (L11) |
| [UX-E04-F19](UX-E04-F19-ecran-cloturer.md) | Écran « Clôturer » : bilan, reste à faire, et après ; clôture de l'exercice | RV21, RV22, RV26, RV28, RV29 | front | fait (L11) |
| [UX-E04-F20](UX-E04-F20-fiche-laterale-et-fiche-initiative.md) | Fiche latérale (stylo, Ajuster le reste à faire) et fiche initiative (sous-enveloppes) | C12, C13 ; RV5, RV6, RV8, RV11, RV30 | front | fait (L10) |

Retours déjà clos ou hors de ces features : RV2 (clos), RV9, RV12 à RV17 (page Réalisation, epic TCO), RV10 (la maquette est la cible), RV31, RV32 (décisions de périmètre).

### Lotissement

| Lot | Features | LLD | Pourquoi ensemble |
| --- | --- | --- | --- |
| L7 | F11, F12, + retrait de la restauration (RV33) | **oui** : `docs/lld/UX-E04-F11.md`, `UX-E04-F12.md` (schéma de l'exercice et de l'initiative, ID de campagne, commandes) | Le contrat commun : l'objet campagne et le rattachement des initiatives ; en séquence, rien ne se parallélise |
| L8 | F13, F14 | **oui** : `docs/lld/UX-E04-F13.md`, `UX-E04-F14.md` (fonctions pures, schémas de sortie, phasage qui fige le passé) | Tous les calculs de période ; le RAF modifie le phasage que F13 consomme |
| L9 | F15, F16 | **oui pour F15** (`docs/lld/UX-E04-F15.md` : natures de cliché, bilan, décision, commande composite, F10 modifiée) ; F16 : non, maquette figée | Fin du domaine (clôture, d'abord), puis le premier écran, qui affiche états, bases et atterrissage |
| L10 | F17, F20 | **LLD court** `docs/lld/UX-E04-F17.md` (requête de grille par campagne) ; écrans : maquette figée | L'étape Arbitrer et la fiche latérale qu'elle ouvre ; pose les composants communs (étapes, sélecteur, bandeau) |
| L11 | F18, F19 | **LLD court** `docs/lld/UX-E04-F18.md` (requêtes Roadmap par campagne) ; F19 : non | Les étapes Planifier et Clôturer, sur les composants communs de L10 |

L7 et L8 sont le domaine et les ports : en séquence, un seul agent par branche de lot, lot après lot (`branches.md`). Dans L9, F15 (domaine) passe avant F16. Les écrans de L10 et L11 peuvent se mener en worktrees séparés une fois L9 fusionné. Préalables levés le 6 décembre 2026 : audit du lot L6 fait (corrections fusionnées) ; R2 clos par RV2 (la bascule « Arbitrage » disparaît avec les étapes, F17).

### Conventions à mettre à jour au fil des lots (L7 fait : campagnes, cadence, `campagneRetenue`, retrait de la restauration ; L8 fait : `resteAFaire`, dix clés, sorties de période, arrondi des ETP, note `reviserResteAFaire`)

- `typage.md` : schéma `exercice` (`campagnes`, `cadence`), ID typé de campagne, champs budget de l'initiative (`campagneRetenue`, `resteAFaire` : dix clés), natures de cliché (`cloture_campagne`, `projection_periode`), `arbitrage_budgetaire` créé aussi par la clôture (aujourd'hui « que par `acterSnapshot` »), nouvelles sorties et arrondi des ETP.
- `stockage.md` : clés `campagnes`, `cadence`, `campagne_retenue`, `reste_a_faire` (omises tant que vides), bilan de campagne dans le cliché, notes d'écriture (`ouvrirCampagne`, `retenirDansCampagne`, `retirerDeCampagne`, `reviserResteAFaire`, `cloturerCampagne`), clôture de l'exercice avant le passage.
- `front-nuxt.md` : étapes à la place de `BarreVue`, sélecteur de campagne, bandeau de campagne, en-têtes de portefeuille de `PisteTrimestres`, stylo de `FicheArbitrage`.
- **Aucune migration** prévue : tous les champs sont facultatifs, à défaut nul ou vide. Point de vigilance sans migration de fichiers : un référentiel existant n'a aucune retenue rattachée à une campagne (F12, Q2).

### Écarts relevés (maquette, décisions, code)

- **Deux bases** *(tranché le 6 décembre 2026, F13 Q1 ; fait en L8)* : une seule base, la base réévaluée `(enveloppe − consommé des trimestres traités) ÷ trimestres restants` pour les trimestres non traités (ou l'engagé s'il est plus fort) ; atterrissage de l'exemple 10 400 (+400). Dans la maquette, la frise, le tableau « Par portefeuille » de la page Exercice et l'en-tête de bloc de la grille gardent l'ancienne base `enveloppe × mois ÷ 12` ; le commentaire de `donnees.js` aussi (F16, Q2).
- **C7** : la trace de l'ajustement L6 se réutilise, pas son imputation au prorata ; le RAF se répartit à parts égales sur une durée choisie après un passé figé, ce que le phasage actuel ne sait pas faire (F14).
- **Onglet Ajuster** : ajustement du coût total en L6, revue du RAF dans la maquette (F20, Q2).
- **Accompagnement** : la maquette affiche 8 % et parle de fonctions transverses ; la règle de l'epic (15 % de l'externe) fait foi (F20, Q1).
- **Passage d'exercice** : `ouvrirExerciceSuivant` refuse aujourd'hui un exercice clos sans exercice suivant (`etat_incompatible`) ; avec la clôture de l'annuelle (RV22), il doit l'accepter et réutiliser le cliché `cloture_exercice` (F15).
- **Arrondi des ETP** *(fait en L8 côté serveur : `arrondi` des séries, `chargeArrondie` des pools, `depasse` sur l'arrondi)* : le code arrondit au centième au plus fort reste (RG-PAR-06) ; RV24 veut la demi-unité supérieure, total = somme des arrondis (F13). L'infobulle et les barres restent au centième jusqu'à l'écran (F18). Le commentaire de `roadmap.html` parle encore de « l'entier supérieur ».
- **Vues Roadmap** : la maquette ne compte que les retenues (dans une campagne) et compare au disponible ÷ 4 ; F09 compte les projetées et compare à (disponible + reliquats) ÷ 4 (F13, Q3 et Q6) ; la Simplifiée de la maquette montre projetées et « à placer » (F18, Q1).
- **Grille** : la maquette a 8 colonnes et ni filtres ni bascule d'ordre ; F05 en a davantage (F17, Q1 à Q3).
- **Retirer une retenue** dans la maquette rend l'initiative « ni retenue ni projetée » ; cocher « Retenue » depuis l'annuelle la rattache à l'annuelle (F12, Q1 et Q6).
- **Lot L8 (F13, F14), décisions de réalisation** : retenues comptées = retenues dans une campagne de l'exercice, hors reliquats engagés (déjà retirés du disponible) ; une initiative close ou abandonnée compte au passé, jamais à l'avenir (correction d'audit) ; le passé avant une campagne se lit trimestre par trimestre (bilan figé, sinon consommé, période ouverte ou non) ; le chef de projet revoit le reste à faire de la sienne quel que soit son statut non final ; bilan figé vide jusqu'à F15 (une campagne clôturée se lit sur sa consommation courante) ; l'engagé sans enveloppe est pris d'abord sur la réserve (`max(réserve, engagé)`) ; le run nouveau de l'année est porté par le projet : la consommation d'une retenue est build + run nouveau partout dans F13, répartition des barres de la vue Budget, sans double compte (le disponible n'ôte que le run existant), et l'annuelle consolide le run de l'année (existant + nouveau) pour l'affichage (Q7 de F13) ; `lireBandeauCampagne` (F08) inchangée jusqu'à F17, la vue Budget garde son `repere` scalaire et gagne `reperes` (huit trimestres) ; le reste à faire ne stocke que le passé figé (`resteAFaire`), le reste se déduit de `coutTotalAlloue` et `dureeTrimestres` ; une initiative revue ne s'étale plus (`reste_a_faire_revu`), l'ajustement reste possible ; durée restante par défaut étalement compris ; `resteAFaire` dans le snapshot : F15.
- **Lot L11 (F18, F19), audit** : reste à faire, **rouvrir une campagne** (`rouvrirCampagne`, F15) n'a pas de geste à l'écran (non demandé par la maquette ; à trancher). **Dette de l'epic** : aucun parcours Playwright pour F18 et F19 (critères d'acceptation non cochés) ; les composants et les requêtes sont couverts par les tests unitaires. Corrections d'audit faites : bilan de l'exercice sans double compte (sans portefeuille dans la réserve comptée), projetées de l'annuelle dans la vue Capacitaire (segment clair, « dont projetées », surcharge seulement avec elles), lissage limité à la campagne (`hors_campagne`), écart = total − référence, dépassement chiffré dans « Et après », bandeau F08 retiré (code mort).
- **Numérotation** : la revue et la consigne citent l'epic TCO comme UX-E06 ; il a été renuméroté UX-E07 (`E07-tco-dette-qualite-parc`). La note de vision réserve UX-E06 à la « revue trimestrielle et capacité budgétaire » (reste à faire, horizon glissant, « 1 à 2 trimestres figés ») : ce périmètre recouvre en partie F11 à F15 et contredit RV21 (« rien n'est figé »). À arbitrer avant d'ouvrir UX-E06.

## Points ouverts (spec § 10, ne deviennent pas des stories)

- Cœur ou extension pour le macro-chiffrage en K€ ; mode sans extension Capacité.
- Purge automatique des snapshots (30 jours ?).
- Axe capex / opex en enveloppe (aujourd'hui : porté par les sous-enveloppes, agrégé sans enveloppe dédiée).
- Valeur / ROI en face du coût.
- Règle de concurrence des projets externes par ETP d'accompagnement.
- Squads comme couche de regroupement au-dessus des ETP.
- Modulation des % transverses par complexité.
- Ouverture de la fiche initiative depuis la vue capacitaire.
