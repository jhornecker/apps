# UX-E03-F05 · Vue capacitaire graphique de la roadmap

**Epic** : UX-E03 · Budget et capacité de la roadmap  
**Périmètre** : Cœur (domaine, application, API, front) ; extensions Budget et Capacité (L5-E01)  
**Dépend de** : UX-E03-F01  
**Maquette** : `docs/maquettes/refonte/24_capacite_roadmap.png`

## Copie d'écran

![Vue capacitaire de la roadmap](img/24_capacite_roadmap.png)

## Story

En tant qu'architecte, je veux voir d'un coup d'œil si la capacité de chaque portefeuille tient la roadmap, pour décider d'allonger, de staffer ou de supprimer, sans affecter de squads initiative par initiative.

## Critères d'acceptation

- [ ] Un bouton **Capacité** à côté du sélecteur d'exercice, qui bascule la roadmap entre **Planning** et **Capacité**, visible seulement si l'extension `capacite` est active (la vue exige aussi l'extension `budget` pour le coût des squads)
- [ ] **Un histogramme trimestriel par portefeuille** (8 trimestres) : besoin en développeurs, tous projets confondus, **sans détail ni couleur par initiative** ; la part au-dessus de l'enveloppe en rouge
- [ ] L'**enveloppe** est un trait horizontal : plein pendant les 4 trimestres d'engagement des squads, pointillé ensuite (« à renouveler ») ; composition des squads dans l'en-tête (« 4 squads (4 + 4 + 4 + 4) · 16 dev »)
- [ ] **Verdict par portefeuille** selon la plus longue période au-dessus de l'enveloppe : aucun dépassement ; **1 trimestre** → « Allonger l'initiative » ; **3 trimestres ou plus** → « Staffer ou supprimer » ; entre les deux → « À arbitrer : décaler ou staffer ». Seuils paramétrables (F02)
- [ ] **Bandeau récapitulatif** : squads en enveloppe, besoin soutenu, écart par portefeuille, trimestres au-dessus de l'enveloppe, coût des squads ; tuiles de verdict par portefeuille
- [ ] **Jamais d'agrégat entre portefeuilles** : le besoin d'un portefeuille ne se compense pas avec la marge d'un autre
- [ ] Squad de 3 à 5 développeurs, répartition à parts égales au-delà de 5 (6 dev = 2 squads de 3) ; **dimensionnement sur la charge soutenue**, jamais sur un pic
- [ ] **Aide à la décision seulement** : la vue ne propose ni n'applique aucune modification ; l'arbitrage est manuel, en modifiant la roadmap (brouillon UX-E02)
- [ ] Calcul dans le domaine, aucune IA ; réutilise les paramètres de capacité de L5-E01 (besoin d'un portefeuille par trimestre = Σ charge ÷ nombre de trimestres ÷ jours productifs d'un développeur par trimestre ; `jours_productifs_trimestre`, `focalisation`, `dev_nominal`, `dev_max`, `engagement_min_mois`)

## Critères Étant donné / Quand / Alors

- Étant donné Digital (enveloppe 16 dev) dont le besoin est de 29, 29 puis 20 dev sur trois trimestres consécutifs, alors le dépassement dure 3 trimestres et le verdict est « Staffer ou supprimer ».
- Étant donné Finance (enveloppe 9 dev) avec un pic de 11 dev pendant 1 trimestre, alors le verdict est « Allonger l'initiative ».
- Étant donné Socle au-dessus de l'enveloppe pendant 2 trimestres, alors le verdict est « À arbitrer ».
- Étant donné l'extension Capacité inactive, alors le bouton Capacité n'est pas affiché.
