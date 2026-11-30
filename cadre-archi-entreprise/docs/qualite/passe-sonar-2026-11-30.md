# Passe qualité Sonar — 30 novembre 2026

Branche `fix/qualite-sonar` (depuis `develop-cadre`). Corrections cosmétiques ou de faible risque, comportement inchangé : `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent, les tests passent de 2394 à 2401.

## Méthode et limites

- Il n'y a pas de SonarQube sur ce poste : l'analyse applique les **règles Sonar JS/TS du plugin `eslint-plugin-sonarjs`** via ESLint (config temporaire hors dépôt, `typescript-eslint` + `eslint-plugin-vue`), sur `packages/**/*.{ts,vue}`. Tests, outillage et seeds sont exclus.
- Ce n'est **pas** le moteur SonarQube complet : ni couverture, ni duplication, ni hotspots de sécurité, ni seuils de la « Quality Gate » ne sont mesurés. Les nombres ci-dessous ne sont pas comparables à ceux d'un serveur Sonar.
- `vue/multi-word-component-names` (25) est une règle Vue, pas Sonar : ignorée. Les directives `eslint-disable` « inutiles » (3) viennent de la config temporaire, qui n'active pas `no-control-regex` ni `vue/no-v-html` : sous la config du dépôt elles sont nécessaires (vérifié en les retirant : le lint échoue), elles restent.

## Avant / après

| Règle | Avant | Après | Suite |
|---|---:|---:|---|
| no-nested-template-literals | 29 | 0 | corrigé |
| no-nested-functions | 5 | 0 | corrigé |
| concise-regex | 3 | 0 | corrigé |
| use-type-alias | 2 | 0 | corrigé |
| no-nested-assignment | 1 | 0 | corrigé |
| no-dead-store | 1 | 0 | corrigé |
| no-duplicated-branches | 1 | 0 | fusionné (voulu) |
| misplaced-loop-counter | 1 | 0 | corrigé, test ajouté |
| slow-regex | 25 | 21 | 6 expressions corrigées (4 ne sont plus signalées, 2 restent signalées mais bornées), 19 faux positifs : voir plus bas |
| no-all-duplicated-branches | 1 | 1 | doute de bug, laissé |
| void-use | 1 | 1 | laissé |
| todo-tag | 3 | 3 | faux positifs |
| unused-eslint-disable | 3 | 3 | artefact de l'outil, laissé |
| regex-complexity | 1 | 1 | hors périmètre (pdf.ts) |
| no-nested-conditional | 59 | 57 | non traité (style) ; −2 par effet de bord |
| cognitive-complexity | 57 | 57 | non traité (dette) |
| multi-word-component-names (Vue) | 25 | 25 | hors périmètre |
| **Total** | **218** | **169** | |

## Cas laissés en l'état

- **no-all-duplicated-branches** — `packages/front/components/chat/CarteSynthese.vue`, `valeurDefaut = (nom, valeur) => (nom === 'statut' ? valeur : valeur)`. Les deux branches sont identiques : **soupçon de bug ou de code inachevé** (la valeur par défaut `statut` devait peut-être être traduite en libellé, comme le prévoit la règle « aucun texte en dur », au lieu d'afficher le code brut). Non modifié : à trancher par la feature qui a introduit la synthèse de création (L3-E01-F03).
- **void-use** — `PanneauChat.vue`, `void chat.initialiser()` : idiome du dépôt pour les promesses non attendues (`no-floating-promises`). Le retirer ou ajouter un `.catch` changerait la gestion d'erreur.
- **todo-tag** (`taches-adr.ts`, `domaine/src/objets/adr.ts`, `OngletDecisions.vue`) : ce ne sont pas des tâches à faire mais le **statut métier `todo`** des tâches d'ADR, cité dans des commentaires. Rien à retirer ni à renvoyer au backlog.
- **regex-complexity** — `adaptateurs/documents/src/pdf.ts` (`IGNORES`, 24 sur 20) : alternance de motifs littéraux, sans retour sur trace ; pas de risque, lisibilité seulement.
- **no-duplicated-branches** — `commandes/notifications.ts` : la duplication était voulue (indisponibilité : on interrompt sans marquer ; sinon on marque et on n'interrompt que si le marquage échoue). Fusionnée en une condition équivalente, avec commentaire.

## Décisions slow-regex (revue ReDoS)

Chaque occurrence a été jugée sur la source de l'entrée et mesurée (entrée pathologique de 20 000 à 100 000 caractères).

**Corrigés** (non-régression : entrée pathologique sous la seconde, cas nominaux inchangés)

| Site | Entrée | Constat | Correction |
|---|---|---|---|
| `adaptateurs/documents/src/markdown.ts` (titre) | documents `.md` déposés | cubique : 20 000 caractères > 20 s | analyse linéaire sans retour sur trace |
| `application/src/transcriptions/format.ts` (balises `<…>`) | transcription VTT déposée (jusqu'à 1 M de caractères par cue) | quadratique | balayage par `indexOf`, résultat identique |
| idem (détection VTT, `^\s*` en mode multiligne) | idem | quadratique sur des lignes vides | `^[ \t]*` (les cues indentées avec d'autres espaces ne sont plus détectées ; elles n'étaient de toute façon pas lues par `lireVtt`) |
| idem (balise de voix `<v …>`) | idem | quadratique | recherche limitée aux 400 premiers caractères du cue (l'outil la signale encore, la borne la rend inoffensive) |
| `application/src/commandes/rendu.ts` (titres `##` du corps d'ADR) | corps d'ADR, non plafonné | quadratique | `startsWith` + `trim` |
| `application/src/notifications/adresse.ts` (nouveau, extrait de `commandes/notifications.ts`) | identifiant de l'IdP utilisé comme adresse | quadratique | plafond de 254 caractères avant l'expression (l'outil la signale encore, borne en place) |

Écart connu : un titre markdown fait uniquement de dièses ou d'espaces (`# #`) n'est plus pris pour un titre ; il l'était par accident avant.

**Faux positifs, code inchangé**

- `replace(/\/+$/, '')` × 10 (clients `assistant` ×4, `identite` ×2, `rendu`, `api/configuration`, `bff/config`, `bff/proxy`) : valeurs de configuration de l'opérateur ou URL d'émetteur de l'IdP configuré, courtes. Un trait de fuite sur 100 000 barres demanderait une configuration piégée par l'administrateur lui-même.
- `/(\d+)$/` × 5 (`commun.ts`, `outils-creation.ts`, `import.ts`, `referentiel.ts`, `trace-adr.ts`) : identifiants posés par le système ou validés par les motifs d'ID typés (`typage.md`), noms de fichiers bornés.
- `connaissance.ts` : documentation empaquetée à la construction, de confiance.
- `xlsx/src/lecture.ts` (`formatEstDate`) : quadratique en théorie, mais l'attribut `formatCode` est borné par la taille de balise de l'analyseur XML (8192 caractères) : mesuré 37 ms au pire.
- `notification/src/configuration.ts` (adresse de configuration) et `front/utils/annuaire.ts` (annuaire saisi par l'architecte dans son navigateur) : entrée de confiance ou locale au poste.

## Dette de complexité cognitive : 10 fonctions les plus complexes

| Score | Fichier | Ligne |
|---:|---|---:|
| 82 | `packages/adaptateurs/documents/src/pdf.ts` | 82 |
| 81 | `packages/application/src/chat/creation.ts` | 174 |
| 74 | `packages/application/src/import/interpreter.ts` | 88 |
| 72 | `packages/application/src/commandes/gerer-lien.ts` | 48 |
| 62 | `packages/application/src/commandes/chat.ts` | 154 |
| 59 | `packages/application/src/commandes/adr.ts` | 166 |
| 57 | `packages/adaptateurs/xlsx/src/xml.ts` | 43 |
| 49 | `packages/application/src/commandes/transcription-propositions.ts` | 106 |
| 48 | `packages/adaptateurs/xlsx/src/lecture.ts` | 110 |
| 46 | `packages/application/src/requetes/references.ts` | 57 |

Seuil Sonar : 15. Aucun refactor dans cette passe.
