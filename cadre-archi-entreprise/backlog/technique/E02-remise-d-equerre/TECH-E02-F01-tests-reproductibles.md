# TECH-E02-F01 · Tests reproductibles, isolés des seeds locales

**Epic** : TECH-E02 · Remise d'équerre  
**Priorité** : P1 (la suite n'est pas verte sur le poste du porteur)  
**Chaîne d'agents** : dev-back → audit  
**Source** : audit indépendant du porteur, 12 déc.

## Story

En tant que développeur, je veux que la suite de tests donne le même résultat sur tout poste, afin qu'un échec signale un défaut du code et pas des fichiers locaux.

## Constat

Le poste du porteur a 7 échecs sur 8 910 ; la CI est verte. Tous viennent de fichiers ajoutés en local dans `seeds/referentiel/`, non suivis par Git (par exemple un jeu de démo décompressé). Le problème est reproduit en ajoutant le jeu Lumenor : 4 tests tombent.

| Fichier | Test | Pourquoi il dépend du dossier local |
| --- | --- | --- |
| `packages/api/tests/seeds.test.ts:31` | non-dérive « fichiers versionnés = générateur » | lit tout `seeds/referentiel/` (fichiers non suivis compris) |
| `packages/api/tests/seeds.test.ts:52` | l'API sert les seeds | copie `seeds/referentiel/` tel quel, compte les objets |
| `packages/api/tests/seeds.test.ts:132` | cas de référence du budget 2027 | idem |
| `packages/maquette/tests/jeu.test.ts:6` | `jeu.json` = seeds | `lireJeu()` (`packages/maquette/scripts/generer-jeu.ts:9`) lit le dossier de travail |
| `packages/maquette/tests/concordance.test.ts:31` | portefeuilles | lit `seeds/referentiel/parametrage/portefeuilles.yaml` (échoue si modifié en local) |

## Correction attendue

1. **Question au porteur** : les ajouts locaux aux seeds sont-ils voulus ? Si oui, il faut régénérer (`pnpm seeds:generer`, puis `pnpm --filter @cadre/maquette jeu:generer`) et versionner ensemble les seeds, `jeu.json` et les attentes des tests. Si non, on applique seulement la suite.
2. Les tests qui ont besoin du jeu (`seeds.test.ts` l. 52 et 132, `jeu.test.ts`, `concordance.test.ts`) lisent la **sortie du générateur** dans un dossier temporaire (`CADRE_SEEDS_SORTIE`), générée une fois par fichier de test. Le générateur versionné tient lieu de jeu de fixtures.
3. Le test de non-dérive ne compare que les fichiers **suivis par Git** (`git ls-files seeds/referentiel`). Sans Git, il compare tout le dossier, comme aujourd'hui. Un fichier suivi et modifié en local reste une dérive, et le test le signale.
4. `lireJeu()` prend le dossier racine en paramètre, avec `seeds/referentiel` par défaut.
5. Documenter dans `seeds/README.md` : « ne pas décompresser un autre jeu dans `seeds/referentiel/` ; utiliser `CADRE_REFERENTIEL` ».

## Test de fin

- [ ] Avec le zip Lumenor décompressé dans `seeds/referentiel/` (fichiers non suivis), `npx vitest run packages/api/tests/seeds.test.ts packages/maquette` passe.
- [ ] Après une modification d'un fichier suivi (par exemple `applications/APP-001.md`), le test de non-dérive échoue avec un message qui nomme le fichier.
- [ ] Le porteur relance `pnpm test` sur son poste : 0 échec.
