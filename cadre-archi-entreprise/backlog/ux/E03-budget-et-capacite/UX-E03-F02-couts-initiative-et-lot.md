# UX-E03-F02 · Coûts d'initiative et de lot

**Epic** : UX-E03 · Budget et capacité de la roadmap  
**Périmètre** : Cœur (domaine, application, API, front)  
**Dépend de** : UX-E03-F01  
**Maquette** : `docs/maquettes/refonte/20_budget_initiative.png`

## Copie d'écran

![Budget d'une initiative](img/20_budget_initiative.png)

## Story

En tant qu'architecte, je veux voir le coût et la charge de chaque initiative et de chacun de ses lots, pour juger d'un coup d'œil ce qu'elle pèse.

## Critères d'acceptation

- [ ] Fonctions pures du domaine : capex (build réparti linéairement sur la période), opex (run annuel à partir du trimestre suivant la fin, au prorata de l'exercice), coût sur 3 ans (capex + 3 × opex), part de l'enveloppe du portefeuille
- [ ] Le **coût d'un lot** = charge × coût journalier de squad (F06 : ou développeurs × 1,8 × jours productifs × coût journalier) ; la somme des lots égale le build de l'initiative (écart signalé sinon)
- [ ] Formatage unique des montants : **k€ sous 1 000 k€, M€ avec une virgule au-delà** (« 420 k€ », « 1,3 M€ »), par `Intl` selon la langue
- [ ] Fiche initiative : bandeau récapitulatif (capex, opex annuel, charge, coût sur 3 ans, part de l'enveloppe), planning des lots avec **bulle charge et capex** sur chaque barre, tableau des lots avec **charge (j·h) et coût**, total et ligne opex
- [ ] Partout où une initiative est dessinée dans un planning, la bulle de coût est rappelée
- [ ] Sans build saisi, le coût est **estimé** (charge × coût moyen) et marqué comme tel ; `chiffrage_non_ferme` (RG-GAT-03) reste inchangé
- [ ] Lecture via la permission `lireBudget` (tous les rôles aujourd'hui)

## Critères Étant donné / Quand / Alors

- Étant donné `INI-001` (1 400 j·h, build 420 k€, run 60 k€/an) sur T1 à T4 FY27, alors le bandeau affiche 420 k€, 60 k€/an, 1 400 j·h et 600 k€ sur 3 ans.
- Étant donné un lot de 200 j·h (taille, sans développeurs saisis) à 300 €/j·h, alors son coût est 60 k€. *Depuis F06 : le tarif est le coût journalier de squad (700 € par défaut) ; avec des développeurs par trimestre, le coût suit la formule de F06.*
- Étant donné un build de 1 250 k€, alors il s'affiche « 1,3 M€ ».
