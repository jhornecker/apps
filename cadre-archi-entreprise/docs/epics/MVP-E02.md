# Spec d'epic — MVP-E02 · Domaine

**Branche d'epic** : `epic/MVP-E02-domaine` (depuis `develop-cadre`)
**Objectif** : figer le contrat commun — ID typés, huit schémas zod, liens typés, cycles de vie et règles de cohérence — en TypeScript pur dans `@cadre/domaine`. Tout le reste du code en dépend.
**Chaîne** : pas de LLD par feature, cette spec d'epic en tient lieu ; audit en fin de lot (domaine : tests exhaustifs).

## Lotissement

| Lot | Branche | Features | Pourquoi ensemble |
| --- | --- | --- | --- |
| L1 | `lot/MVP-E02-L1` | F01 Objets valeur et ID typés · F02 Schémas zod des huit types | Les schémas sont bâtis sur les ID et les objets valeur |
| L2 | `lot/MVP-E02-L2` | F03 Liens typés et couples · F04 Cycles de vie et cohérence | Les règles de cohérence lisent les liens |

## Décisions de conception

| Sujet | Choix |
| --- | --- |
| Zod | zod 4 (`z.toJSONSchema` natif). Seule dépendance du domaine |
| Casse | Schémas du domaine en **camelCase** (`classementEcheance`, `requisAvant`). La conversion depuis le YAML `snake_case` est faite une seule fois dans l'adaptateur `fichiers` (`typage.md`). Les **valeurs** d'énumération restent les codes neutres tels quels (`en_instruction`) |
| Objets | `z.strictObject` : un champ inconnu est rejeté (faute de frappe détectée) |
| Dates | Chaînes ISO `AAAA-MM-JJ`, **calendrier vérifié** (le 30 février est refusé). Échéance d'initiative : `AAAA`, `AAAA-Tn` ou `AAAA-MM-JJ` |
| Valeurs vides | `null` explicite pour une valeur « non renseignée » (`editeur: null`), jamais une chaîne vide ; `tags`, `liens`, `commentaires`, `piecesJointes` valent `[]` par défaut |
| Corps | Le corps markdown est porté par `corps: string` (défaut `''`) ; l'adaptateur sépare l'en-tête YAML et le corps |
| Champs gérés par l'outil | `creeLe`, `creePar`, `modifieLe`, `modifiePar` : obligatoires dans l'objet stocké |
| Liens | Union discriminée sur `type` : chaque type de lien a son schéma d'attributs. Le **couple** (type source, lien, type cible) est vérifié à part (F03). Le type de la cible se déduit du préfixe de son ID |
| Erreurs | `ErreurMetier` : union discriminée sur `code`, **sans libellé** (les libellés sont dans les fichiers de langue). Les règles retournent un `Result` |
| Pièces jointes | Chemin relatif sous `documents/`, sans `..` ni `/` initial |
| Périmètre | Huit types du MVP. `capacite` (CAP) est du lot 2 et n'est pas modélisé |

## Hypothèses à valider (la spec ne les tranche pas)

1. **Transitions de statut** (F04) : la spec liste les statuts mais pas les transitions. Table proposée dans `cycles-de-vie.ts` ; tout autre passage est refusé.
2. **Lien `modifie`** (ADR → application) : attribut `champ` limité à `time` ou `statut` (« classement TIME, état » dans la spec).
3. **Sources de qualification** : `edb`, `etude_opportunite`, `saisie` (les trois de la spec).
4. **Champs optionnels d'une initiative** : seuls `categorie` est obligatoire hors statut ; sponsor, porteur, échéance, classement et valeur sont `null` tant que non renseignés (une initiative `brouillon` est incomplète par nature).
5. **Enjeu** : `indicateur`, `porteur` et `horizon` peuvent être `null` (le menu prévoit « enjeux sans indicateur »).

## Lot L1 — détail

### MVP-E02-F01 · Objets valeur et ID typés
- Huit ID typés (brand zod) avec motifs de `typage.md` ; aucun ID valide ne contient `/` ni `..`.
- `ObjetId` (union), `typeDepuisId` (préfixe → type d'objet), `TYPES_OBJET`.
- `ErreurMetier`, `DateIso`, `Echeance`.
- `Result` (déjà en place, E01).

### MVP-E02-F02 · Schémas zod des huit types
- Un fichier par type dans `packages/domaine/src/objets/`, champs communs mutualisés, `Objet` = union discriminée sur `type`.
- Types par `z.infer`, schémas JSON par `z.toJSONSchema`.
- Les exemples YAML de la spec sont des fixtures valides ; une série d'exemples faux est rejetée.

## Lot L2 — détail

### MVP-E02-F03 · Liens typés et couples autorisés
- `COUPLES` (16 couples de `typage.md`), `verifierLien`, `verifierLiensObjet`.
- Un lien hors table → `lien_couple_interdit`. Un lien est lu dans son objet source uniquement ; `liensEntrants` est fourni à partir d'un ensemble d'objets (l'index SQLite en E03 en sera l'implémentation).

### MVP-E02-F04 · Cycles de vie et règles de cohérence
- `TRANSITIONS` par type, `verifierTransition`.
- Initiative non décidable avec un ADR bloquant `propose` ; NC `acceptee` ciblée par un ADR `accepte` ; NC `en_remediation` avec `remediee_par` ; initiative `transitoire` avec échéance de classement.
- `calculerCompletude` : indicatif, ne bloque jamais.

## Critères de sortie de l'epic
- [ ] `pnpm verifier` passe ; dependency-cruiser confirme que le domaine n'importe que zod
- [ ] Les huit exemples YAML de la spec sont valides ; les cas faux sont rejetés
- [ ] Toutes les paires de la table `COUPLES` sont testées dans les deux sens (autorisé / interdit)
- [ ] Chaque transition possible de chaque type est testée (autorisée ou refusée)
- [ ] Les quatre règles de cohérence et la non-obligation de la complétude sont testées
- [x] Le test i18n est rebranché sur les énumérations du domaine (`outillage/tests/i18n-domaine.test.ts`)
