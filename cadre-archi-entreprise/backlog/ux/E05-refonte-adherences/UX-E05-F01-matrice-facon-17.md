# UX-E05-F01 · Mise en page et matrice façon 17

**Epic** : UX-E05 · Refonte des adhérences  
**Périmètre** : Cœur (front pur : `pages/adherences.vue`, `components/adherences/*`, `utils/adherences.ts`, locales)  
**Maquette** : `docs/maquettes/refonte/17_matrice_slide.html` (fait foi), 15 en cas de silence

## Story

En tant qu'architecte, je veux lire la matrice des dépendances et des adhérences comme ma slide de référence, d'un coup d'œil, sur une seule carte, pour voir tout de suite ce qui reste à traiter.

## Critères d'acceptation

- [ ] **Une seule carte** « Adhérences et dépendances » ; les cartes latérales « Lecture » et « Assistant » disparaissent
- [ ] **Une ligne de bandeau** : à gauche les pastilles « N adhérences à traiter » (orange, mène à la prochaine adhérence par score décroissant), « N conflits de priorité », « N dépendances non tenues » ; à droite les boutons « Classement ▾ » (déroulant des initiatives les plus adhérentes) et « Filtres » (déplie les filtres existants, inchangés)
- [ ] **En-têtes de colonnes horizontaux**, fond marine, nom en gras sur 2 à 3 lignes, ID mono dessous, `table-layout: fixed` ; colonnes « Portefeuille », « Projet → dépend de », « Prio »
- [ ] **Lignes** : titre en gras et ID mono dessous ; priorité dans sa colonne ; portefeuille fusionné, horizontal, large ; filets entre lignes, trait épais entre portefeuilles ; diagonale en aplat
- [ ] **Symboles** : disque plein marine (dépendance obligatoire), anneau 2 px (souhaitable), case rosée (conflit de priorité, infobulle « Prérequis obligatoire moins prioritaire que le projet »), **puce arrondie avec le score** dans une case non teintée pour une adhérence à traiter (à côté d'un disque éventuel), cercle gris pour une adhérence ignorée ; plus aucune case teintée par le score ni de glyphe « ● ○ » dans les locales
- [ ] **Légende sur une ligne** (5 entrées de 17)
- [ ] **Bloc rosé** « Conflits de priorité : INI-006 (P0) dépend de INI-007 (P1) · … — chaque conflit se traite par un arbitrage de priorité ou en relevant la priorité du prérequis », calculé à partir des dépendances et priorités déjà servies
- [ ] Tient en 1 600 px sans défilement horizontal jusqu'à 12 initiatives ; au-delà, défilement de la seule matrice
- [ ] Aucune couleur en dur (les couleurs de priorité passent en variables de thème) ; aucun texte en dur ; accessibilité (en-têtes `scope`, libellés des symboles)
- [ ] Tests : structure (un bandeau, légende à 5 entrées, bloc de conflits), symboles par état

## Exemple

- Étant donné INI-006 (P0) qui dépend obligatoirement de INI-007 (P1), alors la case est rosée avec un disque, la pastille compte 1 conflit et le bloc rosé cite « INI-006 (P0) dépend de INI-007 (P1) ».
