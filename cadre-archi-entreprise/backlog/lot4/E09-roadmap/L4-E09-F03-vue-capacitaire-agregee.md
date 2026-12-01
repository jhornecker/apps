# L4-E09-F03 · Vue capacitaire agrégée

> **Réalisée par L5-E01b** (`docs/epics/L5-E01b-vues-capacitaires.md`, LLD `docs/lld/L5-E01b-F02.md`), après L5-E01. Troisième vue du sélecteur de `/roadmap` (`VUES_ROADMAP`), derrière `useExtensions().active('capacite')`, et troisième diapositive de l'export pptx (F04) : sans l'extension, ni vue, ni libellé, ni requête, ni diapositive, ni donnée de capacité envoyée au service (tests automatisés).

**Epic** : L4-E09 · Roadmap  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (F03 : extension Capacité)  
**Chaîne d'agents** : refinement → dev-front → audit  
**Parallélisable** : oui  
**Dépend de** : L4-E09-F01, L5-E01-F02  
**Référence spec** : `docs/spec-roadmap.md` › Écran : roadmap › Vue capacitaire  
**Maquette** : `docs/maquettes/roadmap/09_roadmap_capacitaire.png`

## Story

En tant que DSI, je veux voir par portefeuille la courbe de besoin en dev face à la capacité.

## Critères d'acceptation

- [x] Bande par portefeuille : besoin, nominal utilisé, extension, engagé inoccupé, hors capacité, plafond (capacité étendue : squads × effectif étendu)
- [x] Barre par squad : engagement minimum puis période libérable ; squads « proposées » pour un portefeuille non arbitré
- [x] Bandeau des paramètres de dimensionnement ; vue absente sans extension Capacité
- [x] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Chrome headless à 1 440 et 390 px (écarts : voir « Questions ouvertes »)
- [x] Export pptx : diapositive capacitaire (extension active seulement)

## Règles métier

Spec : `docs/spec-roadmap.md` › Écran : roadmap › Vue capacitaire, Export ; RG-CAP-01 à 04, RG-SCN-03, RG-TRV-03.

1. Une bande par portefeuille de la **composition affichée** (la même que la roadmap) : scénario élu ou simulé ; sans élu, **dates souhaitées** (besoin estimé, annoncé « non arbitré »).
2. La courbe est celle de `calculerCapacite` : besoin (courbe en escalier), nominal utilisé, extension (capacité entre nominal et étendue), capacité engagée mais inoccupée (montrée telle quelle, RG-CAP-02), hors capacité (besoin au-delà de l'étendue), plafond.
3. Sous la courbe, une barre par squad : **engagement minimum** (plein) puis **période libérable** (contour) ; les squads d'un portefeuille non arbitré, et les squads proposées par le calcul, sont « proposées » (RG-CAP-04).
4. Bandeau « règles de dimensionnement » : nominal, extension, nouvelle squad au-delà, engagement minimum, lien vers le paramétrage.
5. Résumé : squads, squads-années sur 2 ans, coût projeté, tous issus du moteur.
6. « Lecture du capacitaire » : phrases composées de codes calculés (verdict, propositions nommées dans l'ordre de la spec, squads libérables) ; **jamais d'IA**.
7. Bande « Ressources transverses » : besoin des équipes communes additionné sur la composition, tension au trimestre.
8. L'état de la roadmap figure dans l'export (RG-SCN-03). Sans l'extension, aucune trace.

## Cas limites

- Portefeuille sans enveloppe ni gabarit : bande vide et phrase « enveloppe non renseignée » ; rien ne bloque.
- Aucun portefeuille : message.
- Lots non chiffrés : phrase « non chiffrés, exclus du calcul » (RG-CAP-06).
- Squad hors de la fenêtre : barre non dessinée ; barre tronquée aux bords.
- Aucune équipe transverse paramétrée : message ; équipe sans capacité : occupation rouge si besoin.
- Export : `capacitaire` inconnu sans extension (validation) ; service indisponible : erreur de rendu habituelle.

## Questions ouvertes

1. Maquette 09 marquée « à revoir » ; défaut retenu : courbe par portefeuille, la vue par projet est reportée (inchangé).
2. Plafond : la maquette trace « squads × 5 » en dev ; le moteur de L5-E01 compte des personnes de gabarit ; le plafond affiché est la capacité étendue, l'unité est dite à l'écran.
3. Pas de regroupement ni d'unité paramétrables ; les filtres des autres vues sont masqués (sans objet).

## Définition de terminé

- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent ; pytest du service vert
- [x] Audit : fusion possible
