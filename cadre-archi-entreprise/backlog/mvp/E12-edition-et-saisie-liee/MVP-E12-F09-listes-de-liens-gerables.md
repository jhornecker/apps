# MVP-E12-F09 · Listes de liens gérables (ajout et retrait par recherche)

**Epic** : MVP-E12 · Édition et saisie liée au référentiel  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld (en tenant lieu : `docs/epics/MVP-E12.md`) → dev-back → dev-front → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E12-F01, MVP-E12-F04  
**Référence spec** : Types de liens ; Écrans (fiches)

## Story

En tant qu'architecte (ou porteur, sur ses initiatives), je veux ajouter et retirer des éléments dans les listes de liens d'une fiche (« Initiatives décidées », « Inscrit aux revues », « Règles visées »…) en cherchant l'objet par texte libre, afin de ne plus passer par une commande dédiée ou le fichier.

## Inventaire des listes (liens sortants, déclarés par l'objet de la fiche)

| Objet | Liste (lien) | Cibles | Attributs saisis | Géré ici |
| --- | --- | --- | --- | --- |
| Initiative | Gaps visés (`vise`) | gap | niveau | oui |
| Initiative | Applications touchées (`touche`) | application | nature | oui |
| Initiative | Règles évaluées (`evaluee_sur`) | règle | évaluation | oui |
| ADR | Initiatives décidées (`decide_pour`) | initiative | bloquant, requis avant | oui, tant que l'ADR n'est pas décidé |
| ADR | Inscrit aux revues (`inscrit_a`) | revue planifiée | ordre, durée | oui, tant que l'ADR n'est pas décidé ; pas de retrait si une issue est posée |
| ADR | Règles visées (`agit_sur`) | règle | action | oui, tant que l'ADR n'est pas décidé |
| ADR | Applications modifiées (`modifie`) | application | champ | oui, tant que l'ADR n'est pas décidé |
| Gap | Enjeux servis (`sert`) | enjeu | — | oui |
| Gap | Applications concernées (`porte_sur`) | application | — | oui |
| NC | Règles violées (`viole`) | règle | — | oui |
| NC | Concerne (`concerne`) | initiative, application | — | oui |
| ADR | Non-conformités acceptées (`accepte`) | NC | date de revue | **non** : `accepterNcParDerogation` (effet sur la NC) |
| ADR | Remplace (`remplace`) | ADR | — | **non** : `remplacerAdr` (effet sur l'ancien ADR) |
| NC | Remédiée par (`remediee_par`) | gap | — | **non** : `rattacherNcAGap` (statut de la NC) |
| Revue | Initiatives traitées (`traite`) | initiative | sujet (imposé) | oui, tant que la revue n'est ni tenue ni close |
| Revue | ADR inscrits (lien `inscrit_a` porté par l'ADR) | ADR proposé | — | oui, depuis la revue (`inscrireAdrARevue`, `desinscrireAdr`) |
| tous | listes « Cité par » (liens entrants) | — | — | **non** : le lien est déclaré par la source ; on le gère depuis la fiche source |
| Règle, enjeu, application | (aucun lien sortant) | — | — | sans objet |

## Critères d'acceptation

- [ ] Chaque liste gérable a un bouton « Ajouter » : la cible se cherche par recherche libre à autocomplétion (types de la liste), les attributs du lien se saisissent dans le même dialogue
- [ ] Chaque ligne d'une liste gérable a un bouton « Retirer » (libellé accessible avec l'ID)
- [ ] Ajouter une cible déjà liée met à jour les attributs du lien (pas de doublon)
- [ ] Le serveur annonce ce que l'utilisateur peut gérer (`liensGerables` dans la fiche) ; le front n'affiche les boutons que pour ces listes ; le serveur revalide à l'écriture
- [ ] Les liens à effet de bord restent à leurs commandes dédiées (voir inventaire) et sont refusés par la commande générique (`lien_non_gerable`)
- [ ] Un ADR décidé n'a plus de liens à gérer ; un lien d'inscription portant une issue ne se retire pas ; on n'inscrit qu'à une revue planifiée ; l'issue ne se pose jamais par cette commande
- [ ] Les règles de cohérence s'appliquent (un ADR bloquant non tranché ne vise pas une initiative déjà décidée)

## Règles métier

- Même rôles que la modification : l'architecte partout, le porteur sur ses initiatives en brouillon, qualification ou instruction. Refus journalisé.
- Sans changement réel, aucune version d'historique ; sinon la version précédente est conservée.
- Un lien reste déclaré dans l'objet source uniquement.

## Cas limites

- Lien vers soi-même, vers un objet inexistant, couple (source, lien, cible) interdit : refusés.
- Modification concurrente : empreinte facultative, `conflit_modification` (409).

## Questions ouvertes

- Gérer aussi les listes « Cité par » depuis la fiche cible (écrire dans la source) : non retenu, à voir après usage.

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
