# L4-E01-F04 · Gabarit d'import enrichi (portefeuille, origine, date souhaitée, lots)

**Epic** : L4-E01 · Portefeuilles et lots  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit  
**Parallélisable** : oui  
**Dépend de** : L4-E01-F02  
**Référence spec** : `docs/spec-roadmap.md` › Origine des initiatives et roadmap unique › Import  
**Maquette** : —

## Story

En tant qu'architecte, je veux importer portefeuille, origine, date souhaitée et lots depuis le gabarit xlsx, afin de reprendre les listes de projets des départements.

## Critères d'acceptation

- [ ] Le gabarit xlsx gagne les colonnes `portefeuille`, `origine`, `date_souhaitee` et un onglet `lots`
- [ ] Un code inconnu est signalé à la revue d'import (MVP-E06-F02), sans bloquer les autres lignes
- [ ] Les lots importés reçoivent leurs ID par l'outil

## Règles métier

1. **RG-PF-01** : toute initiative appartient à exactement un portefeuille et porte exactement une origine ; le gabarit gagne les colonnes `portefeuille`, `origine`, `dateSouhaitee` [Origine des initiatives › Import].
2. **Code inconnu** : un code de portefeuille ou d'origine absent du paramétrage est **signalé à la revue d'import** (erreur de cellule `code_inconnu` sur cette ligne et cette colonne), sans bloquer les autres lignes ; il se corrige dans la revue. Comme pour toute saisie, le signalement n'interdit pas la validation : l'initiative créée porte alors l'alerte « inconnu » de F01. Sans paramétrage branché, aucun code n'est confronté.
3. **Format** : un code mal formé (hors `snake_case`) est une erreur de cellule `valeur_invalide` ; une date souhaitée autre que `AAAA-Tn` est `date_invalide`.
4. **Feuille `lots`** : colonnes `initiative` (obligatoire), `titre` (obligatoire), `statut` (facultatif), `livrables`, `dependDe` (initiatives dont dépend le lot), `applications` (applications touchées, lien « modifie »). **Aucune colonne d'ID** : `INI-NNN-Ln` est attribué par l'outil à l'intégration, à la suite du compteur de l'initiative (jamais réutilisé).
5. **Ordre d'intégration** : les lots passent après les initiatives, quel que soit l'ordre des feuilles ; un lot dont l'initiative n'a pas été intégrée est refusé (`objet_introuvable`) sans bloquer les autres lignes.
6. **Cibles** : l'initiative d'un lot, ses dépendances et ses applications doivent exister (référentiel ou initiatives du fichier pour les deux premières) ; sinon `lien_cible_inconnue` à la revue ; une dépendance d'un lot vers sa propre initiative est `valeur_invalide`.
7. **Statut d'un lot importé** : vide, il vaut `a_planifier` (ou `en_cours` pour le premier lot d'une initiative en réalisation) ; renseigné, il reprend un projet en cours tel quel.
8. **Aucune fusion, aucun arbitrage** pour un lot (pas d'objet existant du même type, pas d'ADR) ; pas de détection de doublon de titre entre lots.
9. L'assistant ne propose jamais de lot (extraction par documents : types d'objets seulement).

## Critères d'acceptation

- [x] Étant donné un classeur dont la feuille `initiatives` porte portefeuille, origine et date souhaitée valides, quand l'architecte valide la ligne, alors l'initiative créée porte ces trois champs.
- [x] Étant donné quatre lignes dont trois à code inconnu (portefeuille, origine, les deux), quand on prépare l'import, alors seules ces trois lignes sont signalées (`code_inconnu`, colonne par colonne), la première est sans erreur.
- [x] Étant donné un code inconnu corrigé dans la revue, alors l'erreur disparaît et l'objet s'intègre.
- [x] Étant donné `2027-T5`, `2027-03` ou `Digital` en cellule, alors l'erreur est signalée sur la colonne.
- [x] Étant donné un ancien gabarit sans les nouvelles colonnes, alors il s'importe comme avant.
- [x] Étant donné une feuille `lots` de deux lignes pour `INI-010` (feuille `initiatives` du même fichier), quand on valide tout, alors `INI-010-L1` et `INI-010-L2` sont attribués, indexés, et inscrits dans les lignes du lot d'import.
- [x] Étant donné une initiative existante dont le compteur est à 3, alors le lot importé reçoit `-L4`.
- [x] Étant donné une dépendance et une application connues, alors les liens du lot sont créés ; inconnues, elles sont signalées.
- [x] Étant donné une initiative du fichier refusée, alors ses lots sont refusés et les autres lignes passent.
- [x] Étant donné le gabarit téléchargé, alors il contient les colonnes et la feuille `lots` documentées dans la feuille d'aide.

## Cas limites

- Initiative terminée (`cloturee`, `abandonnee`) : le lot est refusé (`etat_incompatible`).
- Même lot importé deux fois : deux lots (pas de détection de doublon) ; l'import étant relu à la revue, le doublon se rejette à la main.
- Mode dégradé sans IA : sans objet (l'import xlsx n'utilise pas l'IA).
- Cellule `dependDe` ou `applications` avec plusieurs ID : séparés par `;`.
- Extension Capacité inactive : aucune colonne de charge n'est ajoutée au gabarit.

## Dépendances

L4-E01-F02 (lots), F01 (paramétrage), MVP-E06-F02 (revue d'import).

## Questions ouvertes

1. Un code inconnu est une **erreur de cellule corrigeable** (pas d'avertissement distinct) : prudent, aucun champ nouveau dans le modèle du lot d'import.
2. Dépendances de lot à lot (`INI-041-L1`) : impossibles à l'import (l'ID n'existe pas encore) ; les dépendances importées visent des initiatives entières ; le fin réglage se fait ensuite dans l'onglet Lots.
3. Doublon d'un lot déjà présent dans l'initiative : non détecté (hypothèse).

## Définition de terminé

- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
