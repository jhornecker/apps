# L5-E01-F02 · Tailles et charges, besoin en dev, moteur nominal → extension → nouvelle squad

**Epic** : L5-E01 · Capacité (extension)  
**Lot** : Lot 5 · Capacité et observabilité  
**Périmètre** : Extension Capacité  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L5-E01-F01  
**Référence spec** : `docs/spec-roadmap.md` › Capacitaire macro › Règles de dimensionnement ; Estimation macro  
**Maquette** : —

## Story

En tant que propriétaire de portefeuille, je veux que le besoin en dev soit calculé à partir des tailles et absorbé selon les règles de dimensionnement.

## Critères d'acceptation

- [x] `taille` (XS à XL) ou `charge_jh` et `confiance` sur l'initiative ou le lot ; lot sans taille exclu et compté non chiffré
- [x] Conversion en dev par trimestre (jours productifs × focalisation)
- [x] Absorption : nominal des squads engagées, puis extension jusqu'à 5 dev, puis nouvelle squad engagée 12 mois minimum et proposée seulement au-delà du seuil de 70 %
- [x] Squads d'un portefeuille non arbitré « proposées » ; engagement après décision de planification
- [x] Engagements de squads portés par le scénario (`squads`) ; emprunt inter-portefeuilles compté chez le prêteur et tracé (RG-PF-02)
- [x] Calcul déterministe en code pur, testé

## Règles métier

- RG-CAP-06 : un lot sans taille ni charge est exclu des calculs et compté comme non chiffré (alerte, jamais un refus). Une taille d'initiative sans taille de lot est répartie à parts égales sur ses lots non abandonnés ; si un lot a sa propre taille, les autres sont non chiffrés.
- Besoin : la charge d'un lot est répartie uniformément sur la durée de son placement dans le scénario, convertie en dev (jours productifs × focalisation).
- RG-CAP-01 : le besoin est absorbé d'abord par le nominal des squads engagées, puis par leur extension (jusqu'à `dev_max`) ; au-delà, une nouvelle squad est proposée.
- RG-CAP-02 : une squad est engagée au moins 12 mois et coûtée sur toute cette durée ; libérable ensuite (signalée quand elle est inoccupée).
- RG-CAP-03 : une nouvelle squad n'est proposée que si l'excédent occupe au moins 70 % de sa capacité nominale sur la durée d'engagement ; sinon, allonger ou décaler d'abord.
- RG-CAP-04 : les squads d'un scénario non élu sont « proposées » ; elles deviennent un engagement avec l'élection du scénario (décision de planification).
- RG-PF-02 : une squad empruntée à un autre portefeuille est comptée chez le prêteur ; l'emprunt se trace par une décision d'arbitrage (alerte sinon).
- RG-CAP-07 : calcul déterministe, par du code, testé par propriétés.

## Cas limites

- Portefeuille sans enveloppe ni gabarit ; scénario vide ; lot sans placement (« à placer ») ; lot placé hors fenêtre ; engagement plus court que le minimum (coûté sur le minimum, alerte) ; fin avant début (alerte, minimum appliqué) ; emprunt sans décision ; scénario élu ou archivé (squads non modifiables : on duplique).
- Une charge directe nulle (0 jh) est un lot chiffré sans besoin, distinct du lot non chiffré.
- Initiative clôturée ou abandonnée : saisie refusée ; porteur d'une initiative qui n'est pas la sienne : refusé.

## Questions ouvertes

- **Répartition de la charge sur la durée du lot** : uniforme (hypothèse). Une courbe en cloche serait plus réaliste, hors périmètre macro.
- **Part de l'accompagnement** : retirée seulement du recrutement et du coût, jamais du verdict (hypothèse prudente de la spec : « utilisé seulement dans la projection de coût et le besoin de recrutement »).
- **Squad partielle sur un trimestre** : prorata des mois couverts.
- **Capacité d'un lot par gabarit** : le gabarit principal sert au calcul ; une squad d'un autre gabarit apporte ses propres effectifs.

## Définition de terminé

- [x] LLD validé (`docs/lld/L5-E01-F02.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
