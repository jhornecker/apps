# UX-E10-F09 · Écrans : notation du parc en tableau et carte TIME

**Epic** : UX-E10 · Notation des applications  
**Périmètre** : front, requêtes du parc et de la carte (application, API)  
**Sources** : N4, N5, N6, N7 (saisie directe : A) ; maquette validée le 6 décembre 2026, `06_saisie_criteres.html` (vue « Tout le parc »), `02_carte_time.html`  
**Dépend de** : F02, F03 ; F08 (composants partagés)  
**LLD** : **court**, `docs/lld/UX-E10-F09.md` (requêtes `notationParc` et `carteTime`, tri serveur) ; écrans : maquette validée

## Contexte

N7 rend obligatoire, dès le départ, la **saisie directe dans le tableau du parc** (deux axes ou critères). La carte TIME existante (`MatriceTime.vue`, requête `matriceTime`) range les applications dans le quadrant de leur **TIME décidé** (`time`) et liste à part les non classées. La maquette 02 change la règle : la **position** vient des **notes retenues**, la bulle a la taille du **nombre d'utilisateurs**, le TIME décidé ne déplace pas la bulle, il **l'entoure** quand il diffère du proposé.

## Story

En tant qu'architecte, je veux voir tout le parc noté dans un tableau triable où je change une note sur place, et sur une carte TIME en bulles, pour repérer d'un coup d'œil les applications à refondre, à revoir ou à noter.

## Règles d'affichage

| RG | Règle | Source |
| --- | --- | --- |
| RG-VPC-01 | **Tableau du parc** : Application (ID et nom), Criticité, Utilisateurs (« s.o. » si vide), Santé, Adéquation, TIME (pastille, « · M », « ✎ », « non placée »), Priorité refonte, État (« à revoir » + motif, ou « à jour »). Compteurs en tête : applications, placées, sans note ni TIME, à revoir, propositions à retenir. | maquette 06 (parc) |
| RG-VPC-02 | **Tri** sur chaque en-tête, côté serveur ; par défaut priorité de refonte puis utilisateurs (RG-NRE-10). | maquette 06, `front-nuxt.md` |
| RG-VPC-03 | **Saisie directe** : clic sur une case Santé ou Adéquation → note de 1 à 5 en mode `manuelle` ou `forcee` (motif demandé) par `retenirNotes` ; Criticité et Utilisateurs par `mettreAJourApplication`. Une note proposée par l'assistant s'affiche « 2 ? » avec ✓ pour la retenir (F12). Case vide : « à saisir ». | N7, maquette 06 |
| RG-VPC-04 | Boutons « Exporter en xlsx », « Importer un xlsx rempli » (F14), « Demander à l'assistant (applications sans note) » (F12) ; ces deux derniers masqués ou désactivés (avec la raison) tant que leur feature n'est pas livrée ou en mode dégradé. | maquette 06 |
| RG-VPC-05 | **Carte TIME** : santé technique en abscisse, adéquation en ordonnée (notes **retenues**) ; quatre quadrants séparés au seuil 3 (`SEUIL_BONNE_NOTE`, quadrants inégaux) ; une bulle par application placée. | N6, maquette 02 (« À valider ») |
| RG-VPC-06 | **Taille** de la bulle = nombre d'utilisateurs (échelle en racine carrée, légende 100 / 1 000 / 3 000) ; utilisateurs inconnus : bulle de taille fixe en contour. **Couleur** : criticité ou fin de support (bascule ; tranches de fin de support fournies par le serveur). | N4, maquette 02 |
| RG-VPC-07 | **Marques** : anneau + « décidé : X » quand le TIME décidé diffère du proposé ; pastille « à revoir » ; « M » et « ✎ » sous le nom. | maquette 02 |
| RG-VPC-08 | Panneaux à droite : **Priorité de refonte** (les plus hautes), **Non placée** (ce qui manque : « santé technique (aucun critère, pas de saisie à la main) », proposition de l'assistant à retenir, « Noter »), **À revoir** (motif), **Écart proposé / décidé**. | maquette 02 |
| RG-VPC-09 | Clic sur une bulle ou un nom : la fiche de l'application (onglet Notation). Filtres domaine et criticité ; bascule Carte / Liste ; « Exporter en pptx » (Q2). | maquette 02 |
| RG-VPC-10 | Hors rôle architecte : tableau et carte en lecture seule. | `front-nuxt.md` |

## Critères d'acceptation

- [ ] Requête `notationParc` (lignes, compteurs, tri serveur, gestes permis) et requête `carteTime` (points : notes retenues, taille, couleurs, marques, panneaux) ; le front ne calcule rien
- [ ] `matriceTime` existante : conservée pour ses consommateurs, ou remplacée par `carteTime` (à décider au LLD) ; écart de placement documenté
- [ ] `Tableau` (tri externe), `CelluleChamp` / `PastilleEditable` pour la saisie ; carte en SVG sans `style` en ligne, tableau équivalent pour l'accessibilité, variables de thème dans les quatre thèmes
- [ ] Aucun texte en dur ; Playwright : trier par utilisateurs ; saisir une adéquation à 2 sur APP-005 et voir la priorité et la carte changer

## Maquette de référence

`06_saisie_criteres.html#parc` ; `02_carte_time.html`.

## Tests

- Application : `notationParc` (tri par défaut sur les données fictives : APP-006, APP-002, APP-001 en tête) ; `carteTime` (APP-009 non placée, APP-001 avec écart).
- Composants : bulle (taille, contour), légende, panneaux.

## Questions ouvertes

1. ~~**Application avec un TIME décidé mais sans note**~~ **Tranché (porteur, 6 décembre 2026)** : pas de bulle sans notes ; liste « Non placées » avec le TIME décidé rappelé. Détail d'origine : (maquette : APP-010 « M · placée à la main » en Tolerate dans la carte, mais sans santé ni adéquation dans le tableau ; incohérence de la maquette). Proposition : « M » = notes saisies à la main ; un TIME décidé sans notes ne place pas la bulle (liste « Non placée », TIME décidé rappelé).
2. **Export pptx de la carte** : existant ailleurs ? Proposition : hors epic si le rendu ne sait pas dessiner la carte.
3. ~~**Changement de règle de placement**~~ **Tranché (porteur, 6 décembre 2026)** : on place **toujours selon les notes retenues** ; on peut forcer une note, mais la logique reste la même. Le TIME décidé est affiché à côté, et un écart avec la case des notes est signalé. Cela change l'écran existant des applications.
4. Saisie des **critères** dans le tableau (N7 : « deux axes ou critères ») : la maquette ne montre que les deux axes. Proposition : les deux axes dans le tableau, les critères dans la fiche ou par l'import (F14).
