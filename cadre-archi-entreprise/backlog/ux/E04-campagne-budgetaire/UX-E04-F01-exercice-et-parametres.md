# UX-E04-F01 · Exercice et paramètres

**Epic** : UX-E04 · Campagne budgétaire  
**Périmètre** : extension Budget (capacités : extension Capacité) ; domaine, application, API, front  
**Spec** : § 2  
**Prototype** : `parametres.html`, `index.html` ; capture `img/parametres.png`

![Paramètres de l'exercice](img/parametres.png)

## Story

En tant qu'architecte, je veux poser une fois le cadre d'un exercice (enveloppes, charges fixes, TJ, capacités, transverses), pour que chaque écran de la campagne calcule le disponible et la capacité sur les mêmes chiffres.

## Critères d'acceptation

- [ ] Nouvel objet **Exercice** (un par année budgétaire, ex. « Budget 2027 »), stocké en fichier `.md` avec historique ; exercice fiscal paramétrable (début de mois, janvier par défaut)
- [ ] **Enveloppes** : globale ; par portefeuille, optionnelle ; la **réserve non affectée** est calculée (disponible − Σ enveloppes de portefeuille) ; alerte si Σ portefeuilles > disponible
- [ ] **Charges fixes** : frais de structure ; run existant, **global uniquement** (centralisé) ; le run nouveau de l'année porté par les projets d'un portefeuille se défalque de l'enveloppe de ce portefeuille, pas du run existant
- [ ] **Disponible pour les nouvelles demandes** = enveloppe − frais de structure − run existant (dont run induit de N−1) − reliquats engagés (part de l'exercice), calculé dans le domaine et affiché avec son détail
- [ ] **TJ moyen interne global** (salariés et régie confondus, 700 € par défaut), surchargeable par portefeuille ; TJ vide = TJ global
- [ ] **Capacité interne en ETP par portefeuille** ; jours productifs par ETP et par an (200 par défaut)
- [ ] **Transverses** : fonctions (architecture 5 %, sécurité 3 %, DevOps 5 %, production 5 %, data 3 %, PMO 2 % par défaut), % du build et capacité ETP de chaque pool ; ajout et désactivation d'une fonction
- [ ] **Lissage** : plafond de montée en charge par trimestre (20 %), coût d'intégration d'un ETP (20 j) ; **accompagnement** de l'externe (15 %)
- [ ] Un portefeuille **sans enveloppe** puise dans la réserve et y est comparé (pas sous les radars)
- [ ] Modifiable en **mode édition** seulement (F03) ; chaque révision tracée dans l'historique de l'exercice (avant → après)
- [ ] Extension Budget inactive : aucune trace ; aucun texte en dur

## Critères Étant donné / Quand / Alors

- Étant donné une enveloppe de 7,2 M€, une structure de 1,5 M€, un run existant de 2,6 M€ et 895 K€ de reliquats, alors le disponible vaut 2,21 M€.
- Étant donné des enveloppes Digital 900, Finance 400, Data 600 et Socle sans enveloppe, alors la réserve non affectée vaut 2 205 − 1 900 = 305 K€ et Socle est comparé à 305 K€.
- Étant donné Σ enveloppes de portefeuille > disponible, alors une alerte s'affiche, rien n'est bloqué.

## Questions ouvertes

- Révision d'enveloppe en cours d'exercice (révision, transfert, engagement) arbitrée par une instance : tracée ici, actée au registre par un snapshot (F04). Un écran dédié aux transferts est-il utile, ou la saisie directe suffit-elle ?
