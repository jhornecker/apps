# L4-E04-F03 · Vue capacitaire par squad

> **Réalisée par L5-E01b** (`docs/epics/L5-E01b-vues-capacitaires.md`, LLD `docs/lld/L5-E01b-F01.md`), après L5-E01 (moteur de besoin et extension Capacité). Troisième vue du sélecteur de `/planification`, derrière `useExtensions().active('capacite')` : sans l'extension, ni onglet, ni libellé, ni requête (tests automatisés).

**Epic** : L4-E04 · Planification  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (F03 : extension Capacité)  
**Chaîne d'agents** : refinement → dev-front → audit  
**Parallélisable** : oui  
**Dépend de** : L4-E04-F01, L5-E01-F02  
**Référence spec** : `docs/spec-roadmap.md` › Écran : planification › Vue Capacitaire  
**Maquette** : `docs/maquettes/roadmap/04_planification_capacitaire.png`

## Story

En tant que propriétaire de portefeuille, je veux voir ce que porte chaque squad et son occupation.

## Critères d'acceptation

- [x] Une ligne par squad, occupation dans l'étiquette ; étiquettes de relais entre squads ; ligne « hors capacité » ; bascule compacte / détaillée
- [x] Vue absente si l'extension Capacité est inactive
- [x] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Chrome headless à 1 440 et 390 px comparée à la maquette (écarts : voir « Questions ouvertes »)

## Règles métier

Spec : `docs/spec-roadmap.md` › Écran : planification › Vue Capacitaire ; RG-CAP-01, RG-CAP-04, RG-CAP-05, RG-CAP-06, RG-PF-02.

1. Une ligne par squad : celles de l'**enveloppe** du portefeuille (« Squad n »), puis celles du **scénario** (code), « engagées » si le scénario est élu, « proposées » sinon (RG-CAP-04) ; une squad empruntée à un autre portefeuille compte chez l'emprunteur et se retranche du prêteur (RG-PF-02).
2. Chaque lot chiffré et placé est porté par **une seule squad** : celle de son initiative si elle a la place, sinon la première qui a la place en nominal, puis en extension (RG-CAP-01) ; ordre de priorité de la spec (P1 classées d'abord).
3. Ce qui ne rentre dans aucune squad va sur la ligne **« hors capacité »** (« à décaler ou à externaliser ») avec sa cause (capacité insuffisante, ou fragmentation).
4. L'**occupation** de l'étiquette est la charge portée sur la capacité nominale de la fenêtre ; le pic (au-delà de 100 % : extension) est dans l'infobulle.
5. Une dépendance entre deux lots portés par deux squads différentes est une **étiquette de relais** (« relais ← 012-L1 »), jamais un trait.
6. Un lot sans taille ni charge est exclu et compté à part (RG-CAP-06) ; sans l'extension, aucune notion de capacité n'est affichée (RG-CAP-05).
7. Tout chiffre est calculé par du code déterministe (`repartirParSquad`, `calculerCapacite`) ; rien ne bloque, tout écart est une alerte.

## Cas limites

- Aucune enveloppe ni squad de scénario : état vide (« renseignez l'enveloppe ») et alerte « aucune squad » ; tout lot chiffré est hors capacité.
- Lots non chiffrés, à placer ou placés hors fenêtre : alertes comptées, jamais bloquantes.
- Squad du scénario qui n'existe pas tout le long de la fenêtre : fond hachuré hors de sa présence.
- Deux lots simultanés d'une même squad : deux voies, sans recouvrement.
- Lot plus gros que l'extension d'une squad : hors capacité (cause dite en vue détaillée).
- Erreur de lecture : message, l'écran de planification reste utilisable ; lecteur : même vue (lecture ouverte).

## Questions ouvertes

1. Écarts à la maquette 04 : pas de bouton « Soumettre à décision » repositionné (celui de F01) ; occupation moyennée sur 24 mois (la maquette montre 88 % ou 100 %) ; les squads « proposées » par le calcul ne reçoivent pas de lots ici (elles figurent dans la roadmap).
2. Un lot porté par plusieurs squads (renfort partiel) n'est pas modélisé : hypothèse « une squad par lot ».

## Définition de terminé

- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
