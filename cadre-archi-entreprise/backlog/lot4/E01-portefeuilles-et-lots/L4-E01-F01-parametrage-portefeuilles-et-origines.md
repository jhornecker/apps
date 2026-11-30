# L4-E01-F01 · Paramétrage des portefeuilles et des origines ; rattachement des initiatives

**Epic** : L4-E01 · Portefeuilles et lots  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : MVP  
**Référence spec** : `docs/spec-roadmap.md` › Modèle de données › Paramétrage des portefeuilles et des origines ; Portefeuilles ; Origine des initiatives et roadmap unique  
**Maquette** : —

## Story

En tant qu'administrateur, je veux paramétrer les portefeuilles (code, libellé, propriétaire, instance, plafond de P1) et la liste des origines, afin que chaque initiative appartienne à exactement un portefeuille et porte exactement une origine.

## Critères d'acceptation

- [x] `parametrage/portefeuilles.yaml` lu, validé par un schéma zod, rechargé à chaud par le watcher
- [x] Champs `portefeuille`, `origine`, `date_souhaitee` (`AAAA-Tn`) ajoutés au schéma de l'initiative
- [x] Le champ `roadmaps` du MVP est remplacé par `origine` (lecture tolérante des anciens fichiers jusqu'à migration, voir L4-E01-F05)
- [x] Codes neutres, libellés traduits (vue-i18n) ; un code de portefeuille ou d'origine inconnu est signalé, jamais bloquant
- [x] Filtre portefeuille et origine dans la liste des initiatives ; l'origine colore la pastille
- [x] Les champs propres à l'extension Capacité (`enveloppe_squads`, gabarits) sont acceptés mais ignorés tant que l'extension est inactive

## Règles métier

Sections de `docs/spec-roadmap.md` citées entre crochets.

1. **RG-PF-01** : toute initiative appartient à exactement un portefeuille et porte exactement une origine [Portefeuilles ; Règles consolidées]. Le modèle porte un champ chacun ; « exactement un » est une cible de qualité, pas un verrou : l'absence est une alerte « à rattacher », jamais un refus [Mise en œuvre : rien ne bloque une saisie].
2. **Paramétrage** [Paramétrage des portefeuilles et des origines] : `parametrage/portefeuilles.yaml` porte `origines` (liste de codes), `unite_planification`, `horizon_mois` et `portefeuilles` (code, libellé, propriétaire, instance, plafond de P1). Les codes sont neutres (`snake_case`), les libellés d'origine sont traduits (vue-i18n), le libellé d'un portefeuille est celui du fichier.
3. **Valeurs par défaut** : sans fichier, les cinq origines illustratives (`metier`, `architecture`, `technique`, `modernisation`, `reglementaire`) et aucun portefeuille ; `unite_planification: trimestre`, `horizon_mois: 24`. Les portefeuilles sont stables (« sauf réorganisation ») : un code ne se réutilise pas pour un autre sens.
4. **Extension Capacité** [Périmètres produit] : `enveloppe_squads`, `gabarits`, `parametres_caf`, `equipes_transverses`, `portes`… sont acceptés par le lecteur et **ignorés** ; aucune trace à l'écran, aucune erreur.
5. **Date souhaitée** [Origine des initiatives] : format `AAAA-Tn` (T1 à T4), saisie par le demandeur, avant tout arbitrage. Toute autre forme est refusée à la validation du schéma (c'est une erreur de format, pas un code inconnu).
6. **Code inconnu** : un code de portefeuille ou d'origine absent du paramétrage est enregistré tel quel et signalé (`portefeuille_inconnu`, `origine_inconnue`). Un code qui ne respecte pas le motif `snake_case` est refusé (entrée invalide).
7. **Changement de portefeuille** : autorisé, tracé dans l'historique de l'initiative (version avant écriture) ; effet sur les scénarios hors périmètre (L4-E08).
8. **Hot reload** [critère d'acceptation] : une modification du fichier est prise en compte sans redémarrage ; un fichier invalide laisse en vigueur le dernier paramétrage valide et expose l'erreur.
9. **Origine sur la pastille** : la couleur de la pastille de l'initiative dépend de l'origine (variables CSS du thème, jamais de couleur en dur) ; une origine inconnue ou absente a la teinte neutre.
10. **Roadmaps héritées** : lecture tolérante d'un en-tête `roadmaps` (voir spec d'epic) ; il n'est jamais réécrit.

## Critères d'acceptation

- [x] Étant donné un `parametrage/portefeuilles.yaml` valide, quand l'API démarre, alors `GET /portefeuilles` rend origines et portefeuilles.
- [x] Étant donné un fichier modifié pendant l'exécution, quand le watcher le détecte, alors la lecture suivante rend le nouveau paramétrage sans redémarrage.
- [x] Étant donné un fichier au YAML cassé ou au schéma invalide, quand il est rechargé, alors le dernier paramétrage valide reste servi et `erreur` décrit le problème (aucune exception, aucun arrêt).
- [x] Étant donné un fichier absent, alors les cinq origines par défaut sont servies et aucun portefeuille.
- [x] Étant donné un fichier avec `enveloppe_squads` et `gabarits`, alors il est lu sans erreur et ces champs n'apparaissent dans aucune sortie.
- [x] Étant donné une initiative sans portefeuille, quand on lit ses alertes, alors `portefeuille_manquant` est levé ; idem `origine_manquante`. Aucune écriture n'est refusée pour cette raison.
- [x] Étant donné un code de portefeuille absent du paramétrage, quand l'architecte rattache l'initiative, alors l'écriture réussit et l'alerte `portefeuille_inconnu` est levée.
- [x] Étant donné une date souhaitée `2027-T5` ou `2027-03`, alors le rattachement est refusé (`validation`).
- [x] Étant donné un porteur, quand il rattache sa propre initiative en brouillon, alors c'est accepté ; sur l'initiative d'un autre, refus `non_autorise` journalisé ; un lecteur ou un décideur est refusé.
- [x] Étant donné une initiative déjà rattachée à `digital`, quand l'architecte la rattache à `finance`, alors l'écriture réussit et l'historique garde la version `digital`.
- [x] Étant donné la liste des initiatives, quand on filtre par portefeuille puis par origine, alors seules les initiatives correspondantes sont rendues ; le filtre `portefeuille` ou `origine` est accepté par `ListerObjets`.
- [x] Étant donné un ancien fichier avec `roadmaps: [metier]`, alors il se lit, `origine` vaut `metier` et `portefeuille` est nul.

## Cas limites

- Fichier de paramétrage vide, ou liste `origines` vide : défaut des origines ; un doublon de code de portefeuille invalide le fichier (erreur exposée, dernier valide conservé).
- Code d'origine ou de portefeuille avec majuscules, espaces ou `/` : refusé par le motif ; jamais utilisé dans un chemin.
- `plafond_p1` négatif ou non entier : fichier invalide ; absent : sans plafond (`null`).
- Initiative en statut final (`cloturee`, `abandonnee`) : rattachement refusé (`etat_incompatible`), comme toute modification.
- Mode dégradé sans IA : sans objet (aucune IA).
- Rattachement identique (même valeurs) : aucune version d'historique.

## Dépendances

MVP (initiatives, `modifierObjet`, index). Aucune autre feature. Consommé par L4-E01-F04 (import), L4-E01-F05 (migration), L4-E05 (plafond de P1), L5-E01 (gabarits de squad).

## Questions ouvertes

1. Initiative sans portefeuille (anciens fichiers) : alerte « à rattacher », pas de blocage (retenu).
2. Changer une initiative de portefeuille : autorisé, tracé dans l'historique ; effet sur les scénarios à préciser (hypothèse : elle sort des scénarios de l'ancien portefeuille et revient au bac du nouveau). **Réalisé ici : le champ seul change ; l'effet est à porter par L4-E08.**
3. Le MVP du dépôt n'a jamais porté de champ `roadmaps` dans son schéma : son format réel est inconnu. Hypothèse : liste de codes ou texte, la première valeur donne l'origine.
4. Libellés d'origine : traduits côté front (`origine.<code>`) ; une origine ajoutée au paramétrage s'affiche par son code tant qu'elle n'est pas traduite.

## Définition de terminé

- [x] LLD validé (`docs/lld/L4-E01-F01.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
