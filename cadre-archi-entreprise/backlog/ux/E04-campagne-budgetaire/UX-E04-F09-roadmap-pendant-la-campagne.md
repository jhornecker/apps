# UX-E04-F09 · Roadmap pendant la campagne : simplifiée, budget, capacitaire

**Epic** : UX-E04 · Campagne budgétaire  
**Périmètre** : extension Budget (vue Capacitaire : extension Capacité) ; domaine, application, API, front  
**Spec** : § 7, § 8  
**Dépend de** : F02, F03, F07, F08  
**Prototype** : `roadmap-simplifiee.html`, `roadmap-budget.html`, `roadmap-capacitaire.html` ; captures dans `img/`

![Roadmap budget](img/roadmap-budget.png)
![Roadmap capacitaire](img/roadmap-capacitaire.png)

## Story

En tant qu'architecte, je veux voir l'effet de l'arbitrage sur la roadmap, sur le budget par trimestre et sur la capacité interne, pour corriger avant de figer.

## Critères d'acceptation

### Simplifiée
- [ ] N'affiche **que ce qui est daté** ; compteur « N à placer » par portefeuille
- [ ] En édition, les « à placer » apparaissent en **pointillé** à leur trimestre souhaité et **se glissent pour être datés** (écriture directe, reprise des gestes d'UX-E02 sans brouillon) ; un étalement allonge le bloc
- [ ] Clic sur un bloc : fiche commune, onglet Arbitrer (F07)

### Budget
- [ ] Consommé par trimestre (build interne + externe + accompagnement), **empilé par portefeuille**, reliquats engagés distingués, **run induit en sus**, face au repère budget ÷ 4 ; séparation « exercice suivant »
- [ ] Indicateurs : budget projets de l'exercice (disponible + reliquats), projeté, écart, run induit, déjà engagé sur N+1
- [ ] Tableau par portefeuille × trimestre (total, enveloppe, écart) ; « Ce qui pèse déjà sur N+1 » (run induit → run existant, engagé reconduit)
- [ ] Agrégat capex / opex de l'exercice, à titre d'information (sous-enveloppes)

### Capacitaire (ETP)
- [ ] **Besoin interne empilé par portefeuille**, capacité, **moyenne de charge** (trimestres non vides), **plafond de montée** trimestre à trimestre ; sélecteur de portefeuille ; vue globale qui dit explicitement « pas de compensation entre portefeuilles »
- [ ] Indicateurs : pic / moyenne, trimestres au-dessus de la capacité, plus forte montée / descente, **coût du pic** (ETP temporaires × coût d'intégration × TJ), **tendance** (croissance durable → recrutement ; pic → régie ou forfait temporaire)
- [ ] Tableau par portefeuille et **pools transverses** (% · capacité, charge par trimestre)
- [ ] **Proposition de lissage par l'IA** (via le port `Assistant`, en brouillon de proposition, appliquée seulement par un humain en mode édition) : décaler P2 / P3 des pics vers les creux en respectant les dépendances, **jamais les P1**
- [ ] **Ni squads ni développeurs** : la capacité est en ETP

### Commun
- [ ] Commutateur Grille ↔ Roadmap, filtres conservés ; bandeau et barre de F08 ; infobulles

## Critères Étant donné / Quand / Alors

- Étant donné Finance (capacité 4 ETP) avec 5,3 ETP en T1 et T2, alors ces trimestres sont marqués au-dessus de la capacité, sans compensation par Data sous-chargé.
- Étant donné une proposition de lissage, alors aucune P1 n'est déplacée et rien n'est écrit tant qu'un humain ne l'applique pas.
