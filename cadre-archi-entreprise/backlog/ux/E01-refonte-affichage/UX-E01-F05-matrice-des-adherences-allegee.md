# UX-E01-F05 · Matrice des adhérences allégée

**Epic** : UX-E01 · Refonte de l'affichage  
**Périmètre** : Cœur (front)  
**Chaîne d'agents** : dev-front → audit  
**Dépend de** : L4-E03-F03 (matrice existante)  
**Maquette** : `docs/maquettes/refonte/15_adherences_proposition.png`, `15_adherences_comparatif.png`

## Copies d'écran

**Avant** (écran actuel) et **référence** (slide de l'utilisateur) :

![Matrice actuelle : cases colorées, panneau Lecture à droite](img/adherences-avant.webp)

![Slide de référence : la matrice des dépendances](img/slide-matrice-dependances.png)

**Après** (maquettes validées) :

![Comparatif avant / après](img/15_adherences_comparatif.png)

![Proposition : tableau, puces et popup au clic](img/15_adherences_proposition.png)

## Story

En tant qu'architecte, je veux lire la matrice des dépendances et des adhérences d'un coup d'œil et voir le détail d'une paire là où je clique, pour savoir tout de suite ce qu'il reste à traiter.

## Critères d'acceptation

- [ ] Tableau façon slide : portefeuille en cellule fusionnée, initiative avec son ID, badge de priorité, colonnes nommées (titre court sur deux lignes et ID) au lieu d'ID verticaux
- [ ] Dépendances en pastilles bleu nuit : pleine = obligatoire, vide = souhaitable ; une dépendance non tenue sur une case rosée
- [ ] Adhérence à traiter : puce avec le score, pâle sous le seuil « élevé », foncée au-dessus ; adhérence ignorée : cercle gris
- [ ] Le panneau latéral « Lecture » disparaît : trois compteurs en une ligne au-dessus du tableau, dont « N adhérences à traiter » cliquable (mène à la prochaine) ; le classement des plus adhérentes devient un bouton déroulant
- [ ] Un clic sur une puce ouvre une popup ancrée sur la case (plus de détail en bas de page), fermable par × et Échap
- [ ] Légende sur une ligne
- [ ] Les filtres existants restent disponibles

## Critères d'acceptation (Étant donné / Quand / Alors)

- Étant donné 2 adhérences non qualifiées (4 puces, car la matrice est symétrique), alors le compteur affiche « 2 adhérences à traiter ».
- Étant donné une paire qualifiée « voisinage », alors sa case porte un cercle gris et elle n'est plus comptée.
- Étant donné un clic sur une puce, alors la popup s'ouvre à côté de la case avec : les deux initiatives, le score et son seuil, l'état, les signaux détectés avec leur poids et leurs éléments.
- Étant donné la popup ouverte, quand on ouvre « À quoi correspond ce score ? », alors une note explique ce qu'est une adhérence : une suggestion de l'outil, calculée à chaque lecture, jamais stockée ; le score additionne les poids des signaux ; au-dessus du seuil, la question est posée ; rien n'est enregistré avant la réponse.
- Étant donné un écran de 1280 px, alors le tableau reste lisible sans défilement horizontal pour 10 initiatives.

## Règles métier

Aucun changement de calcul : score, seuil et signaux restent ceux de L4-E03-F01. Tout chiffre est calculé côté serveur.

## Questions ouvertes

- Les pastilles rouge (conflit) et violette (doublon) de l'ancienne légende ne sont plus créées par l'écran (voir F06) ; des paires déjà qualifiées peuvent en porter. Défaut : les afficher comme des cercles gris au détail « conflit » ou « doublon » dans la popup.
