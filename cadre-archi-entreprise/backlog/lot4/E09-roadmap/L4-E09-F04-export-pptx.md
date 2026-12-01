# L4-E09-F04 · Export pptx des vues

**Epic** : L4-E09 · Roadmap  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (F03 : extension Capacité)  
**Complément L5-E01b** : vue `capacitaire` exportable derrière l'extension (`docs/lld/L5-E01b-F02.md`).  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : oui  
**Dépend de** : L4-E09-F01  
**Référence spec** : `docs/spec-roadmap.md` › Écran : roadmap › Export  
**Maquette** : `docs/maquettes/roadmap/05_roadmap_simplifiee.png` (= `07_roadmap_simplifiee.png`), `docs/maquettes/roadmap/06_roadmap_dependances.png` (= `08_roadmap_dependances.png`) ; `09_roadmap_capacitaire.png` relève de l'extension Capacité (F03, livrée par L5-E01b : 3e diapositive, extension active seulement)

## Story

En tant que DSI, je veux exporter chaque vue en pptx pour le comité.

## Critères d'acceptation

- [x] Une slide paysage par vue (simplifiée, dépendances ; **pas de vue capacitaire**, F03 reportée), légende et état de la roadmap compris, aux couleurs du client (gabarit pptx du client ; palette fixe pour les teintes, voir questions ouvertes)
- [x] Rendu par le service Python via le port `RenduDocuments`

## Règles métier

Règles citées : RG-SCN-03. Sources : `docs/spec-roadmap.md` › Écran : roadmap › Export.

1. **L'état de la roadmap figure sur chaque diapositive** (RG-SCN-03) : officielle, simulée ou non arbitrée, avec la composition affichée.
2. **Faits calculés par le code** : ce sont ceux de l'écran (`calculerVuesRoadmap`), rendus sans narration ni IA ; le service ne calcule rien.
3. **Même lecture que l'écran** : sélection affichée, année et filtres rejoués tels quels ; la roadmap filtrée s'exporte filtrée.
4. **Rien n'est stocké** : le fichier part dans la réponse (base64) ; aucune version, aucune pièce jointe.
5. Rien ne bloque : une roadmap vide ou en alerte s'exporte ; extension Capacité inactive : aucune diapositive ni donnée de capacité.

## Cas limites

- Roadmap vide : « Aucune initiative placée », « Aucune correspondance entre portefeuilles ».
- Plus de 7 correspondances : sept lignes puis « … et N autres ».
- Barre hors fenêtre : non envoyée. Titre long : coupé avec « … » (barre) ou à 300 caractères (adaptateur).
- Code inconnu (origine, statut, insight) : affiché tel quel. Caractères de contrôle : retirés.
- Service indisponible : `rendu_indisponible` ; entrée refusée : `rendu_refuse` ; rien n'est écrit.

## Questions ouvertes

1. « Aux couleurs du client » : seul le gabarit pptx du client est pris en compte ; les teintes d'origine et de portefeuille sont une palette fixe du service (le thème du client n'est pas transmis).
2. Une diapositive par vue, dense : la liste des correspondances est limitée à sept lignes.
3. Le bouton de l'écran exporte les deux vues ; l'API accepte `vues` pour n'en exporter qu'une.

## Définition de terminé

- [x] LLD validé (`docs/lld/L4-E09-F04.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent ; pytest du service vert
- [x] Audit : fusion possible (relecture par l'auteur, rôle `audit`)
