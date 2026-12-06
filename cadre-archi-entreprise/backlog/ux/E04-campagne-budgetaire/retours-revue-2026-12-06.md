# Retours de revue du porteur, 6 décembre 2026 (branche à valider)

Notés au fil de la revue, **non traités** : on les traite après la revue, un par un, sur décision du porteur.

| # | Retour | Statut |
| --- | --- | --- |
| RV1 | **Durée de campagne et base de travail** : une campagne (ex. T1 2027) a une durée ; on lui alloue le reste disponible de l'exercice (hors run, structure, reliquats) au prorata de cette durée. Exemple du porteur : 10 M€ restants, 5 M€ pour la campagne. Ce n'est pas ferme : on peut dépasser, c'est la base de travail. | maquette cliquable du parcours complet à valider (`docs/maquettes/campagne-budgetaire/parcours/`) ; développement suspendu jusqu'à sa validation |
| RV2 | Bouton « Arbitrage » toujours présent, sans effet. | à préciser : quel bouton (ordre « Arbitrage » de la grille, colonne « Arbitrage » des correspondances de la Roadmap, entrée de menu) ? |
| RV3 | Ouvrir un exercice « T1 2027 » est impossible quand l'exercice 2027 existe : bloqué. La gestion prévisionnelle du trimestre n'est pas claire. Lié à RV1 : la maquette propose une campagne (trimestre, semestre) à l'intérieur de l'exercice annuel, pas un second exercice. | traité avec RV1 : une campagne est une période de l'exercice, pas un second exercice |
| RV4 | Grille d'arbitrage, en-tête sur deux lignes : couleurs « pas ouf », contraste à améliorer entre groupes de colonnes et sous-colonnes. Constaté sur la capture : les séparateurs du premier niveau ne tombent pas sur ceux du second (« Enveloppe totale » s'arrête avant « Report »), en-têtes gris sur gris peu lisibles, pastille « Socle technique » sur deux lignes. | proposition dans la maquette `parcours/grille.html` |
| RV5 | 20 initiatives ajoutées n'apparaissent pas dans la campagne. Cause : règle RG-BUD-19, une initiative n'entre dans la campagne que si elle a un statut budget **et** au moins une sous-enveloppe ; une initiative créée sans montant est invisible, sans aucun signal. Piste à arbitrer : afficher « N initiatives sans budget » avec un accès pour les chiffrer, ou les faire entrer en « entrant roadmap » à montant nul. | noté |
| RV6 | Fiche initiative, carte « Sous-enveloppes » : les totaux « 158 · 0   0 · 0 » et « 108 · 50   0 · 0 » (capex · opex, interne · externe) méritent un petit tableau (lignes capex, opex, interne, externe ; colonnes total et part 2028). Constaté aussi : un second chiffre sans libellé après l'accompagnement (« 8 0 ») et le coût total (« 158 0 »), sans doute la part 2028. | noté |
| RV7 | Pouvoir ouvrir une campagne à l'année **et** au trimestre : une campagne annuelle ouverte pour projeter n'empêche pas de traiter les portefeuilles à leur cadence, trimestrielle ou semestrielle. | maquette du parcours (campagne annuelle + campagnes de période par portefeuille) |
| RV8 | En édition sur une campagne, on ne peut pas modifier les dates de démarrage ni les priorités ; la Roadmap doit rester éditable sur une campagne trimestrielle. | maquette du parcours (grille, fiche, Roadmap éditables) |
| RV9 | Il manque la partie valeur et TCO pour qualifier la réalisation du trimestre et de l'année (note de vision §2.3, §3, §4). | maquette du parcours, page Réalisation ; rouvre en partie la piste gelée, à la demande du porteur |
| RV10 | « La maquette est beaucoup plus claire que ce qu'on a dans l'appli. » | à garder comme cible du développement |
| RV11 | Roadmap : un clic sur une initiative renvoie vers la grille. | maquette : la fiche s'ouvre à droite sans quitter la Roadmap (fiche commune grille / Roadmap) |
| RV12 | Qualifier la valeur : combien d'initiatives métier et techniques, par portefeuille, pour montrer la valeur métier sans oublier le socle. Familles : Métier, Technique : réduction de la dette, Technique : socle, Réglementaire. | maquette, page Réalisation ; à trancher : l'initiative porte `origine` et `categorie`, aucun ne sépare dette et socle |
| RV13 | Page Réalisation : la lecture croisée coût × valeur en cartes est redondante ; garder la liste, avec l'analyse en texte sous le nom du portefeuille. | maquette |
| RV14 | Trop de tableaux : agréger les familles dans la barre (% dedans, K€ au-dessus), ajouter features livrées / attendues et nombre de releases, lecture budgétaire de l'exercice en pleine largeur. Source des features et releases : JIRA par MCP, à voir plus tard. | maquette ; source JIRA notée, non traitée |
| RV15 | TCO : chiffrer un niveau de qualité moyen des applications engagées, et dire si le score global du SI monte ou descend ; socle et décommission ont normalement un effet positif. | maquette : santé technique et adéquation (notes sur 5 de la fiche application) pondérées par le TCO, contribution par levier |
| RV16 | Familles en branches de même largeur, en-tête puis valeur (variante B retenue : jauge fine sous la valeur). | maquette |
| RV17 | Lecture en branches peu lisible : variante C retenue (une ligne par portefeuille, mêmes colonnes pour tous, une valeur forte par case), analyse à gauche sous le nom du portefeuille comme en B. | maquette |
| RV18 | Roadmap, vue Simplifiée : mettre les portefeuilles en vision. | maquette : initiatives regroupées par portefeuille, avec en-tête (cadence, enveloppe, retenu, projeté, atterrissage) |
| RV19 | Roadmap, vues Budget et Capacitaire : au clic, le détail s'ouvrait dans un panneau à droite (L6). | maquette : panneau à droite (détail du trimestre, initiatives cliquables vers la fiche) |
| RV20 | Tous les tableaux sont triables. | maquette : clic sur un en-tête (croissant, décroissant, ordre d'origine), totaux et séparateurs restent en place ; la grille se retrie et recalcule cumul et base ; lecture par portefeuille triable |
| RV21 | Campagne annuelle modifiable sur ce qui n'est pas engagé : ex. fin T1, projection +500, on réarbitre au global puis on fixe les sujets de T2. | tranché : rien n'est figé, un sujet engagé peut s'arrêter, tout reste modifiable ; l'annuelle reste ouverte toute l'année et donne la vision fine du trimestre et des impacts à plus long terme. Pas de changement de maquette (déjà le cas). Non tranché : pré-remplir la campagne T2 depuis l'annuelle, snapshot de révision |
| RV22 | Une campagne annuelle ne se clôture qu'à la fin. | maquette : clôturable une fois toutes les campagnes de période clôturées ; vaut clôture de l'exercice (snapshot `cloture_exercice`) et prépare le passage à 2028 |
| RV23 | Roadmap, vues Budget et Capacitaire : sous les graphes, il y avait le détail en tableaux (L6). | maquette : tableau par portefeuille et par trimestre (K€ ou ETP, rouge au-dessus de la capacité), fonctions transverses en Capacitaire ; maquette limitée à 2027, l'appli va sur 8 trimestres |
| RV24 | ETP et fonctions transverses : arrondir à l'entier supérieur, afficher la valeur calculée en petit (0,35 → 1, 0,35 en petit), retenir l'entier. | maquette ; à trancher : niveau d'arrondi (initiative, portefeuille ou total), car les entiers ne s'additionnent pas (5 + 4 ≠ 8) |
| RV25 | Bascule Grille / Roadmap peu claire : la Roadmap ouvre d'autres fonctions, ce sont deux fonctions différentes, pas deux affichages. | maquette : étapes 1 · Arbitrer (grille), 2 · Planifier (Roadmap), 3 · Clôturer, à la place de la bascule Grille / Roadmap et du bouton de clôture |
| RV26 | Clôture de campagne : le snapshot de clôture est un snapshot final, pas de travail ; motif de l'écart facultatif mais fortement conseillé (« les choses obligatoires sont un frein à l'usage ») ; annuelle clôturable en fin d'exercice seulement (confirmé) ; la campagne suivante hérite d'un reliquat. | tranché, maquette : « Snapshot final », motif facultatif avec phrase de conseil, reliquat hérité (base − retenu, négatif si dépassement) affiché à côté de la base au prorata (clôture, Budget). Reste à trancher : l'atterrissage compte-t-il la base avec reliquat ou au prorata ? Attention : « reliquats » désigne déjà les engagés de 2026 dans le disponible. |

## RV1 : pilotage de l'atterrissage (ajout du porteur)

Si la campagne prend 3 au lieu de 2,5, on projette déjà, à périmètre constant, +0,5 sur l'exercice, et cela doit apparaître pendant le traitement de la campagne. Conséquence dans la maquette du parcours : la base est un prorata **fixe** de l'année (et non recalculé sur le reste), l'atterrissage = retenu + base des mois restants.

## Réponses par défaut de la première maquette (remplacées sur le point 2 par la maquette du parcours)

1. Base de travail = reste disponible à l'ouverture × durée de la campagne ÷ durée restante de l'exercice (3 mois en T1 : 2,5 M€ sur 10 M€ ; 6 mois : 5 M€).
2. Prorata sur le temps restant : la base se recalcule à chaque campagne ; un dépassement ou un reliquat se répercute sur les suivantes.
3. Consomme la base : le build de l'exercice des initiatives retenues pendant la campagne.
4. Même prorata par enveloppe de portefeuille et pour la réserve.
5. Base toujours calculée, pas de correction à la main.
6. Durée : trimestre, semestre ou année.
7. Jamais de blocage : dépassement affiché, le reste disponible de l'exercice reste la seule limite.
