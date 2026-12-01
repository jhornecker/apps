# L5-E01-F01 · Gabarits de squad, paramètres de dimensionnement, % d'accompagnement

**Epic** : L5-E01 · Capacité (extension)  
**Lot** : Lot 5 · Capacité et observabilité  
**Périmètre** : Extension Capacité  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L4-E01-F01  
**Référence spec** : `docs/spec-roadmap.md` › Capacitaire macro › Gabarits de squad ; Faire et faire faire  
**Maquette** : —

## Story

En tant qu'administrateur, je veux paramétrer les gabarits de squad et les règles de dimensionnement par portefeuille.

## Critères d'acceptation

- [x] Activation de l'extension par paramétrage ; désactivation sans perte de données
- [x] `parametres_caf` (dev nominal 3, max 5, engagement 12 mois, seuil 0,7, jours productifs, focalisation, tailles en j/h) globaux et surchargeables par gabarit
- [x] Gabarits par portefeuille : composition nominale, coût annuel, coût par personne d'extension ; `enveloppe_squads`
- [x] `accompagnement_pct` par initiative, défaut par portefeuille

## Règles métier

- RG-CAP-05 : sans l'extension, aucune notion de capacité n'est affichée ni exposée (menu, écrans, API de lecture, libellés, fiche, export de lecture).
- Paramètres globaux (`parametres_caf`) surchargeables par gabarit, champ à champ ; valeurs de la spec par défaut (3, 5, 12 mois, 0,7, 55 jours, 80 %, XS 20 à XL 1000).
- Un gabarit : composition nominale par profil, coût annuel global, coût par personne d'extension. CAF d'une squad = personnes × jours productifs × focalisation (5 personnes : 220 j/h ; 7 : 308 j/h).
- `enveloppe_squads` : nombre de squads permanentes du portefeuille (RG-PF-02). `accompagnement_pct` : sur l'initiative, avec un défaut par portefeuille ; utilisé seulement par le recrutement et le coût.
- Rien ne bloque : un paramètre absent prend sa valeur par défaut, un fichier invalide garde le dernier paramétrage valide et l'erreur est affichée.

## Cas limites

- Dev max inférieur au nominal, focalisation nulle, seuil hors 0 à 1, accompagnement hors 0 à 100 : fichier invalide, dernier valide conservé.
- Portefeuille sans gabarit ou sans enveloppe : alertes de lecture, le calcul retient un gabarit minimal.
- Plusieurs gabarits : le premier est le principal ; une squad d'un scénario peut en désigner un autre.
- Désactivation de l'extension : les données restent dans les fichiers, ne s'affichent plus ; réactivation : elles réapparaissent.

## Questions ouvertes

- **Interface d'édition du paramétrage** (hypothèse prudente : lecture seule, le fichier `parametrage/portefeuilles.yaml` fait foi et se recharge à chaud, comme pour les portefeuilles). À confirmer.
- **Gabarits multiples par portefeuille** : seul le premier est utilisé sans désignation par une squad. À confirmer.
- **Activation** : `CADRE_EXTENSIONS=architecture,capacite` (variable d'environnement, comme l'extension Architecture) ; pas d'écran d'activation.

## Définition de terminé

- [x] LLD validé (`docs/lld/L5-E01-F01.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
