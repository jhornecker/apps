# L4-E08-F03 · Clichés et comparaison

**Epic** : L4-E08 · Scénarios  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit (LLD court : `docs/lld/L4-E08-F03.md`)  
**Parallélisable** : non  
**Dépend de** : L4-E08-F02  
**Référence spec** : `docs/spec-roadmap.md` › Scénarios, compositions et clichés › Cliché  
**Maquette** : —

## Story

En tant que lecteur, je veux figer la roadmap à une date avec un motif, et comparer l'état courant à un cliché.

## Critères d'acceptation

- [x] Cliché (dossier `cliches/`) : copie complète des placements, priorités, dépendances, verdicts et état ; jamais modifié ; jamais réindexé comme source de vérité
- [x] Création manuelle uniquement, avec un motif
- [x] « Comparer à un cliché » : ce qui a glissé, apparu, disparu

## Règles métier

Règle citée : RG-SCN-04 (un cliché fige l'image complète de la roadmap et n'est jamais modifié). Règles raffinées :

- **Contenu** : composition (portefeuille → scénario ou `souhaite`), état et raisons, et par portefeuille la copie des placements effectifs de chaque lot (période calculée), de ses dépendances (`depend_de` des lots), de la consolidation de chaque initiative ; rubriques priorité/rang et verdict présentes mais vides tant que L4-E05 et l'extension Capacité n'existent pas.
- **Écrit une fois** (`CLI-AAAA-NN`, création exclusive), jamais modifié, supprimé ni réindexé comme source de vérité (hors index et observateur) ; création **manuelle seulement**, motif obligatoire, auteur et date posés par le serveur ; réservée à l'architecte.
- **Comparaison** à la roadmap courante (ou à une composition donnée) : par lot, `glisse` (début ou fin différents, avec l'écart en trimestres), `apparu` (placé maintenant, absent du cliché), `disparu` (dans le cliché, plus placé). Calcul pur et déterministe.

## Cas limites

- Cliché d'une roadmap `non_arbitree` : portefeuilles « souhaite » copiés avec leurs dates souhaitées.
- Scénario modifié ou archivé après le cliché : le cliché ne bouge pas, la comparaison le montre.
- Lot supprimé depuis : `disparu`. Lot sans placement des deux côtés : ignoré.
- Cliché au fichier altéré à la main : la lecture le rejette (schéma) sans l'indexer ; jamais de réparation silencieuse.
- Motif vide ou trop long, deux clichés le même jour : IDs distincts.

## Questions ouvertes

1. Contenu exact avant L4-E05 (priorités) et l'extension Capacité (verdicts) : rubriques vides (hypothèse).
2. ID `CLI-AAAA-NN` plutôt que `CLI-AAAA-MM` (hypothèse).
3. Suppression d'un cliché : non prévue (jamais modifié).

## Définition de terminé

- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
