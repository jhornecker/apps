# L4-E09-F01 · Vue simplifiée agrégée par portefeuille

**Epic** : L4-E09 · Roadmap  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (F03 : extension Capacité)  
**Chaîne d'agents** : refinement → architecte-lld (court) → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E08-F02  
**Référence spec** : `docs/spec-roadmap.md` › Écran : roadmap › Barre de composition ; Vue simplifiée  
**Maquette** : `docs/maquettes/roadmap/05_roadmap_simplifiee.png` (la même image est citée sous le nom `07_roadmap_simplifiee.png`)

## Story

En tant que DSI, je veux lire la roadmap agrégée par portefeuille, en lecture seule, avec son état.

## Critères d'acceptation

- [x] Barre de composition : un sélecteur par portefeuille et l'état, toujours visible ; horizon (fenêtre de 24 mois), filtres origine et maturité du chiffrage ; actions Comparer, Figer un cliché (Exporter pptx : F04). **Reportés** : regroupement autre que par portefeuille et filtre de priorité (L4-E05)
- [x] Une bande par portefeuille, barres rangées sur le moins de lignes possible ; scénario et statut à gauche
- [x] Dates souhaitées non arbitrées en pointillé ; badge ⛓ (dépendance inter-portefeuilles non tenue), ⚠ (adhérence) ; losanges de porte (L4-E10-F03 : plein si franchie, vide si prévue) et filtre de maturité du chiffrage
- [x] Aucun glisser-déposer ; lien vers la planification du portefeuille
- [x] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; **écran lancé dans Chrome headless** (page isolée Vite sur l'API réelle en mémoire), capturé et comparé à la maquette 05 ; pas de capture Playwright (non installé)

## Règles métier

Règles citées : RG-SCN-02, RG-SCN-03. Sources : `docs/spec-roadmap.md` › Écran : roadmap (Barre de composition, Vue simplifiée), Confiance du chiffrage.

1. **Lecture seule (RG-SCN-02)** : aucun placement ne se modifie ici ; un lien mène à la planification du portefeuille.
2. **État toujours affiché (RG-SCN-03)** : officielle, simulée ou non arbitrée, **calculé** par `calculerRoadmap` (jamais saisi) ; un portefeuille sans élu affiche ses dates souhaitées, en pointillé.
3. **Barre = initiative** : du début de son premier lot placé à la fin du dernier ; rangée par bande sur le moins de lignes possible (`rangerBlocs`).
4. **⛓** : l'initiative qui attend une autre initiative d'un **autre portefeuille** non tenue ou en retard (dérogation acceptée : classée, pas de badge) ; **⚠** : adhérence avec une initiative placée qui se chevauche.
5. **Losanges** : plein si la porte est franchie (date de franchissement), vide si prévue (date prévue) ; **filtre de maturité** : indicative avant la porte A, macro entre A et B, fermée après B.
6. **Les filtres n'agissent que sur les barres** : le verdict (bandeau, lecture) porte sur toute la roadmap.
7. Tout chiffre est calculé par du code ; aucune IA ; rien ne bloque.

## Cas limites

- Aucun scénario ni date souhaitée : bandes vides, message « Rien à afficher », aucune erreur.
- Portefeuille cité par un scénario ou une initiative mais absent du paramétrage : bande ajoutée après les autres.
- Choix de composition inutilisable (scénario inconnu, archivé, d'un autre portefeuille) : le défaut s'affiche, l'écran le dit.
- Composition enregistrée inconnue : introuvable (404). Sélection ou année invalide : 400.
- Barre hors de la fenêtre : non dessinée, comptée et signalée ; date de porte hors fenêtre : losange non dessiné, dit dans le libellé.
- Initiative sans date de porte ni validation : aucun losange, maturité « indicative ».
- Filtre sans résultat : bandes vides, décompte « 0 initiative affichée sur N ».
- Lecteur : lit tout, ne fige pas de cliché (architecte seul).

## Dépendances

L4-E08-F02 (compositions, état), L4-E02 et L4-E03 (dépendances, adhérences), L4-E04 (grille de temps, rangement), L4-E10 (portes, maturité). **L4-E05 (priorité, rang) n'est pas livré** : ni pastille P1, P2, P3 ni filtre de priorité ni insights « P1 ».

## Questions ouvertes

1. Horizon : la spec dit à la fois « lecture par année de N à N+10 » et, en défaut retenu, « 24 mois glissants, pas de vue pluriannuelle au premier jet ». **Défaut appliqué : 24 mois**, fenêtre choisie par année ; à trancher.
2. Priorité (pastilles P1 à P3, filtre) : à ajouter avec L4-E05 ; la barre prévoit la place.
3. Regroupement par autre chose que le portefeuille (maquette : « Grouper par portefeuille ») : non fait, aucune règle de regroupement n'est spécifiée.
4. « Comparer à un cliché » mène à l'écran Scénarios au lieu d'embarquer la comparaison.
5. Couleur de la pastille « simulée » : orange comme la maquette (la pastille de l'écran Scénarios reste violette).

## Définition de terminé

- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible (relecture par l'auteur, rôle `audit` : rôle contrôlé dans le use case, entrées zod, aucun `any` ni `!`, aucun texte ni couleur en dur, extension Capacité sans trace)
