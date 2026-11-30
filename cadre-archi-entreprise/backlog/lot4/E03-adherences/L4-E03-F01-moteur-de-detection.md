# L4-E03-F01 · Moteur de détection et score

**Epic** : L4-E03 · Adhérences  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L4-E02-F01  
**Référence spec** : `docs/spec-roadmap.md` › Adhérences détectées › Signaux et poids ; Calcul  
**Maquette** : —

## Story

En tant qu'architecte, je veux que l'outil propose les paires d'initiatives adhérentes avec un score, à partir des liens existants.

## Critères d'acceptation

- [ ] Signaux du cœur : `meme_application` (4, ou 2 sans recouvrement), `decommission_croisee` (5) ; signaux d'extension activés seulement si l'extension est active : `meme_gap`, `meme_regle_en_ecart` (2), `meme_capacite` (1), `meme_equipe` (3, lot 5)
- [ ] Poids et seuil (défaut 4) paramétrables par l'administrateur
- [ ] Calcul au niveau des lots, remonté à l'initiative ; à chaque reconstruction de l'index et après modification (paires de l'initiative modifiée seulement)
- [ ] Paire déjà reliée (`depend_de` ou adhérence qualifiée) reproposée seulement si un nouveau signal apparaît
- [ ] Adhérences non qualifiées non stockées ; déterminisme testé (mêmes données, mêmes paires)

## Règles métier

Règles citées : RG-ADH-01, RG-ADH-02, RG-ADH-03. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/L4-E03-F01.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
