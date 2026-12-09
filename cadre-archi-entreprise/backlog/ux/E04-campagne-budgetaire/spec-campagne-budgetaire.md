# Cadre — Extension Capacité & Budget : campagne budgétaire

*Décisions des séances du 4 décembre 2026 (matin et début d'après-midi). Ce document remplace la section 4 « Capacitaire » de `CONTEXTE_CADRE.md` (modèle en squads) : l'unité de base devient l'ETP, la squad n'est plus qu'un regroupement optionnel, ultérieur. Références visuelles : prototype HTML `cadre-proto/` (source de vérité de l'ergonomie), maquettes `Grille v6 - affichage classique.png`, `Grille v6 - affichage par portefeuille.png`, `Reduction du cout global.png`.*

---

## 0. Principes

- **Cœur vs extension** (piste, à confirmer) : un macro-chiffrage en K€ pourrait vivre dans le cœur (la porte A le demande, il nourrit la priorisation). L'extension porte la composition, la conversion en capacité, les enveloppes, la grille d'arbitrage. Sans extension : pas de K€, gestion d'initiatives seulement.
- Hypothèse de travail de ce document : **extension activée**.
- **Cadre alerte, ne bloque jamais.**
- **Focus sur l'exercice** : on arbitre le budget 2027 ; le reste est du contexte ou part en report 2028.
- **Une seule version courante** : pas de brouillon ni de validation. On travaille en **mode édition** (écriture directe) et on prend des **snapshots** pour pouvoir revenir en arrière (§ 6).

## 1. Chaîne de la campagne

```
Setup de l'exercice → Collecte (Entrant roadmap) → Arbitrage (grille)
   → Datation (trimestres) → Roadmap (macro graphique) → Planification fine / lots (au lancement)
```

Les allers-retours sont libres : grille ↔ Roadmap ↔ planification par portefeuille. Grille et Roadmap sont **deux vues des mêmes objets** et ouvrent la **même fiche initiative** (§ 5).

## 2. Setup de l'exercice (page « Paramètres de l'exercice »)

Une page d'administration unique par exercice (ex. « Budget 2027 ») :

| Section | Contenu |
|---|---|
| Enveloppes | Enveloppe **globale** ; enveloppe **par portefeuille** (optionnelle). Le non-réparti forme une **réserve non affectée**. Alerte si Σ portefeuilles > disponible. |
| Charges fixes | **Frais de structure** ; **run existant** (global ou par portefeuille). |
| TJ | **TJ moyen interne global** (salariés + régie confondus), **surchargeable par portefeuille**. |
| Capacités | **Capacité interne en ETP par portefeuille**, éventuellement datée. Jours productifs par ETP et par an (≈ 200). |
| Transverses | Fonctions transverses, % global de chacune, capacité ETP de chaque pool. |
| Lissage | Plafond de montée en charge par trimestre (ex. +20 %) ; coût d'intégration d'un ETP (ex. 20 j). |
| Accompagnement | % d'accompagnement interne de l'externe (défaut 15 %). |

**Disponible pour les nouvelles demandes** =
Enveloppe − frais de structure − run existant (dont run induit de N−1) − reliquats engagés (part de l'exercice).

- L'enveloppe peut être fixée avant ou après la collecte ; elle est révisable pendant l'exercice.
- Un portefeuille **sans enveloppe** puise dans la **réserve non affectée** : il est comparé à la réserve (écart, flottaison), pour ne pas passer sous les radars.

### Révision des enveloppes
- Arbitrage d'une **instance** (ex. council d'arbitrage budgétaire, CODIR), qui a un **périmètre** (une ou plusieurs enveloppes).
- Sous-types : **révision**, **transfert** (réserve → portefeuille, portefeuille → portefeuille), **engagement** d'une initiative (go budget, proche de la porte B).
- Tracés dans l'historique ; actés en décision au registre via un snapshot (§ 6).

## 3. Collecte et modèle de montants

- Chaque initiative en statut **« Entrant roadmap »** porte un **macro-chiffrage** déclaratif :
  - un **coût total de build** (K€) et sa **répartition** interne / externe ;
  - l'**accompagnement** (15 % de l'externe) est **inclus** dans le coût total ;
  - le **run** à part, en €/an, avec **date de début** (défaut = livraison ; modifiable, ex. licences dès le démarrage) et **nature** légère (licences, TMA, hébergement, autre). Peut être **négatif** (décommissionnement).
- **Frontière interne / externe** : la régie est de la capacité interne ; l'externe est ce qui est délégué (forfait, centre de services).
- **Coût total alloué** = coût total demandé par défaut. Il ne bouge que par une **réduction de périmètre** explicite (§ 4.4).
- **Composition calculée** (interne / externe / accompagnement) **au prorata de la répartition demandée**, jamais saisie dans la grille. L'affinage de la composition vient plus tard (exercice fin).
- **Phasage** : linéaire sur la durée, par trimestre, à partir du démarrage (ou du trimestre souhaité tant que l'initiative n'est pas datée). La **part de l'exercice** en découle.

### Cycle de vie côté budget

| Statut | Compte dans |
|---|---|
| Entrant roadmap | Demande brute |
| Qualifiée (après porte A) | Demande qualifiée |
| Arbitrée / engagée (go budget, porte B) | Engagé |
| Non retenu | Écartée de l'exercice, **conservée** (ni supprimée, ni abandonnée), reprenable l'année suivante |

## 3 bis. Cadre commun des vues de l'exercice

- **Barre de vue fixe**, identique sur toutes les vues, qui ne bouge jamais : **[▦ Grille | ▬ Roadmap]** toujours en premier ; puis, seulement en Roadmap, **[Simplifiée | Capacitaire | Budget]** ; à droite, l'état **Lecture / ✎ Édition** et le bouton **📷 Snapshot**. Pas de titre de page variable dans cette barre (il décalait les boutons).
- **Bandeau commun en accordéon** (§ 4.1), affiché sur la grille et les trois vues Roadmap : chevron ▾ / ▸ ; **replié** = la ligne principale seule (enveloppe globale · disponible · total ferme · avec « à placer » · écart) ; **déplié** = + tableau par enveloppe + capacité par trimestre. Par défaut déplié dans la grille, replié dans la Roadmap ; l'état est mémorisé par vue.
- **Fiche initiative commune** (§ 5) ouverte depuis toutes les vues.
- **Infobulles au survol** sur tous les graphiques et blocs, avec les informations clés, pour éviter les renvois en bas de page :
  - **bloc Roadmap** : ID, titre, portefeuille, priorité, période (étalé / souhaité), build 2027, total 2027, coût total (et demandé si réduit), report 2028, charge interne 2027 en j/h, dépendance non tenue, annotation ;
  - **barre du capacitaire** (portefeuille × trimestre) : besoin interne, capacité du portefeuille, écart, besoin total / capacité globale, initiatives contributrices avec leurs ETP ;
  - **barre du budget** (portefeuille, reliquats ou run × trimestre) : montant, enveloppe du portefeuille, total du trimestre, repère budget / 4, initiatives contributrices avec leurs montants (nature pour le run).

## 4. Arbitrage : la grille

Écran propre à l'exercice (ni la liste des initiatives, ni la Roadmap). Sans l'extension, la même grille existe dans le cœur sans les colonnes en €.

### 4.1 Bandeau (toujours visible)
- Enveloppe globale (rappel structure + run existant, reliquats) · **Disponible 2027** · **Total 2027 ferme** (initiatives datées) · *avec « à placer »* (provisoire) · **Écart** (provisoire tant qu'il reste des non-datées).
- Tableau **par enveloppe** : montant (ou « réserve »), total 2027, écart (vs réserve pour un portefeuille sans enveloppe), dont provisoire, report 2028 ; ligne « réserve non affectée ».
- Capacité interne : ETP besoin / dispo par trimestre.

### 4.2 Colonnes (11, en-tête sur deux lignes)

| Groupe | Colonnes |
|---|---|
| Identité | ☐ · 🔍 · ID · Initiative · Ptf · Prio |
| **Planification** (juste après la priorité) | Démarrage · Durée |
| **Budget 2027** (mis en avant) | **Build 2027 ✎** · Total 2027 (dont run 2027) · Cumul |
| Enveloppe totale | **Coût total ✎** · Report 2028 |

- Tous les montants avec leur **unité (K€)** ; sous l'interne et l'accompagnement (dans le détail), l'**équivalent j/h** au TJ du portefeuille.
- Une ligne s'additionne de tête : **build 2027 + run 2027 = total 2027** ; **part antérieure + build 2027 + report 2028 = coût total**.
- Composition et run détaillés : **masqués**, accessibles par 🔍 (ligne) et agrégés en en-tête de groupe (affichage par portefeuille).

### 4.3 Étaler : Build 2027 ✎ (le seul montant modifiable dans la grille)
- Baisser le build 2027 **étale** l'initiative : le **coût total ne bouge pas**, la différence part en **report 2028**, le **rythme baisse** et la **durée s'allonge** (affichée « 4 → 5 T · étalé »). La Roadmap montre le bloc allongé ; le capacitaire 2027 baisse d'autant.
- On ne peut pas financer en 2027 plus que le rythme nominal.
- **Durée modifiée à la main** = change le rythme, **sans report** (annule l'étalement).

### 4.4 Réduire : ✎ sur la case « Coût total »
- Arbitrage **explicite** sur le coût global du projet, depuis la fiche initiative (onglet *Réduire*).
- Saisie du nouveau coût total ; impact affiché avant d'acter.
- **Imputé d'abord sur le report 2028**, puis seulement sur le build 2027 si la réduction dépasse le report.
- **Motif obligatoire.** Une hausse n'est pas une réduction (passer par une nouvelle demande).
- Dans la grille, la coupe reste visible : coût total barré + pastille « −200 K€ · −20 % ».

### 4.5 Ordre, cumul, flottaison
- **Ordre par défaut : construction** — reliquats, puis initiatives datées par trimestre de démarrage (priorité en départage), puis « à placer », puis Non retenu. Ordre **arbitrage** (par priorité) disponible.
- **Tableaux triables** (clic sur l'en-tête, re-clic pour inverser).
- Le **cumul et la ligne de flottaison suivent l'ordre et les filtres affichés**, jusqu'au disponible global (affichage classique) ou jusqu'à l'enveloppe du portefeuille / la réserve (affichage par portefeuille). Libellé : « les lancements suivants ne sont plus financés ».
- Reliquats (déjà déduits du disponible) et Non retenu ne comptent jamais dans le cumul.
- **Lignes non datées** : en **italique**, montant 2027 **provisoire** (trimestre souhaité), cumul marqué « provisoire » ; elles ne comptent dans le cumul ferme qu'une fois datées.

### 4.6 Dater et prioriser
- Démarrage : « À placer… » (pointillé) ou trimestre choisi. Trimestre souhaité affiché à titre indicatif.
- **Sélection multiple** (cases à cocher) : *Démarrer en [trimestre]*, *Priorité*, *Remettre « à placer »*.
- Filtres : portefeuille, priorité, planification (datées / à placer), ordre.
- **Ce qu'on démarre doit être P1** : alerte **↑P1** sur une initiative datée non P1 (pas de passage automatique).
- Autres alertes : plafond de P1, P1 non qualifiée, dépendance non tenue (⛓), N priorisées à placer.
- Reliquats engagés en tête, contestables (arrêt / réduction).

### 4.7 Deux affichages
- **Classique** : toutes les initiatives, flottaison sur le disponible global.
- **Par portefeuille** : en-tête de groupe sur deux lignes —
  - enveloppe (ou « sur réserve »), total 2027 et écart, report 2028, dont provisoire ;
  - charge 2027 agrégée (reliquats compris) : interne K€ ≈ j/h, externe, accompagnement ≈ j/h, run 2027, **capacité ETP par trimestre** (datées / capacité, et entre parenthèses avec les « à placer »).
  - Flottaison par groupe.

## 5. Fiche initiative commune (grille, Roadmap, plus tard capacitaire)

Un seul panneau à droite, qui **recouvre le tableau** (voile) jusqu'à fermeture (✕, Échap, clic à côté). Trois onglets :

| Onglet | Contenu | Ouvert par |
|---|---|---|
| **Arbitrer** | priorité, démarrage, durée, build 2027 → report 2028, annotation | clic sur un bloc dans la Roadmap |
| **🔍 Détail** | situation (demandé, alloué, part antérieure, build 2027, report), composition 2027 en K€ et j/h, run (annuel, nature, début, run 2027), phasage par trimestre avec ETP, charge transverse par fonction, % transverse surchargeable, lots | 🔍 dans la grille |
| **✂ Réduire** | nouveau coût total, impact (report puis 2027), motif obligatoire | ✎ sur le coût total |

- Mêmes règles quelle que soit la vue : étaler ≠ réduire.
- Plus tard : depuis le capacitaire, un clic sur une barre en pic liste les initiatives contributrices → fiche.

## 6. Mode édition et snapshots

### Mode édition
- Bascule **Lecture / ✎ Édition**, commune à toutes les vues. En lecture : rien n'est modifiable (icônes ✎ grisées), 🔍 Détail reste accessible.
- En édition : **écriture directe** sur la version courante. Pas de brouillon, pas de validation, pas de session.
- Chaque modification est tracée dans l'**historique de l'objet** (qui, quand, avant → après ; motif pour une réduction).

### Snapshots
- **Photo nommée** de l'état courant, prise en un clic (« Avant council du 12/01 »).
- Usage : **outil de travail de courte durée** — on fige, on change, on recharge si le résultat ne convient pas. On travaille toujours sur la version courante.
- **Restaurer** remet en place : **enveloppes de l'exercice, montants (build 2027, coût total, run) et priorités** — priorités et montants s'arbitrent ensemble (council, CODIR), les équipes s'adaptent.
- **Ne touche pas à la planification** : démarrage, durée de référence, lots, initiatives créées depuis (signalées « créée après la photo »). Le report 2028 et la durée étalée se recalculent à partir des montants restaurés.
- Avant toute restauration : **snapshot automatique** de l'état courant (« Auto — avant restauration du … »).
- **Pas de restriction de droits** pour l'instant : restauration à la main de chacun, à ses risques. **Alerte** (pas de blocage) si la photo a plus de 7 jours ou si des montants ont été modifiés depuis par d'autres.
- Un snapshot peut être **acté comme décision d'arbitrage** : décision au registre, rattachée à une instance, avec le différentiel depuis le snapshot précédent. C'est ainsi que les arbitrages arrivent au registre, sans micro-décision par cellule.
- **Snapshot = cliché** : un seul concept ; le cliché « officiel » (roadmap votée) est un snapshot au statut *officiel*.
- Option : purge automatique après 30 jours des snapshots ni officiels ni actés.

### Cadre vs contenu (Roadmap / planification fine)
- Le travail fin (lots, dépendances de lots) n'intervient **qu'au lancement réel** de l'initiative.
- **L'initiative est le cadre** (dates, durée, budget, statut) ; **les lots sont le contenu** : les arbitrages ne touchent jamais aux lots.
- Si les lots ne rentrent plus dans le cadre → **alerte de cohérence cadre / contenu** (Σ lots > coût total ; lots au-delà de la fin ; lots actifs sur une initiative non retenue). L'équipe **revoit sa copie** ou **demande un arbitrage** (demande inscrite à la prochaine instance compétente).

## 7. Roadmap pendant la campagne

- Composition des scénarios de travail des portefeuilles ; n'affiche **que ce qui est daté**. Compteur « N à placer » par portefeuille ; en édition, les « à placer » apparaissent en pointillé à leur trimestre souhaité et se glissent pour être datés.
- Commutateur **Grille ↔ Roadmap**, filtres conservés.
- Vues : **Simplifiée**, **Dépendances** (métro), **Capacitaire** (ETP), **Budget** (consommé par trimestre, empilé par portefeuille, face à l'enveloppe ; run en sus ; ce qui pèse déjà sur 2028).
- Un étalement allonge le bloc ; un clic ouvre la fiche commune (§ 5).

## 8. Capacitaire

### Unité et périmètre
- Unité : **l'ETP**. Charge interne = **part de l'exercice × (part interne + part externe × 15 %)**, convertie en j/h au TJ du portefeuille, puis en ETP par trimestre. Le run ne consomme pas de capacité build.
- **Interne uniquement** ; l'externe est du € pur, seul son accompagnement entre dans la capacité.
- **Par portefeuille** (pas d'objet Équipe) ; **pas de compensation entre portefeuilles**, la vue globale le dit explicitement.
- **Capacitaire strict** (ETP contre ETP). *Plus tard* : règle de concurrence (une ressource ne pilote pas 8 projets externes en parallèle).
- Les squads deviennent une couche optionnelle ultérieure.

### Exemple
- Alloué 640 K€, demande 75 % interne / 25 % externe (accompagnement inclus) : charge interne ≈ 640 × (75 % + 25 % × 15 %) ≈ 504 K€ ≈ 720 j/h à 700 €/j.

### Vue capacitaire — le pic de charge comme objet explicite
- Trace : **besoin** empilé par portefeuille ; **capacité** ; **moyenne de charge** ; **plafond de montée** trimestre à trimestre.
- Un pic se mesure **par rapport à la moyenne**, pas seulement à la capacité.
- **Indicateurs** : pic / moyenne, trimestres au-dessus de la capacité, plus forte montée / descente.
- **Coût du pic** chiffré grossièrement (ETP temporaires × coût d'intégration × TJ).
- **Tendance** par portefeuille : croissance durable → recrutement ; pic → régie / forfait temporaire.
- **Proposition de lissage par l'IA** : décaler P2 / P3 des pics vers les creux en respectant les dépendances (jamais les P1).
- **Levier d'externalisation** : basculer de l'interne vers l'externe → effet capacité et effet budget affichés ensemble.

### Charges transverses
- Toute initiative génère une charge transverse = **% global par fonction × build (interne + externe)**, surchargeable par initiative.

| Fonction | % par défaut |
|---|---|
| Architecture | 5 % |
| Sécurité | 3 % |
| DevOps / plateforme | 5 % |
| Production / exploitation | 5 % |
| Data | 3 % |
| PMO / gouvernance | 2 % |
| **Total** | **≈ 23 %** |

- **Imputation en structure** : pas d'€ ajouté aux initiatives ; uniquement de la charge sur la **capacité des pools transverses** (un pool par fonction).

## 9. Pluriannuel et passage d'exercice

- Imputation **au prorata des trimestres de l'exercice** ; l'étalement pousse le reste en report N+1.
- À l'ouverture de N+1, reprise automatique :
  - **Reliquats engagés** → « engagé reconduit », sous forme de **reste à faire recalculé**, réestimable ; non re-priorisés par défaut, mais contestables.
  - **Run induit** des livraisons de N → **run existant** de N+1.

## 10. Points ouverts

- Cœur ou extension pour le macro-chiffrage en K€.
- Mode sans extension capacité.
- Purge automatique des snapshots (30 jours ?).
- CAPEX / OPEX : axe optionnel, plus tard.
- Valeur / ROI en face du coût.
- Règle de concurrence des projets externes par ETP d'accompagnement.
- Squads comme couche de regroupement au-dessus des ETP.
- Modulation des % transverses par complexité.
- Ouverture de la fiche initiative depuis la vue capacitaire.
