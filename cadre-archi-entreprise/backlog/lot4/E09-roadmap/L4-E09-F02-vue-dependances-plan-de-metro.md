# L4-E09-F02 · Vue dépendances en plan de métro, correspondances, matrice des flux

**Epic** : L4-E09 · Roadmap  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (F03 : extension Capacité)  
**Chaîne d'agents** : refinement → architecte-lld (court) → dev-front → audit  
**Parallélisable** : oui  
**Dépend de** : L4-E09-F01, L4-E02-F02  
**Référence spec** : `docs/spec-roadmap.md` › Écran : roadmap › Vue dépendances, en plan de métro  
**Maquette** : `docs/maquettes/roadmap/06_roadmap_dependances.png` (la même image est citée sous le nom `08_roadmap_dependances.png`)

## Story

En tant que DSI, je veux voir les dépendances entre portefeuilles comme des correspondances de métro.

## Critères d'acceptation

- [x] Initiative = tronçon (démarrage → livraison), couleur du portefeuille
- [x] Correspondance tenue : vert pointillé avec marge ; non tenue : rouge, ruban d'écart et cercle fantôme de la date tenable, aucune flèche qui remonte le temps
- [x] Initiatives sans dépendance masquées (nombre et lien « afficher ») ; nœuds signalés
- [x] Liste des correspondances avec « Proposer un arbitrage » (L4-E07-F02) ; matrice des flux entre portefeuilles
- [x] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; **écran lancé dans Chrome headless** (page isolée Vite sur l'API réelle en mémoire), capturé et comparé à la maquette 06 ; pas de capture Playwright (non installé)

## Règles métier

Règles citées : RG-DEP-06. Sources : `docs/spec-roadmap.md` › Écran : roadmap › Vue dépendances, en plan de métro.

1. **Correspondance** (RG-DEP-06) : une dépendance **entre portefeuilles**, évaluée sur la composition affichée ; son écart et sa date tenable viennent de `calculerDependances`. Les dépendances d'un même couple d'initiatives sont regroupées (la plus grave porte l'état) ; celles internes à un portefeuille, ou vers une décision, n'en sont pas.
2. **Tenue** : vert pointillé, **marge** en mois (trimestres entre la fin de celle qui fournit et le début de celle qui attend, × 3). **Non tenue** : rouge, écart en mois (trimestres manquants × 3), **aucune flèche qui remonte le temps** : trait vertical à la livraison, ruban d'écart, cercle fantôme à la date tenable. **Classée** par une dérogation acceptée : neutre, comptée à part.
3. **Masquées** : les initiatives sans correspondance ni adhérence en chevauchement ; leur nombre est dit, « afficher » les montre.
4. **Nœud** : au moins une correspondance et une adhérence ; « nœud ×N ».
5. **Matrice des flux** : lignes = qui fournit, colonnes = qui attend ; cases rouges (non tenue), vertes (tenue) ; le portefeuille « au centre » est celui qui touche strictement le plus de correspondances.
6. **« Proposer un arbitrage »** : brouillon de décision d'arbitrage (L4-E07-F02), jamais soumis par la machine, architecte seul ; l'écart en jours (× 90) est passé à la commande.
7. Lecture seule ; tout chiffre calculé par du code ; aucune IA.

## Cas limites

- Aucune correspondance : message « Aucune correspondance entre portefeuilles », matrice vide, aucune erreur.
- Tronçon hors fenêtre ou masqué : pas de tracé ; la correspondance reste dans la liste.
- Correspondance non évaluable (période manquante) : « à surveiller », trait neutre, pas d'écart.
- Même rangée pour celle qui fournit et celle qui attend : le palier passe sous la ligne.
- Date tenable absente ou hors fenêtre : fantôme près du démarrage.
- Lecteur : voit tout, pas « Proposer un arbitrage ».

## Questions ouvertes

1. Écart et marge en mois = trimestres × 3 (hypothèse 6 et 7 de l'epic) ; la maquette montre « −12 mois » et « marge +9 mois ».
2. Nom de l'application dans l'étiquette d'adhérence (« même appli CRM » de la maquette) : non porté par la lecture ; « adhérence » seul.
3. Phrase d'optimisation de la maquette (« Pour tenir les deux correspondances : décaler… ») : non spécifiée, non produite.

## Définition de terminé

- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible (relecture par l'auteur, rôle `audit`)
