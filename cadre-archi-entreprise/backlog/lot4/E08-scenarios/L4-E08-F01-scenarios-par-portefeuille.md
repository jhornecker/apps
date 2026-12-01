# L4-E08-F01 · Scénarios par portefeuille, duplication, élection

**Epic** : L4-E08 · Scénarios  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E01-F02, L4-E07-F01  
**Référence spec** : `docs/spec-roadmap.md` › Scénarios, compositions et clichés › Scénario ; Modèle de données  
**Maquette** : —

## Story

En tant que propriétaire de portefeuille, je veux créer plusieurs scénarios de placement et en faire élire un.

## Critères d'acceptation

- [ ] Type `scenario` (dossier `scenarios/`) : portefeuille, titre, statut (brouillon, soumis, elu, archive), placements par lot (début et durée en trimestres), `elu_par`
- [ ] Création à partir de zéro, des dates souhaitées ou d'une copie
- [ ] Au plus un scénario élu par portefeuille, par une décision de planification acceptée ; l'ancien élu repasse en archive
- [ ] Étape de migration : scénario « référence » par portefeuille avec les périodes existantes, élu
- [ ] Scénario brouillon visible par tous les contributeurs du portefeuille

## Règles métier

Règle citée : RG-SCN-01 (un portefeuille a au plus un scénario élu ; l'élection passe par une décision de planification acceptée). Règles raffinées (spec-roadmap › Scénarios, Lots d'initiative ; décisions de l'epic, `docs/epics/L4-E08.md`) :

- **RG-SCN-01a** : un scénario appartient à un portefeuille (code du paramétrage, jamais refusé s'il est inconnu : alerte) ; ses placements sont `{ lot, debut, duree }`, début en trimestre `AAAA-Tn`, durée en trimestres entiers, un lot au plus une fois (seul refus structurel).
- **RG-SCN-01b** : cycle `brouillon → soumis → elu` ; `archive` depuis tout statut ; l'élu ne se désigne jamais d'un clic ; `archive` est final.
- **RG-SCN-01c** : élection = acceptation d'une décision `planification` portant un lien `elit` vers le scénario ; dans la même opération le scénario passe `elu` (`eluPar`) et l'ancien élu du portefeuille `archive`. Un scénario archivé ou déjà élu ne se propose pas ; une proposition ouverte n'est pas doublée.
- **RG-SCN-01d** : création à partir de zéro, des dates souhaitées (un trimestre par lot non clos) ou d'une copie du même portefeuille (brouillon, `eluPar` nul).
- **RG-SCN-02** (appliquée ici) : un scénario élu ou archivé n'a plus ses placements modifiés ; on le duplique.
- **RG-LOT-02/04** : le premier lot reprend le placement du lot implicite ; supprimer un lot retire son placement ; la consolidation d'une initiative reçoit les placements du scénario élu de son portefeuille.
- **Alertes** (jamais bloquantes) : `lot_inconnu`, `lot_hors_portefeuille`, `lot_abandonne`, `hors_horizon`, `plusieurs_elus`, `election_sans_effet`.
- **Migration** : un scénario `SCN-<CODE>-REF` élu par portefeuille, placements = dates souhaitées existantes.

## Cas limites

- Portefeuille sans initiative, sans lot, ou sans date souhaitée : scénario vide, lots au bac.
- Initiative sans lot : son lot implicite est placé sous l'ID de l'initiative ; le premier lot transporte le placement.
- Initiative qui change de portefeuille : elle sort des scénarios non archivés de l'ancien (y compris l'élu) et revient au bac du nouveau.
- Décision acceptée dont le scénario a été archivé entre-temps : acceptée quand même, alerte `election_sans_effet`, aucun effet.
- Deux élus d'un même portefeuille (fichiers modifiés hors de l'outil) : alerte `plusieurs_elus`, rien n'est corrigé en silence.
- Élection d'un brouillon (jamais soumis) : permise. Migration relancée : idempotente, jamais d'écrasement.
- Décision dont le portefeuille diffère de celui du scénario : l'élection suit le scénario (la décision est créée avec le portefeuille du scénario).

## Questions ouvertes

1. Qui élit : défaut retenu, le comité du portefeuille (instance par défaut du type `planification`, décideur `comite_portefeuille`, texte libre ; le comité persistant n'existe pas, ADR L4-E07).
2. Élection d'un brouillon non soumis : permise (hypothèse prudente, à confirmer).
3. Un scénario élu est figé : on le duplique, sauf sortie d'une initiative du portefeuille (à confirmer).
4. « Visible par tous les contributeurs du portefeuille » : aucun droit par portefeuille n'existe, la lecture est ouverte à tout rôle reconnu.
5. Retirer l'élection d'un portefeuille (archiver l'élu sans en élire un autre) n'est pas livré : le portefeuille repasserait « non arbitré » sans décision.

## Définition de terminé

- [ ] LLD validé (`docs/lld/L4-E08-F01.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
