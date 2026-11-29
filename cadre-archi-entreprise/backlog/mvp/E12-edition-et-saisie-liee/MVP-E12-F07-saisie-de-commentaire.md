# MVP-E12-F07 · Saisie de commentaire moderne

**Epic** : MVP-E12 · Édition et saisie liée au référentiel  
**Lot** : MVP  
**Chaîne d'agents** : dev-front → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E07-F03  
**Référence spec** : Écrans (fiches)

## Story

En tant qu'utilisateur, je veux une zone de commentaire à la bonne taille, qui grandit avec mon texte, afin d'écrire sans me battre avec le champ.

## Critères d'acceptation

- [ ] La zone occupe toute la largeur de la fiche et grandit avec le texte (bornée, puis défile), redimensionnable à la main en hauteur
- [ ] `Ctrl+Entrée` (ou `Cmd+Entrée`) envoie ; `Entrée` seule fait un retour à la ligne ; l'astuce est affichée
- [ ] Chaque commentaire a un avatar (initiales de l'auteur) et une bulle ; le compositeur montre l'avatar de l'utilisateur courant
- [ ] Bouton désactivé tant que la saisie est vide ; erreur annoncée et reliée à la zone ; saisie conservée en cas d'échec

## Règles métier

- La hauteur est ajustée par le CSSOM (la CSP interdit le style en ligne en attribut).

## Cas limites

- Très long texte : la zone défile au-delà de 280 px.
- Identifiant sans lettre : avatar « ? ».

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
