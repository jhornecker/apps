# UX-E10-F01 · Critères de notation et note proposée

**Epic** : UX-E10 · Notation des applications  
**Périmètre** : cœur ; domaine, application, API, fichiers (aucun écran : F08, F09)  
**Sources** : décisions N1, N2, N2 bis, N4, N8 ; maquette validée le 6 décembre 2026, `docs/maquettes/qualification-evaluation/06_saisie_criteres.html` (fonction `noteProposee`, encadré « À valider »), `07_referentiel_techno.html` (« Effet sur les applications »)  
**Dépend de** : rien dans l'epic (premier lot). Le critère « fin de support » se calcule avec F04 ; le critère « évaluation de l'architecture » vient de F06 : tant qu'ils n'existent pas, ces critères sont vides et ignorés  
**LLD** : `docs/lld/UX-E10-F01.md` · **État** : développé (lot UX-E10-L1, sans écran)

## Contexte

Aujourd'hui, `santeTechnique` et `adequationFonctionnelle` (1 à 5, facultatives) se saisissent à la main dans la fiche application, sans justification ni critère (`objets/application.ts`). La décision N1 veut une note **proposée** par quelques critères simples, puis **retenue** par un humain (F02). Cette feature pose les critères, leur provenance et le calcul de la note proposée, sur les deux axes. Le nombre d'utilisateurs entre aussi dans la fiche : c'est un poids, pas un critère (N4).

## Story

En tant qu'architecte, je veux renseigner quelques critères simples sur une application et voir la note de santé technique et d'adéquation fonctionnelle qu'ils proposent, pour noter sur des faits et non à l'intuition.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-CRI-01 | **Santé technique : quatre critères**, tous facultatifs : fin de support (calculée, F04), dette et vulnérabilités (`faible`, `moyenne`, `forte`), stabilité en production (`bonne`, `moyenne`, `mauvaise`), évaluation de l'architecture (note de 1 à 5, F06). | N2, maquette 06 |
| RG-CRI-02 | **Adéquation fonctionnelle : trois critères**, tous facultatifs : complétude fonctionnelle (`complete`, `partielle`, `insuffisante`), satisfaction utilisateurs et métier (`bonne`, `moyenne`, `mauvaise`), contournements manuels (`aucun`, `quelques_uns`, `nombreux`). « Couverture des besoins » est remplacée par « complétude » (même sens). | N2, N2 bis, maquette 06 |
| RG-CRI-03 | **Barème** : un critère à trois crans vaut 5 (bon), 3 (moyen) ou 1 (mauvais). Fin de support : supportée = 5, fin dans moins de 2 ans = 3, hors support = 1. Évaluation de l'architecture : sa note de 1 à 5, telle quelle. | maquette 06 (« À valider »), 07 |
| RG-CRI-04 | **Note proposée** d'un axe = moyenne simple des critères **renseignés** de l'axe, arrondie à l'entier le plus proche (un demi s'arrondit vers le haut : 3,5 → 4, comme `Math.round` de la maquette). Un critère vide est ignoré, il ne vaut jamais 0 ni 3. | N2, N8 |
| RG-CRI-05 | **Plafond** : si un critère renseigné de l'axe est à 1 (son plus mauvais niveau : hors support, dette forte, stabilité mauvaise, architecture à 1, complétude insuffisante, satisfaction mauvaise, contournements nombreux), la note proposée de l'axe vaut au plus 2. | N8 |
| RG-CRI-06 | **Aucun critère renseigné** sur un axe : pas de note proposée (`null`) ; la note se saisit à la main (F02, mode `manuelle`). | N6, maquette 06 (« aucun critère renseigné ») |
| RG-CRI-07 | Le calcul rend aussi son **explication** en faits (critères comptés et leur valeur, moyenne non arrondie, plafond appliqué et critères qui l'appliquent), jamais en texte : l'écran compose la phrase (« moyenne de 3 critères (…) = 3,7 → 4 ; plafonnée à 2 : dette au plus bas »). | maquette 06 (`#s-calc`), `typage.md` (pas de libellé dans le domaine) |
| RG-CRI-08 | Chaque critère saisi porte sa **provenance** (`saisi`, `importe`, `assistant` ; `calcul` pour les critères calculés), son auteur et sa date. Une proposition de l'assistant ne compte qu'une fois retenue (F12) ; elle prend alors la provenance `assistant`. | maquette 06 (« Chaque valeur porte son auteur… »), `ia.md` |
| RG-CRI-09 | **Nombre d'utilisateurs** : entier ≥ 0, facultatif, avec sa provenance. Il n'entre dans **aucune** note. Il sert à la priorité de refonte (F02), au tri et à la taille de la bulle sur la carte TIME (F09). Vide : « sans objet ou inconnu ». | N2 bis, N4 |
| RG-CRI-10 | **Criticité** (existante, `basse`, `moyenne`, `haute`) n'entre pas dans la note : elle colore la carte TIME. Inchangée. | maquette 06 (« Criticité et poids ne font pas la note ») |
| RG-CRI-11 | Commande `renseignerCriteres(application, critères)` : écrit les critères fournis (une valeur `null` efface le critère), pose auteur, date et provenance `saisi` ; tracée dans l'historique de l'application (note d'écriture `renseignerCriteres`). Elle ne change **jamais** la note retenue (F02). Rôles : architecte (comme `mettreAJourApplication`). | N1, `stockage.md` |
| RG-CRI-12 | Les fonctions de calcul sont **pures** (domaine, sans horloge implicite : la date du jour est un paramètre pour la fin de support). Elles sont la seule source du calcul : la fiche, le parc, l'import et l'assistant les appellent. | `architecture.md` |

## Critères d'acceptation

- [ ] Schéma zod `CriteresNotation` (six critères saisis, chacun `{ valeur, provenance, par, le }` ou nul) et `nombreUtilisateurs` (`{ valeur, provenance, par, le }` ou nul) dans `Application`, **omis du fichier tant qu'ils sont vides**
- [ ] Énumérations en codes neutres (`faible | moyenne | forte`, `complete | partielle | insuffisante`, `aucun | quelques_uns | nombreux`, `saisi | importe | assistant | calcul`) ; libellés dans `locales/fr`
- [ ] Fonction pure `noteProposee(axe, critères, finDeSupport, noteArchitecture)` → `{ note, moyenne, comptes, plafond, critèresAuPlusBas }` ; barème RG-CRI-03 en une seule table
- [ ] Commande `renseignerCriteres` et route API ; requête de lecture qui rend critères, notes proposées et explication (le front ne calcule rien)
- [ ] Une application existante sans ces champs se lit sans erreur ; ses notes existantes restent intactes
- [ ] Aucun libellé dans le domaine

## Critères Étant donné / Quand / Alors

Données fictives de la maquette (APP-002 Portail distributeurs).

- Étant donné fin de support « moins de 2 ans » (3), dette vide, stabilité vide, architecture vide, alors santé proposée = 3 (« moyenne de 1 critère »).
- Étant donné fin de support 3, dette `forte` (1), stabilité `bonne` (5), architecture 4, alors moyenne 3,25 → 3, plafonnée à 2 (dette au plus bas) : santé proposée = 2.
- Étant donné complétude `partielle` (3), satisfaction `moyenne` (3), contournements vides, alors adéquation proposée = 3.
- Étant donné les trois critères d'adéquation vides, alors adéquation proposée = `null`.
- Étant donné complétude `complete` (5) et satisfaction `moyenne` (3), alors moyenne 4 → 4, pas de plafond.
- Étant donné 1 400 utilisateurs saisis, alors aucune note ne change.

## Impacts modèle et stockage (existant → cible)

- `objets/application.ts` : ajout de `criteres` (objet des six critères saisis, chacun nullable) et de `nombreUtilisateurs` (nullable). Clés YAML `criteres` (`dette`, `stabilite`, `completude`, `satisfaction`, `contournements` ; le critère d'architecture est porté par F06, la fin de support se calcule) et `nombre_utilisateurs`, **omises tant que vides**.
- `santeTechnique` et `adequationFonctionnelle` gardent leur sens de **note retenue** (celle qui place l'application sur la carte TIME) : aucun renommage, aucune migration ; F02 ajoute le mode et le motif.
- `CHAMPS_MODIFIABLES.application` : les critères ne passent **pas** par `mettreAJourApplication` (commande dédiée) ; `nombreUtilisateurs` y entre (saisie directe).
- Champ existant `finSupport` (année entière) : conservé ; F04 dit comment il sert de repli au critère de fin de support.
- **Aucune migration** (`ETAPES_MIGRATION` inchangé).
- Conventions à mettre à jour lors du dev (non modifiées ici) : `typage.md` (schéma `application` : critères, provenance, énumérations), `stockage.md` (clés `criteres`, `nombre_utilisateurs` omises tant que vides ; note d'écriture `renseignerCriteres`).

## Maquette de référence

`06_saisie_criteres.html`, vue « Une application » : blocs « Santé technique » et « Adéquation fonctionnelle », calcul en direct (`noteProposee`), bloc « Criticité et poids ne font pas la note ». L'écran est F08.

## Tests

- Domaine (Vitest) : barème ; moyenne et arrondi (3,5 → 4 ; 2,5 → 3) ; plafond sur chaque critère au plus bas ; critères vides ignorés ; axe vide → `null` ; explication (comptes, plafond).
- Application (adaptateurs en mémoire) : `renseignerCriteres` écrit, efface, trace ; ne touche pas `santeTechnique` ; refus hors rôle ; relecture d'une application sans critères.
- Fichiers : aller-retour YAML, clés omises tant que vides, ordre stable.

## Questions ouvertes

**Tranchées au LLD (lot L1)** : Q1 demi vers le haut, plafond sans effet sous 2 ; Q2 oui, une architecture à 1 plafonne ; Q3 décision du porteur (EPIC Q6) : valeur importée prise telle quelle, provenance `importe` ; Q4 hors epic ; Q5 une seule valeur. **Écart à cette feature** : `nombreUtilisateurs` passe par `renseignerCriteres` (il porte sa provenance, son auteur et sa date), pas par `mettreAJourApplication` ; `CHAMPS_MODIFIABLES.application` n'est pas élargi.

1. **Arrondi** : demi vers le haut (proposition, comme la maquette) ou arrondi bancaire ? Un plafond à 2 s'applique-t-il aussi quand la moyenne est déjà sous 2 (sans effet) : oui, sans effet.
2. **Plafond pour l'architecture** : une note d'architecture à 1 plafonne-t-elle la santé à 2 comme les autres critères au plus bas (proposition : oui), ou seulement les critères à trois crans ?
3. **Valeur importée** : validée d'office ou à valider comme une proposition de l'assistant ? (maquette 01, « À valider » ; proposition : validée d'office, provenance `importe`).
4. **Stabilité « importable plus tard »** depuis l'outil d'incidents : hors de cet epic (proposition) ; la provenance `importe` le permettra sans changement de schéma.
5. **Nombre d'utilisateurs** : une seule valeur, ou une par typologie (distributeurs, ADV) ? Proposition : une seule valeur, la typologie relève de la grille de qualification (hors epic).
