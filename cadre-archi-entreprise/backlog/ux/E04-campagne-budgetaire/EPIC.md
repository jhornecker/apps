# UX-E04 · Campagne budgétaire (extension Capacité & Budget)

Arbitrer le budget d'un exercice : poser le cadre (enveloppes, charges fixes, capacités), chiffrer les demandes à grosse maille, les prioriser et les dater dans une grille, voir l'effet sur la roadmap, le budget par trimestre et la capacité interne, figer et restaurer des états de travail, acter les arbitrages au registre.

**Périmètre** : extension Budget (et Capacité pour la vue en ETP) ; un macro-chiffrage en K€ dans le cœur reste un point ouvert (spec § 0, § 10)  
**Branche** : `epic/UX-E04-campagne-budgetaire`, dérivée de `develop-cadre` (branche parallèle : UX-E02 et UX-E03 ne sont pas fusionnées, voir « Ce que l'epic remplace »)  
**Spec qui fait foi** : [`spec-campagne-budgetaire.md`](spec-campagne-budgetaire.md) (décisions du 4 décembre 2026), complétée par les décisions du porteur ci-dessous  
**Référence ergonomique** : prototype `docs/maquettes/campagne-budgetaire/cadre-proto/` (ouvrir `index.html` ; jetable, son style n'est pas à copier) ; captures dans `img/`  
**Ordre d'autorité** : décisions ci-dessous > spec > prototype > PNG  
**État** : en cours (F01 à F04 livrées, lots L1 et L2 ; F05 à F10 à faire, maquettes à valider)  
**Méthode** : pas d'ADR (décision du porteur) ; maquette HTML validée avant chaque écran codé ; les ajouts de modèle sont décrits dans la feature concernée.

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
- **Charges transverses** = % par fonction × build (interne + externe), imputées en structure : aucun € ajouté à l'initiative, seulement de la charge sur les pools transverses.

## Features

| Feature | Titre | Spec | État |
| --- | --- | --- | --- |
| UX-E04-F01 | Exercice et paramètres (enveloppes, charges fixes, TJ, capacités, transverses) | § 2 | fait (lot L1) |
| UX-E04-F02 | Modèle de montants : sous-enveloppes, coût total, run, phasage, part de l'exercice, report | § 3, § 9 | fait (lot L1) |
| UX-E04-F03 | Mode édition et historique par objet | § 6 | fait (lot L2) |
| UX-E04-F04 | Snapshots : prendre, comparer, restaurer, acter en décision | § 6 | fait (lot L2), purge des snapshots non implémentée |
| UX-E04-F05 | Grille d'arbitrage : colonnes, deux affichages, ordre, cumul et flottaison, sélection multiple, alertes | § 4 | à faire |
| UX-E04-F06 | Étaler et réduire | § 4.3, § 4.4 | à faire |
| UX-E04-F07 | Fiche initiative commune : Arbitrer, Détail, Réduire | § 5 | à faire |
| UX-E04-F08 | Cadre commun des vues : barre de vue, bandeau en accordéon, infobulles | § 3 bis | à faire |
| UX-E04-F09 | Roadmap pendant la campagne : simplifiée, budget, capacitaire en ETP, lissage | § 7, § 8 | à faire |
| UX-E04-F10 | Passage d'exercice : engagé reconduit, run induit vers run existant | § 9 | à faire |

### Lotissement

| Lot | Features | Pourquoi ensemble |
| --- | --- | --- |
| L1 | F01, F02 | Domaine et paramètres : le contrat commun, en séquence |
| L2 | F03, F04 | Écriture directe et retour arrière, avant tout écran qui modifie |
| L3 | F05, F06, F07 | La grille, ses deux gestes d'arbitrage et la fiche qu'elle ouvre |
| L4 | F08, F09 | Le cadre commun des vues et les trois vues Roadmap |
| L5 | F10 | Clôture et ouverture d'exercice |

## Ce que l'epic remplace

- **UX-E02** (brouillon de roadmap) : abandonnée, non fusionnée. À reprendre en écriture directe dans F09 : les gestes sur la roadmap (glisser un « à placer » pour le dater, allonger un bloc). Les notes et post-it d'UX-E02-F03 sont hors de cet epic.
- **UX-E03** (budget et capacité) : non fusionnée. Remplacées : lignes capex / opex / revex et leurs enveloppes, vue capacitaire en squads et son verdict (allonger, staffer), chiffrage en développeurs par trimestre et coefficient 1,8, brouillon identique à la roadmap. **Réutilisables** (à reporter à la main, pas de fusion) : mécanisme d'extension `budget` et permissions, `formaterMontant` (k€ / M€), exercice fiscal paramétrable, phasage linéaire, bande de portefeuille et bulles de coût de la roadmap, en-tête chiffrage de la fiche, champ `demarrage`, priorité modifiable sur place et sélection multiple « Démarrer en… » (UX-E03-F08).
- **L5-E01** (capacité en squads) : n'est pas utilisée dans la campagne. Gabarits, squads et développeurs restent en l'état pour l'opérationnalisation ultérieure ; aucune régression demandée.

## Correspondance prototype → application

| Écran du prototype | Accueil dans l'application | Écart |
| --- | --- | --- |
| `index.html` (exercice, état de la campagne) | page `budget` (nouvelle rubrique « Exercice ») | à créer |
| `parametres.html` | page `budget`, onglet Paramètres ; composants `socle/Carte`, `socle/Tableau` | à créer (remplace le paramétrage budget d'UX-E03-F01) |
| `grille.html` (deux affichages) | nouvelle page `arbitrage` ; `socle/Tableau` (sélection multiple, tri), `PastilleEditable` pour la priorité | à créer ; **conflit à trancher** : la liste `initiatives` n'est pas la grille (spec § 4) |
| `roadmap-simplifiee.html` | `pages/roadmap.vue`, `RoadmapSimplifiee.vue` | à modifier : datées seulement, compteur « à placer », glisser pour dater en édition |
| `roadmap-budget.html` | `pages/roadmap.vue`, nouveau composant de vue Budget | à créer |
| `roadmap-capacitaire.html` | `pages/roadmap.vue` ; la vue capacitaire L4-E09 (`CapaciteRoadmap.vue`) | à remplacer en campagne : ETP, pic contre moyenne, transverses |
| `snapshots.html` | `pages/scenarios.vue`, `scenarios/ClichesRoadmap.vue` (clichés L4-E08) | à modifier : snapshot = cliché, restauration, acter |
| `registre.html` | `pages/decisions.vue` (registre L4-E07), `socle/Historique.vue`, `fiches/OngletHistorique.vue` | à modifier : type « arbitrage budgétaire », historique avant → après |
| Panneau fiche (Arbitrer / Détail / Réduire) | nouveau panneau latéral commun ; `fiches/FicheBandeau.vue` pour l'en-tête | à créer |
| Barre de vue et bandeau en accordéon | nouveaux composants de mise en page | à créer |

**Conflit à signaler** : les maquettes `docs/maquettes/refonte/20` à `24` (UX-E03) montrent capex / opex / revex et la capacité en squads ; elles sont **périmées** pour la campagne. Les maquettes de cet epic seront produites et validées avant chaque écran.

## Hors périmètre

- Squads, développeurs, staffing, planification fine par lots (opérationnalisation ultérieure).
- Vue Dépendances (métro) : existe déjà, inchangée.
- Levier d'externalisation et capacité datée (non implémentés dans le prototype).
- Droits fins (restauration réservée, lecture restreinte) : tout le monde peut tout pour l'instant.

## Points ouverts (spec § 10, ne deviennent pas des stories)

- Cœur ou extension pour le macro-chiffrage en K€ ; mode sans extension Capacité.
- Purge automatique des snapshots (30 jours ?).
- Axe capex / opex en enveloppe (aujourd'hui : porté par les sous-enveloppes, agrégé sans enveloppe dédiée).
- Valeur / ROI en face du coût.
- Règle de concurrence des projets externes par ETP d'accompagnement.
- Squads comme couche de regroupement au-dessus des ETP.
- Modulation des % transverses par complexité.
- Ouverture de la fiche initiative depuis la vue capacitaire.
