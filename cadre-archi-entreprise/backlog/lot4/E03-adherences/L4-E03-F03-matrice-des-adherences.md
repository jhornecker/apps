# L4-E03-F03 · Écran matrice des adhérences

**Epic** : L4-E03 · Adhérences  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → dev-back (lecture, note) → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E03-F02  
**Référence spec** : `docs/spec-roadmap.md` › Écran : matrice des adhérences  
**Maquette** : `docs/maquettes/04_matrice.png` (MVP, pendant de la matrice des gaps)

## Story

En tant qu'architecte, je veux une matrice carrée des initiatives qui montre ce qui se touche, ce qui dépend de quoi et ce que personne n'a regardé.

## Critères d'acceptation

- [x] Lignes et colonnes groupées par portefeuille, diagonale vide ; interrupteur initiatives / lots (tri par portefeuille puis ID : la priorité et le rang n'existent pas encore, voir questions ouvertes)
- [x] Symboles : flèche pleine / pointillée, point gris avec score, point rouge, point violet, cercle vide, fond rouge pâle
- [x] Filtres : portefeuilles, origines, statuts, période, non qualifiées seulement, seuil de score ; **filtre de priorités reporté** (L4-E05)
- [x] Panneau latéral : signaux détaillés, score, proposition de l'IA, actions (créer la dépendance, proposer un arbitrage, marquer doublon, marquer voisinage)
- [x] Bandeau de lecture calculé ; note d'arbitrage pptx **d'une paire** (la note générale du bandeau est reportée)
- [x] Au-delà de 150 initiatives, filtre de portefeuille obligatoire ; **réduction aux P1 reportée** (L4-E05)
- [ ] Écran fidèle à la maquette ; capture Playwright comparée à la maquette à l'audit : **non réalisée** (aucun écran lancé dans cette passe)

## Critères d'acceptation (Étant donné / Quand / Alors)

- Étant donné 3 initiatives dans 2 portefeuilles, quand on ouvre l'écran, alors lignes et colonnes sont dans le même ordre (portefeuille puis ID), groupées, la diagonale est vide, la cellule (ligne, colonne) d'une paire adhérente montre un point gris avec son score, symétrique.
- Étant donné `INI-003` qui dépend de `INI-001` (bloquante), alors la cellule (ligne `INI-003`, colonne `INI-001`) montre une flèche pleine ; souhaitable : pointillée ; non tenue : fond rouge pâle.
- Étant donné un conflit qualifié dont l'arbitrage est en brouillon ou soumis, alors point rouge ; tranché : rouge atténué ; doublon : point violet ; voisinage : cercle vide ; paire à requalifier : point gris cerclé.
- Étant donné l'interrupteur « lots », alors chaque initiative se déplie en ses lots non abandonnés (le lot implicite reste l'initiative) et le score se lit sur la paire de lots.
- Étant donné plus de 150 initiatives et aucun filtre de portefeuille, alors la matrice n'est pas rendue et le filtre est exigé ; avec un filtre, elle l'est.
- Étant donné une cellule choisie, alors le panneau montre les signaux (application, gap, règle…), le score, l'état et les actions ; « Proposer un arbitrage » qualifie en conflit, crée l'arbitrage en brouillon et l'inscrit à la prochaine séance ; « Marquer voisinage » et « Marquer doublon » qualifient ; « Créer la dépendance » demande le sens et la nature.
- Étant donné l'assistant actif, quand on demande une proposition, alors qualification et justification s'affichent comme brouillon et ne s'appliquent que sur clic ; sans assistant, un message le dit.
- Étant donné un lecteur, alors aucune action n'est proposée ; un porteur qualifie mais ne génère pas la note ; l'architecte peut tout.
- Étant donné le seuil de score à 6, alors les points gris de score inférieur disparaissent (le seuil de l'écran ne descend jamais sous le seuil paramétré).
- Étant donné « non qualifiées seulement », alors ni flèches ni points qualifiés.
- Le bandeau (non qualifiées, dépendances non tenues, conflits ouverts, initiatives les plus adhérentes) est calculé par le serveur, jamais par le front.

## Règles métier

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

- Ligne = source, colonne = cible (spec › Contenu d'une cellule). Les adhérences sont symétriques : la même paire se lit dans les deux cellules.
- Le calcul, le score, la tenue des dépendances, le bandeau et la volumétrie sont du code testé (`lireMatriceAdherences`) ; le front ne fait que présenter et filtrer l'affichage (seuil, période, non qualifiées).
- Volumétrie (spec) : 50 à 150 initiatives ; au-delà, le filtre de portefeuille est obligatoire.
- Les extensions ne laissent aucune trace : sans l'extension Architecture, aucun signal de gap, de règle ni de capacité n'est produit, donc aucun n'apparaît dans le panneau.

## Cas limites

- Aucune initiative, ou filtres sans résultat : état vide soigné. Lecture en échec : état d'erreur avec « réessayer ».
- Initiative non placée dans la composition : aucune période ; elle est masquée dès qu'un filtre de période est posé.
- Dépendance vers une décision : ni ligne ni colonne (la matrice est entre initiatives) ; elle reste dans les autres écrans.
- Paire sans signal : le panneau le dit, la qualification reste possible.
- Lot abandonné : absent du mode lots.
- Droits : lecture à tous les rôles ; qualifier : architecte et porteurs ; note : architecte.

## Questions ouvertes

1. Pas de maquette dédiée dans la spec 2 : la grammaire visuelle de `04_matrice.png` est reprise (colonnes verticales, carte « Lecture » à droite, carte assistant avec « Générer la note (pptx) »). **Hypothèse retenue**.
2. Priorité et rang n'existent pas encore (L4-E05) : tri par portefeuille puis ID, **filtre « priorités » et réduction aux P1 reportés**. Au-delà de 150 initiatives, le filtre de portefeuille est obligatoire.
3. « Proposer un arbitrage » : qualifie en conflit (RG-ADH-04) plutôt que d'appeler `BoutonProposerArbitrage`, qui ne qualifierait pas la paire. **Hypothèse retenue** ; le bouton reste réservé aux alertes de dépendances.
4. Note d'arbitrage : une note **par paire** (jointe à l'initiative de plus petit ID, versionnée), pas une note du bandeau entier. **Hypothèse retenue** ; la note générale pour la revue est reportée.
5. Une dépendance vers une décision n'a pas de cellule (matrice carrée d'initiatives).
6. Le seuil de score de l'écran se fixe au-dessus du seuil paramétré, jamais en dessous.

## Définition de terminé

- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
