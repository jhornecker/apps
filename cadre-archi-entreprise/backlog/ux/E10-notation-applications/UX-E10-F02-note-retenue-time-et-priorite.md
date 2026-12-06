# UX-E10-F02 · Note retenue (proposée, forcée, manuelle), TIME et priorité de refonte

**Epic** : UX-E10 · Notation des applications  
**Périmètre** : cœur ; domaine, application, API, fichiers (aucun écran : F08, F09)  
**Sources** : décisions N1, N4, N6, N8 ; maquette validée le 6 décembre 2026, `06_saisie_criteres.html` (« Résultat, en direct », `quad`, `prio`, vue parc), `02_carte_time.html` (« Écart proposé / décidé », « M », « ✎ »), `01_fiche_qualification.html` (« Classement TIME »)  
**Dépend de** : F01  
**LLD** : `docs/lld/UX-E10-F02.md` · **État** : développé (lot UX-E10-L1, sans écran)

## Contexte

La note proposée (F01) ne compte pas tant qu'un humain ne l'a pas **retenue** (N1). Chaque note est **automatique** (retenue = proposée), **forcée** (proposée puis corrigée, avec un motif) ou **manuelle** (saisie sans critère) (N6). Les deux notes retenues placent l'application sur la carte TIME : le **TIME proposé** en découle (fonction existante `quadrantTime`), le **TIME décidé** reste le champ `time` existant, saisi ou posé par une décision. Le nombre d'utilisateurs, croisé avec le manque d'adéquation, donne une **priorité de refonte** (N4).

## Story

En tant qu'architecte, je veux retenir la note proposée ou la forcer en écrivant pourquoi, et voir le TIME et la priorité de refonte qui en découlent, pour que la carte TIME reflète un travail traçable sans m'imposer de chemin.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-NRE-01 | **Retenir** une note d'un axe : trois modes. `proposee` : la note retenue est la note proposée **à l'instant du geste** (elle est recopiée et datée) ; `forcee` : une note de 1 à 5 différente de la proposée ; `manuelle` : une note de 1 à 5 alors qu'aucune note n'est proposée. | N1, N6 |
| RG-NRE-02 | **Motif** : demandé pour une note forcée (« fortement conseillé » dans la maquette). Proposition : facultatif mais signalé (« ✎ sans motif ») ; voir Q1. Texte brut, 500 caractères au plus. | maquette 06 (`motif-box`) |
| RG-NRE-03 | La note retenue est **figée** : un changement de critère ou de référentiel ne la modifie jamais. Si la proposée du moment diffère de la retenue en mode `proposee`, la requête le signale (« nouvelle proposition : 2 ») ; l'application passe « à revoir » selon F03. | N1, N5 |
| RG-NRE-04 | Une note retenue porte son mode, la proposée au moment du geste, son motif, son auteur et sa date. Elle s'écrit dans `santeTechnique` ou `adequationFonctionnelle` (existants), qui restent la **seule** source de la position sur la carte. | existant, N6 |
| RG-NRE-05 | **Effacer** une note retenue (retour à « non notée ») est permis ; tracé. | N6 (« on laisse libre ») |
| RG-NRE-06 | **TIME proposé** = `quadrantTime(adequation retenue, santé retenue)` (fonction existante, seuil `SEUIL_BONNE_NOTE` = 3) ; nul si une des deux notes retenues manque. | N6, `time.ts`, maquette 06 (`quad`) |
| RG-NRE-07 | **TIME décidé** = champ `time` existant (et sa justification `timeJustification`), saisi ou posé par une décision (`decision modifie application`, champ `time`). **Écart** = TIME décidé renseigné et différent du TIME proposé : signalé, jamais corrigé (comportement existant de `matriceTime`). | N6, `matrice-time.ts`, maquette 02 |
| RG-NRE-08 | **Placée à la main (« M »)** : une note retenue en mode `manuelle` sur au moins un axe. **Note forcée (« ✎ »)** : au moins un axe en mode `forcee`. Les deux marques sont calculées, jamais stockées. | N6, maquette 02 |
| RG-NRE-09 | **Priorité de refonte** (indicateur, hors note) : nulle (« — ») si l'adéquation retenue manque ou dépasse 3 ; sinon `haute` dès 1 000 utilisateurs, `moyenne` dès 300, `basse` en dessous (utilisateurs inconnus : `basse`). Seuils (3, 1 000, 300) : valeurs par défaut, modifiables au paramétrage (Q3). | N4, maquette 06 (`prio`, « À valider ») |
| RG-NRE-10 | **Tri par défaut du parc** : priorité de refonte décroissante, puis nombre d'utilisateurs décroissant. | maquette 06 (`cle('prio')`) |
| RG-NRE-11 | Commande `retenirNotes(application, { sante?, adequation? })` : chaque axe fourni est `{ mode, note?, motif? }` ; refus `note_proposee_absente` (mode `proposee` sans proposition), `note_egale_proposee` (mode `forcee` égal à la proposée : c'est `proposee`), `note_invalide`. Tracée (note d'écriture `retenirNotes`, motif repris). Architecte. | N1 |
| RG-NRE-12 | `mettreAJourApplication` (existant) ne doit plus écrire `santeTechnique` ni `adequationFonctionnelle` en direct : elles passent par `retenirNotes` (mode `manuelle` ou `forcee`), pour ne jamais perdre le mode et le motif. | `modifiable.ts` |

## Critères d'acceptation

- [ ] Schéma zod `NoteRetenue` (`mode`, `proposee`, `motif`, `par`, `le`) ; champs `retenueSante` et `retenueAdequation` dans `Application`, **omis tant que nuls**
- [ ] Commande `retenirNotes` (refus de RG-NRE-11) ; `santeTechnique` et `adequationFonctionnelle` retirés de `CHAMPS_MODIFIABLES.application`
- [ ] Fonctions pures `timePropose`, `ecartTime`, `marquesNotation` (M, ✎), `prioriteRefonte`, `cleTriParc`
- [ ] Requête `notationApplication(id)` : critères, proposées et explication (F01), retenues et mode, TIME proposé, décidé, écart, priorité, marques, « nouvelle proposition » ; le front ne calcule rien
- [ ] Une application existante avec des notes et sans `retenue*` se lit comme deux notes en mode `manuelle` implicite (aucune migration)

## Critères Étant donné / Quand / Alors

Données fictives de la maquette.

- Étant donné APP-002 santé proposée 4, quand je force 3 avec « Montée de version du socle planifiée en T1 2027 (INI-001) », alors santé retenue 3, mode `forcee`, ✎ affiché.
- Étant donné APP-002 adéquation proposée 3, quand je retiens la proposée, alors adéquation retenue 3 (`proposee`) ; TIME proposé `invest` (3 et 3).
- Étant donné APP-001 santé 1 et adéquation 2 retenues, TIME décidé `migrate`, alors TIME proposé `eliminate`, écart signalé.
- Étant donné APP-006 (2 100 utilisateurs, adéquation 2), alors priorité `haute` ; APP-001 (850, adéquation 2) : `moyenne` ; APP-003 (adéquation 4) : « — ».
- Étant donné APP-009 sans aucun critère de santé, quand je retiens « proposée » sur la santé, alors refus `note_proposee_absente`.
- Étant donné une santé retenue 3 en mode `proposee`, quand la dette passe à `forte`, alors la retenue reste 3 et la requête annonce « nouvelle proposition : 2 ».

## Impacts modèle et stockage (existant → cible)

- `objets/application.ts` : `retenueSante`, `retenueAdequation` (nullables) ; YAML `retenue_sante`, `retenue_adequation` omis tant que nuls. `santeTechnique`, `adequationFonctionnelle`, `time`, `timeJustification` inchangés.
- `modifiable.ts` : les deux notes sortent de `CHAMPS_MODIFIABLES.application` (passent par `retenirNotes`). Effet sur l'import xlsx existant (gabarit `applications`, colonnes `adequationFonctionnelle`, `santeTechnique`) : une note importée à la création reste permise et vaut mode `manuelle` (F14 traite l'import de notation).
- `requetes/matrice-time.ts` : `ecart` inchangé ; la carte (F09) place désormais par **notes retenues** (voir F09).
- **Aucune migration**.
- Conventions à mettre à jour lors du dev : `typage.md` (schéma `application`, modes `proposee | forcee | manuelle`), `stockage.md` (clés `retenue_*`, note d'écriture `retenirNotes`).

## Maquette de référence

`06_saisie_criteres.html` (« Résultat, en direct » : santé et adéquation proposées et retenues, motif, TIME, priorité) ; `02_carte_time.html` (écart, M, ✎) ; `01_fiche_qualification.html` (« Classement TIME » : depuis les notes, décidé).

## Tests

- Domaine : modes et refus ; `timePropose` sur les quatre quadrants et les notes manquantes ; seuils de priorité aux bornes (299, 300, 999, 1 000 ; adéquation 3 et 4) ; marques.
- Application : `retenirNotes` écrit, trace, refuse ; `mettreAJourApplication` refuse désormais les notes ; lecture d'une application d'avant (mode implicite).
- Fichiers : aller-retour, clés omises.

## Questions ouvertes

1. ~~**Motif d'une note forcée**~~ **Tranché (porteur, EPIC Q6)** : facultatif, signalé (`marques.sansMotif`), 500 caractères au plus.
2. **TIME cible** (maquette 01 : « Cible Invest, échéance T4 2027 · INI-001 ») : n'existe pas dans le modèle. Proposition : hors epic (la trajectoire porte la cible), à confirmer.
3. ~~**Seuils de la priorité de refonte**~~ **Tranché (porteur, 6 décembre 2026)** : modifiables dans l'outil dès cet epic (`parametrage/`), défauts 3, 1 000, 300 ; écran après maquette validée. **Livré en L1** : `parametrage/notation.yaml`, requête `lireSeuilsNotation`, commande `modifierSeuilsNotation` (architecte, zod, tracée) ; pas d'écran.

**Précisé au LLD** : `manuelle` alors qu'une proposée existe est refusé (`note_proposee_presente`, c'est `forcee`) ; `forcee` sans proposée est refusé (`note_proposee_absente`, c'est `manuelle`) ; `mettreAJourApplication` refuse une note sur une application existante (`modifier_par_retenir_notes`) et l'accepte à la création (mode `manuelle` implicite).
4. **Risque** (criticité × obsolescence, maquette 06 « Résultat ») : indicateur calculé de la grille de qualification (vision § 3, UX-E07). Proposition : hors epic.
5. **Retenir en lot** (« Tout retenir », parc) : une commande `retenirNotes` par application, ou une commande groupée ? Proposition : commande groupée `retenirNotesEnLot` en F12 (propositions de l'assistant) et F09 (parc).
