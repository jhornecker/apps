# UX-E04-F02 · Modèle de montants : sous-enveloppes, coût total, run, phasage

**Epic** : UX-E04 · Campagne budgétaire  
**Périmètre** : extension Budget ; domaine, application, API, fichiers  
**Spec** : § 3, § 8 (charge interne), § 9 ; décisions du porteur (sous-enveloppes, run)  
**Dépend de** : F01

## Story

En tant que porteur d'une initiative, je veux la chiffrer à grosse maille (un coût total, découpable en sous-enveloppes typées, et un run), pour que la campagne calcule ce qu'elle pèse sur l'exercice, ce qu'elle reporte et la capacité interne qu'elle consomme.

## Critères d'acceptation

- [ ] **Sous-enveloppes** sur l'initiative : `libelle`, `montant` (K€), `nature` (`capex` | `opex`), `source` (`interne` | `externe`). Sans découpage : une sous-enveloppe par défaut, capex interne, égale au coût total
- [ ] **Coût total demandé** = Σ sous-enveloppes + accompagnement ; **coût total alloué** = demandé par défaut, ne change que par une réduction explicite (F06)
- [ ] L'**accompagnement** : tout montant externe (forfait) appelle 15 % d'accompagnement **interne, ajouté** au coût total ; ligne calculée, pas saisie. Coût total demandé = Σ sous-enveloppes + accompagnement
- [ ] **Run** à part : montant annuel (€/an, négatif possible pour un décommissionnement), date de début (défaut : livraison ; modifiable, ex. licences dès le démarrage), nature légère (licences, TMA, hébergement, autre). **Le projet porte son run nouveau pendant un an** ; l'exercice suivant, il passe au run existant (F10)
- [ ] **Phasage** linéaire par trimestre depuis le démarrage, ou depuis le trimestre souhaité tant que l'initiative n'est pas datée (montant alors **provisoire**) ; **part de l'exercice** et **part antérieure** en découlent ; le reste part en **report N+1**
- [ ] Une ligne s'additionne de tête : build exercice + run exercice = total exercice ; part antérieure + build exercice + report N+1 = coût total
- [ ] **Charge interne** (ETP par trimestre) = part du trimestre × (internes + accompagnement) ÷ TJ du portefeuille ÷ jours productifs par trimestre ; affichée aussi en j/h. Le run ne consomme pas de capacité
- [ ] **Charge transverse** = % par fonction × build (interne + externe), surchargeable par initiative ; imputée en structure (aucun € ajouté)
- [ ] Agrégats **capex / opex** par portefeuille et par exercice, sans enveloppe dédiée (axe d'information)
- [ ] **Statut budget** : entrant roadmap (demande brute), qualifiée (après porte A), engagée (go budget, porte B), non retenue (écartée, conservée, reprenable l'année suivante)
- [ ] Toutes les fonctions sont **pures, dans le domaine**, testées ; champs omis du fichier tant qu'ils sont vides, sans migration ; montants entiers en euros
- [ ] Formatage unique des montants (k€ / M€), repris d'UX-E03

## Critères Étant donné / Quand / Alors

- Étant donné deux sous-enveloppes (480 interne, 160 externe) et un TJ de 700 €, alors l'accompagnement vaut 24 K€, le coût total 664 K€ et la charge interne 480 + 24 = 504 K€ ≈ 720 j/h.
- Étant donné une initiative de 730 K€ sur 4 trimestres démarrant au T1, alors 182,5 K€ par trimestre et rien en report.
- Étant donné une initiative démarrée au T3 de l'exercice précédent sur 4 trimestres, alors la moitié est en part antérieure et l'autre moitié dans l'exercice.
- Étant donné une initiative non datée souhaitée au T2, alors ses montants de l'exercice sont calculés depuis le T2 et marqués provisoires.

## Questions ouvertes

- Phasage différent par sous-enveloppe (ex. licences opex au démarrage) : hors périmètre, toutes les sous-enveloppes suivent le même phasage linéaire.
