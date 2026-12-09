# UX-E04-F05 · Grille d'arbitrage

**Epic** : UX-E04 · Campagne budgétaire  
**Périmètre** : extension Budget (colonnes en € ; la grille sans € relève du point ouvert cœur / extension) ; application, API, front  
**Spec** : § 4.1, § 4.2, § 4.5 à § 4.7  
**Dépend de** : F01, F02, F03  
**Prototype** : `grille.html` ; maquettes `img/grille-v6-classique.png`, `img/grille-v6-par-portefeuille.png`

![Grille, affichage classique](img/grille-v6-classique.png)

## Story

En tant qu'architecte en séance d'arbitrage, je veux voir toutes les demandes de l'exercice dans une grille, les prioriser, les dater et voir jusqu'où le budget va, pour décider par quoi on commence.

## Critères d'acceptation

- [ ] **Écran propre à l'exercice** (page `arbitrage`), distinct de la liste des initiatives et de la roadmap
- [ ] **Colonnes** (en-tête sur deux lignes) : ☐ · 🔍 · ID · Initiative · Ptf · Prio | **Planification** : Démarrage · Durée | **Budget de l'exercice** (mis en avant) : Build ✎ · Total (dont run) · Cumul | **Enveloppe totale** : Coût total ✎ · Report N+1. Montants avec unité (K€)
- [ ] Composition (sous-enveloppes, interne / externe, accompagnement, j/h) et run détaillés **masqués**, accessibles par 🔍 (F07) et agrégés en en-tête de groupe
- [ ] **Ordre par défaut : construction** (reliquats, puis initiatives datées par trimestre de démarrage avec la priorité en départage, puis « à placer », puis non retenues) ; ordre **arbitrage** (par priorité) disponible ; **tri** par clic sur chaque en-tête
- [ ] **Cumul et ligne de flottaison** suivent l'ordre et les filtres affichés, jusqu'au disponible (classique) ou jusqu'à l'enveloppe du portefeuille ou la réserve (par portefeuille) ; libellé « les lancements suivants ne sont plus financés » ; reliquats et non retenues hors cumul
- [ ] **Lignes non datées** en italique, montant provisoire (trimestre souhaité), cumul marqué « provisoire »
- [ ] **Deux affichages** : classique (flottaison sur le disponible) ; par portefeuille, avec un en-tête de groupe sur deux lignes (enveloppe ou « sur réserve », total, écart, report, dont provisoire ; charge agrégée interne ≈ j/h, externe, accompagnement, run, **capacité ETP par trimestre** datées / capacité, et avec les « à placer » entre parenthèses) et une flottaison par groupe
- [ ] **Bandeau** (F08) au-dessus : enveloppe globale, disponible, total ferme, avec « à placer », écart, tableau par enveloppe, capacité par trimestre
- [ ] **Dater et prioriser** : démarrage « À placer… » (pointillé) ou trimestre choisi, trimestre souhaité affiché à titre indicatif ; priorité modifiable sur place ; **sélection multiple** : *Démarrer en [trimestre]*, *Priorité*, *Remettre « à placer »*
- [ ] **Filtres** : portefeuille, priorité, planification (datées / à placer), ordre ; conservés quand on bascule vers la Roadmap
- [ ] **Alertes** (jamais de blocage) : ↑P1 sur une initiative datée non P1, plafond de P1, P1 non qualifiée, dépendance non tenue (⛓), N priorisées à placer, cadre / contenu (Σ lots > coût total, lots au-delà de la fin, lots actifs sur une non retenue)
- [ ] **Reliquats engagés** en tête, marqués 🔒, contestables (arrêt, réduction)
- [ ] Modifications seulement en mode édition (F03) ; aucun texte en dur ; aucun calcul dans le front

## Critères Étant donné / Quand / Alors

- Étant donné le disponible de 2 205 K€ et les datées cumulant 2 080 K€, quand la ligne suivante porte le cumul à 2 675 K€, alors la flottaison passe entre les deux.
- Étant donné un filtre « Digital », alors le cumul et la flottaison sont recalculés sur Digital seul, contre l'enveloppe Digital en affichage par portefeuille.
- Étant donné 4 initiatives cochées, quand je choisis « Démarrer en T2 2027 », alors elles sont datées et sortent de la zone provisoire.
- Étant donné une initiative P2 datée, alors l'alerte ↑P1 s'affiche sur sa ligne, sans changement automatique.

## Questions ouvertes

- Grille sans l'extension (cœur, sans colonnes en €) : dépend du point ouvert cœur / extension.
