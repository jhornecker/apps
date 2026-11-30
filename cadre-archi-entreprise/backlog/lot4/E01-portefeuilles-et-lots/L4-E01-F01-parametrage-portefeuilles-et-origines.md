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

- [ ] `parametrage/portefeuilles.yaml` lu, validé par un schéma zod, rechargé à chaud par le watcher
- [ ] Champs `portefeuille`, `origine`, `date_souhaitee` (`AAAA-Tn`) ajoutés au schéma de l'initiative
- [ ] Le champ `roadmaps` du MVP est remplacé par `origine` (lecture tolérante des anciens fichiers jusqu'à migration, voir L4-E01-F05)
- [ ] Codes neutres, libellés traduits (vue-i18n) ; un code de portefeuille ou d'origine inconnu est signalé, jamais bloquant
- [ ] Filtre portefeuille et origine dans la liste des initiatives ; l'origine colore la pastille
- [ ] Les champs propres à l'extension Capacité (`enveloppe_squads`, gabarits) sont acceptés mais ignorés tant que l'extension est inactive

## Règles métier

Règles citées : RG-PF-01, RG-PF-02. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

1. Initiative sans portefeuille (anciens fichiers) : alerte « à rattacher », pas de blocage.
2. Changer une initiative de portefeuille : autorisé, tracé dans l'historique ; effet sur les scénarios à préciser (hypothèse : elle sort des scénarios de l'ancien portefeuille et revient au bac du nouveau).

## Définition de terminé

- [ ] LLD validé (`docs/lld/L4-E01-F01.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
