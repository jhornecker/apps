# MVP-E02-F02 · Schémas zod des huit types

**Epic** : MVP-E02 · Domaine  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E02-F01  
**Référence spec** : Schémas YAML du MVP

## Story

En tant que développeur, je veux un schéma zod par type d'objet conforme aux schémas YAML de la spec, afin d'avoir une seule source de vérité pour les types, la validation et les formulaires.

## Critères d'acceptation

- [x] Un schéma par type : regle, enjeu, gap, initiative, application, adr, revue, nc
- [x] Les champs, énumérations et valeurs par défaut correspondent à la spec
- [x] Types dérivés par z.infer, schémas JSON dérivés par z.toJSONSchema
- [x] Les exemples YAML de la spec sont valides ; des exemples volontairement faux sont rejetés

## Règles métier

- Spec d'epic `docs/epics/MVP-E02.md` (lot L1) ; hypothèses à valider listées dans la spec d'epic.
- Un schéma par type dans `packages/domaine/src/objets/`, `z.strictObject` ; clés en camelCase (conversion YAML → TS dans l'adaptateur `fichiers`).
- `Objet` : union discriminée sur `type` ; `schemaJsonDuType` : schéma JSON dérivé de zod pour les formulaires.
- Les exemples de la section « Schémas YAML du MVP » sont les fixtures valides (`tests/fixtures/exemples.ts`).

## Cas limites

- Champ inconnu : rejeté (faute de frappe détectée).
- Initiative `brouillon` : seule la `categorie` est obligatoire hors champs communs ; la qualification reçoit dix réponses vides par défaut.
- `completude` est stockée mais calculée (E02-F04) ; une valeur hors 0 à 10 est refusée.
- Pièce jointe : chemin sous `documents/` uniquement, sans `..`, `.`, `//`, `\` ni chemin absolu.
- Un lien porte exactement les attributs de son type : un attribut d'un autre lien est refusé.

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [x] LLD validé (`docs/lld/MVP-E02-F02.md`) si la chaîne le prévoit
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
