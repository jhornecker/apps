# L4-E07-F01 · Registre des décisions typées et instances (renommage adr → decision, revue → instance)

**Epic** : L4-E07 · Décisions et instances  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (type adr et revue d'architecture : extension Architecture)  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : MVP  
**Référence spec** : `docs/spec-roadmap.md` › Registre des décisions et instances ; Mise en œuvre  
**Maquette** : — (aucune ; liste et fiche du MVP renommées)

## Story

En tant qu'architecte ou propriétaire de portefeuille, je veux un registre unique des décisions typées, prises par des instances, afin de tracer priorisations, arbitrages, dérogations, planifications, portes, avis et ADR.

## Critères d'acceptation

- [ ] Type `decision` (ID `DEC-NNN`, dossier `decisions/`) avec `type` : `priorisation`, `arbitrage`, `derogation`, `planification`, `porte`, `avis_architecture`, `adr`
- [ ] Type `instance` (ID `INS-NN`, dossier `instances/`) : comité de portefeuille, comité DSI, revue d'architecture ; agenda de séances
- [ ] Renommage des schémas zod, routes, libellés, écrans ; les ADR deviennent des décisions de type `adr`, les revues des instances de type `revue_architecture` (étape de migration L4-E01-F05)
- [ ] Cycle : brouillon → soumise → acceptee | rejetee ; remplacee si supplantée ; une décision acceptée ne se modifie plus (le texte reste éditable comme MVP-E12-F06, à confirmer)
- [ ] Une décision soumise est inscrite à la prochaine séance de son instance
- [ ] `adr` et `revue_architecture` n'existent qu'avec l'extension Architecture ; menu : Flash, Roadmap, Planification, Initiatives, Adhérences, Décisions, Instances, Applications, extensions en bas
- [ ] Trace et tâches de l'ADR (ADR projet existant) conservées pour toutes les décisions

## Règles métier

Règles citées : RG-DEC-01 (une décision acceptée ne se modifie plus ; elle peut seulement être remplacée), RG-DEC-02 (le type ADR et l'instance « revue d'architecture » n'existent qu'avec l'extension Architecture). Sources : `docs/spec-roadmap.md` › « Registre des décisions et instances », « Mise en œuvre », « Règles de gestion consolidées » ; ADR projet `docs/adr/ADR-PROJET-id-decisions-et-instances.md`.

1. **Sept types de décision** (spec › Registre) : priorisation, arbitrage, dérogation, planification, porte, avis d'architecture, ADR. Le type se choisit à la création et ne change plus. Chaque type a une instance par défaut (priorisation, arbitrage, dérogation, planification : comité de portefeuille ; porte : comité DSI ; avis d'architecture et ADR : revue d'architecture), modifiable avant la soumission.
2. **Cycle de vie** (spec › Cycle de vie) : brouillon → soumise → acceptee ou rejetee ; remplacee quand une décision ultérieure la supplante. `soumise` peut revenir en `brouillon`. `depreciee` (héritée du MVP) suit `acceptee`. Une décision sans texte n'est pas soumise (règle du MVP : `decision_sans_texte`).
3. **Soumission et agenda** (spec › Instance) : une décision soumise est inscrite à la prochaine séance de son instance (séance `planifiee`, date à venir, même type d'instance, même portefeuille ou séance sans portefeuille). Sans séance : la soumission réussit, l'alerte `aucune_seance_prevue` est levée (rien ne bloque).
4. **Décision acceptée** (RG-DEC-01) : décideur, liens et statut ne changent que par les commandes du cycle de vie ; le remplacement (`remplacerAdr`) passe l'ancienne en `remplacee` et pose le lien `remplace`. Le texte reste éditable (hypothèse, à confirmer).
5. **Extension Architecture** (RG-DEC-02, spec › Périmètres produit) : inactive, `adr` et `revue_architecture` ne sont ni créables ni visibles ; aucune donnée n'est supprimée.
6. **Instances** (spec › Instance) : trois types ; une instance a un agenda ; les séances gardent le flux du MVP (planifiée, ordre du jour validé, tenue, close).
7. **Trace et tâches** (ADR projet existant) : conservées pour tous les types de décision.
8. **Migration** (spec › Mise en œuvre) : un ADR existant devient une décision de type `adr`, une revue devient une instance de type `revue_architecture` ; ID conservés ; idempotente, journalisée, à blanc possible.

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

Critères testables (Étant donné / Quand / Alors) :

- Étant donné un fichier `adr/ADR-001.md` (statut `propose`), quand la migration s'exécute, alors `decisions/ADR-001.md` existe (type `decision`, `type_decision: adr`, statut `soumise`), l'ancien fichier est retiré, le journal dit `renomme`, et un second passage ne fait rien.
- Étant donné une décision brouillon avec un corps, quand l'architecte la soumet et qu'une séance planifiée à venir existe pour son instance, alors elle est `soumise` et inscrite à la plus proche ; sans séance, elle est `soumise`, non inscrite, avec l'alerte `aucune_seance_prevue`.
- Étant donné l'extension Architecture inactive, quand on crée une décision de type `adr` ou une instance `revue_architecture`, alors `extension_inactive` ; les listes et le Flash n'incluent pas les objets existants de ces types ; les types `priorisation` ou `comite_portefeuille` restent créables.
- Étant donné une décision `acceptee`, quand on modifie son décideur, alors refus ; quand on corrige son titre ou son corps, alors accepté et tracé.
- Étant donné un nouvel objet, quand il est créé après `ADR-007`, alors son ID est `DEC-008` ; une instance après `REV-2026-03` reçoit `INS-01`.

## Cas limites

- Un ID `ADR-NNN` ou `REV-AAAA-NN` cité dans un lien, un corps ou une notification reste résolu ; un ID `DEC-` et un `ADR-` de même numéro ne sont pas confondus (ID distincts).
- Fichier d'avant migration non lisible (en-tête illisible, schéma invalide) : journalisé `erreur`, laissé intact, la migration continue ; une décision déjà migrée est ignorée.
- Dossier cible déjà occupé par un fichier du même ID : l'ancien n'est pas retiré, journal `erreur` (jamais d'écrasement silencieux).
- Décision sans instance par défaut connue (type inconnu d'un fichier à la main) : refus de lecture comme tout schéma invalide, pas d'invention.
- Portefeuille inconnu sur une décision ou une séance : enregistré, alerte `portefeuille_inconnu`.
- Instance sans séance planifiée : liste vide d'agenda, état vide à l'écran.
- Sans assistant : aucun impact (F01 n'utilise pas l'IA).
- Droits : création et soumission réservées à l'architecte, décision au décideur, lecture à tous (matrice existante).

## Questions ouvertes

1. Compatibilité des ID : **tranché par l'ADR projet** `ADR-PROJET-id-decisions-et-instances.md` (ID conservés, nouveaux `DEC-`/`INS-`) ; à confirmer par le propriétaire du produit.
2. Correspondance des statuts : **tranchée par l'ADR projet** (propose → soumise, accepte → acceptee, refuse → rejetee, remplace → remplacee, deprecie → depreciee conservée) ; `reporte` n'est pas un statut mais une issue de séance (inchangée).
3. RG-DEC-01 stricte (« ne se modifie plus ») ou texte éditable (MVP-E12-F06) ? Hypothèse : texte éditable, champs d'engagement figés. À confirmer.
4. L'instance « comité » est-elle un objet persistant distinct de ses séances (membres permanents) ? Hypothèse : non ; un objet `instance` est une séance.
5. Qui peut créer une décision de type porte, priorisation, planification ? Hypothèse : l'architecte seul jusqu'à L4-E10 et L4-E05.
6. Effets à l'acceptation des types hors ADR : reportés aux epics qui les portent (L4-E05, L4-E08, L4-E10).

## Définition de terminé

- [ ] LLD validé (`docs/lld/L4-E07-F01.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
