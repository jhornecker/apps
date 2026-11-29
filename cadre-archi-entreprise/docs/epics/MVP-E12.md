# Spec d'epic — MVP-E12 · Édition et saisie liée au référentiel

**Branche d'epic** : `epic/MVP-E12-edition-et-saisie-liee` (depuis `develop-cadre`)

**Origine** : retours d'usage sur les écrans d'E08. Les objets ne se modifient qu'à la création ou par import ; les champs qui désignent un autre objet demandent un ID tapé de mémoire (« Règle (ID) ») ; la matrice des gaps n'affiche que des IDs ; on inscrit un ADR à une revue en connaissant son identifiant alors que la revue porte la date.

**Objectif** : (1) toute saisie d'un objet lié est une **recherche libre à autocomplétion** sur le référentiel ; (2) on n'affiche pas un ID seul quand son libellé est connu ; (3) tous les objets se modifient à la main, par un formulaire généré depuis une liste blanche de champs modifiables.

**Epic itératif.** Chaque lot livre une amélioration validée seule. De nouvelles features de correction s'ajoutent à la fin du backlog au fil des retours (voir « Backlog itératif »). Chaque lot a son audit ; les principes qui se dégagent sont reportés dans les conventions (`docs/conventions/front-nuxt.md`, section « Saisie et affichage des objets liés »).

**Chaîne** : F01, F02 : dev-front (+ une requête dans l'API) → audit ; F03 : refinement → dev → audit ; F04 : refinement → architecte-lld → dev-back → audit (commandes et sécurité : LLD exigé) ; F05 : dev-front → audit.

## Lotissement

| Lot | Branche | Features | Pourquoi ensemble |
| --- | --- | --- | --- |
| L1 | `lot/MVP-E12-L1` | F01 Recherche à autocomplétion · F02 Libellés lisibles | Le composant de F01 et le libellé de F02 sont les deux briques d'affichage et de saisie des objets liés ; la matrice et les formulaires les utilisent aussitôt |
| L2 | `lot/MVP-E12-L2` | F03 Inscription par date | S'appuie sur F01 ; touche la fiche ADR et la fiche revue |
| L3 | `lot/MVP-E12-L3` | F04 Commandes de modification | Back seul : use cases, liste blanche par type, sécurité ; LLD avant le code |
| L4 | `lot/MVP-E12-L4` | F05 Formulaire de modification | Front seul, généré depuis la liste blanche de F04 |
| L5 | `lot/MVP-E12-L5` | Corrections de l'audit | — |
| L6 | `lot/MVP-E12-L6` | F06 ADR modifiable après décision · F07 Saisie de commentaire · F08 Dépôt de documents | Retours d'usage regroupés (traités d'un seul tenant) : une règle de modification et deux composants de saisie |
| L7 | `lot/MVP-E12-L7` | F09 Listes de liens gérables | Toutes les listes de liens des fiches s'ajoutent et se retirent par la recherche de F01 ; une commande générique bornée par une politique du domaine |

## Principes (repris dans les conventions)

1. **Un champ qui désigne un objet est une recherche libre à autocomplétion**, jamais un ID à taper ni une liste fermée. Il ne propose que les types attendus. La valeur envoyée est l'ID.
2. **On n'affiche pas un ID seul quand son libellé est connu** : « INI-006 · Référentiel client unique ». Le libellé vient de la donnée de l'écran ; jamais une requête par cellule.
3. **Le champ qui porte l'information est celui que l'utilisateur connaît** : une revue se retrouve par sa date (c'est elle qui la porte), pas par son identifiant.
4. **Modifier = les mêmes champs, en édition.** Ce qui est modifiable est décrit **une fois**, par type, dans une liste blanche côté serveur ; le formulaire et le contrôle en dérivent. Ne sont jamais modifiables : ID, type, auteur et dates, historique, liens (commandes dédiées), statut (transitions du cycle de vie).
5. **Un test interdit le retour en arrière** : aucune configuration de formulaire ne contient plus de champ « ID à taper » pour un objet existant.

## Décisions techniques

| Sujet | Choix |
| --- | --- |
| Requête | `ChercherReferences { texte, types, statuts?, limite }` → `ResumeReference[]` (`id`, `type`, `titre`, `statut`, `date` pour une revue). Rôle : tout rôle reconnu. Route `GET /references`. Distincte de `Rechercher` (plein texte, tous types) : types obligatoires, classement par pertinence d'ID et de libellé, saisie vide acceptée (les premiers objets du type, les prochaines dates pour les revues), plafond de 20. Lit l'index seulement |
| Classement | ID exact, ID commençant par la saisie, libellé commençant par la saisie, ID ou libellé contenant la saisie, puis ordre alphabétique des ID. Casse et accents ignorés. Une revue se retrouve aussi par sa date (`2026-12`, `2026-12-03`) |
| Composant | `ReferenceRecherche.vue` (`components/socle/`), pattern combobox ARIA (`role="combobox"`, `listbox`, `aria-activedescendant`), flèches, Entrée, Échap, saisie temporisée (200 ms), résultats tardifs ignorés, résultat mis en cache pour la durée de la page. Valeur du modèle : l'ID, ou vide tant qu'aucune suggestion n'est retenue. Un ID saisi en entier et reconnu est retenu à la sortie du champ |
| Configuration des formulaires | `ChampForm` gagne `kind: 'reference'` avec `types` (et `statuts` au besoin). `kind: 'id'` ne subsiste que pour l'identifiant d'un objet **à créer**. `FormulaireCommande` rend `ReferenceRecherche` pour `reference` ; `construireCorps` envoie l'ID |
| Libellés | `IdLink` gagne `titre` : « ID · libellé » (libellé coupé, infobulle complète). La matrice des gaps affiche le libellé de chaque initiative en colonne (deux lignes). Les écrans dont les données portent déjà le libellé l'affichent ; un résolveur de libellés par lot est au backlog itératif |
| Inscription par date (L2) | Le champ de F01 sur la fiche ADR propose les revues à venir (`planifiee`, `ordre_du_jour_valide`) avec date et instance ; depuis une revue, ajout d'un ADR proposé à l'ordre du jour. La commande `InscrireADRARevue` ne change pas |
| Modification (L3, L4) | Liste blanche par type dans le domaine (`CHAMPS_MODIFIABLES`, une source) et **une commande générique `ModifierObjet`** construite dessus (plutôt qu'une commande par type, qui dupliquerait la liste) ; `regle` et `application` gardent leurs commandes dédiées. `LireFiche` rend `modifiable` (champs éditables pour cet utilisateur et cet état) : c'est ce qui pilote le formulaire de F05. Détail : `docs/lld/MVP-E12-F04.md`. Un porteur ne modifie que ses initiatives |

## Hypothèses à valider

1. **Index suffisant** : la recherche liste les objets d'un type depuis l'index et filtre en mémoire ; vrai pour des centaines d'objets par type, à revoir au-delà.
2. **Pas de saisie libre sans suggestion** : une valeur non retenue n'est pas envoyée. Un utilisateur qui connaît l'ID gagne du temps en le tapant en entier.
3. **Libellé de revue = date + instance** : un titre libre de revue n'est pas affiché dans la suggestion.
4. **Édition des liens** (ajouter ou retirer un `vise`, `touche`…) reste sur ses commandes dédiées ; F05 ne les modifie pas.

## Backlog itératif (à compléter au fil des retours)

- Résolveur de libellés par lot (`GET /libelles?ids=`) pour les listes et les liens qui ne portent que des IDs.
- Création à la volée : « Aucune règle ne correspond — créer » depuis le champ de recherche.
- ~~Édition des liens par le même champ de recherche~~ : fait en L7 (F09).
- Gérer aussi les listes « Cité par » (liens entrants) depuis la fiche cible, en écrivant dans la source.
- Recherche de personnes (porteur, décideur) quand l'annuaire de l'IdP sera exposé.

## Critères de sortie de l'epic
- [ ] Aucun formulaire ne demande plus un ID existant à taper à la main (test)
- [ ] La matrice des gaps affiche le libellé de chaque initiative
- [ ] Un ADR s'inscrit à une revue en la retrouvant par sa date
- [ ] Tous les types se modifient par un formulaire généré depuis la liste blanche ; un champ non modifiable est refusé par le serveur
- [ ] `pnpm verifier` passe ; audit indépendant de chaque lot « fusion possible »

## Bilan du lot L1 (F01 · recherche à autocomplétion, F02 · libellés lisibles)
- `pnpm verifier` : 1 282 tests, 0 violation. **API** : `ChercherReferences` (requête, tout rôle reconnu) et `GET /references` (types obligatoires, statuts et limite facultatifs, 20 résultats au plus ; classement ID exact › ID qui commence › libellé qui commence › date de revue › contient ; casse et accents ignorés ; une revue se retrouve par `2026-12`, `3 décembre`, `décembre 2026` ou son instance). **Front** : `ReferenceRecherche` (combobox ARIA, suggestions « ID · libellé · statut », date et instance pour une revue), `useReferences` (saisie temporisée, réponse périmée ignorée, cache), `ChampForm.kind: 'reference'`. Les onze champs « ID à taper » des formulaires (viser un gap, évaluer une règle, ouvrir une NC, inscrire et décider en revue, remplacer un ADR, rattacher un gap, déroger, fusionner un import…) passent à la recherche ; seul l'identifiant d'un objet **à créer** (application) reste saisi, et un test l'impose. `IdLink` accepte un `titre` : la matrice des gaps affiche le libellé de chaque initiative en colonne.
- **Vérifié dans Chromium** (page d'essai temporaire, API simulée) : Entrée retient la suggestion sans envoyer le formulaire, Échap ferme la liste sans fermer le dialogue, un ID saisi en entier est retenu à la sortie du champ, la liste n'est pas coupée par le dialogue, 0 erreur CSP.
- **Non vérifié** : le parcours complet avec un vrai IdP et la vraie API ; le rendu de la matrice avec les seeds dans un navigateur connecté. **Lot non audité.**

## Bilan du lot L3 (F04 · commandes de modification)
- `pnpm verifier` : 1 308 tests, 0 violation. Domaine : `CHAMPS_MODIFIABLES` et `STATUTS_MODIFIABLES` (la liste blanche, une seule source). Application : `ModifierObjet { id, champs }` pour initiative, ADR, gap, enjeu, non-conformité et revue (`regle` et `application` gardent leurs commandes dédiées) et `champsModifiablesPour(objet, utilisateur)`, partagée avec `LireFiche`, qui rend `modifiable`. API : `POST /commandes/modifierObjet`. LLD : `docs/lld/MVP-E12-F04.md`.
- Règles tenues et testées : aucun champ hors liste blanche (statut, liens, ID, auteur, dates, qualification, classement), refusé avec `champ_non_modifiable` sans rien écrire ni ignorer en silence ; objet en état final ou décidé refusé (`etat_incompatible`) ; porteur limité à ses initiatives (porteur ou créateur) avec refus journalisé ; décideur et lecteur refusés ; valeurs validées par le schéma du type ; corps plafonné à 100 000 caractères ; **sans changement réel, aucune version d'historique** ; historique conservé au changement.
- **Écart consigné (hors périmètre)** : les commandes existantes réservées aux porteurs (`renseignerValeur`, `joindreDocument`…) ne vérifient que le rôle, pas que l'initiative est la leur.

## Bilan des lots L2 et L4 (F03 · inscription, F05 · formulaire de modification)
- **L2 (F03)** : « Inscrire un ADR à l'ordre du jour » sur la fiche revue (recherche d'ADR proposés, revue imposée par la fiche, proposée tant que la revue n'est ni tenue ni close) ; « Ajouter un sujet » dans la séance (ADR ou initiative par recherche, coché, mention « ajouté à la main »). L'inscription depuis l'ADR retrouve la revue par sa date (L1). Libellé propre à une action (`action.libelle.<action>.<champ>`).
- **L4 (F05)** : bouton « Modifier » sur toute fiche dont le serveur annonce des champs modifiables ; la synthèse passe en saisie **sur place** (champs figés en lecture : identifiant, statut, auteur, dates), formulaire **généré depuis des descripteurs** (`utils/edition.ts`) filtrés par `modifiable` ; seul ce qui a changé est envoyé ; `valeur` d'une initiative reconstruite à partir de l'actuelle (nature conservée), coût saisi en entier ; règle et application passent par leurs commandes dédiées ; contrôle de modification concurrente (granularité du jour, « Enregistrer quand même », la version reste dans l'historique). Les anciennes actions « modifier » de la règle et de l'application deviennent « Changer le statut ».
- **Vérifié dans Chromium** sur la vraie page de fiche (vrai layout, API et session simulées) : bouton, ouverture, focus, lecture seule des champs figés, envoi limité aux champs changés, retour en lecture, détection de conflit et « Enregistrer quand même ». `pnpm verifier` : 1 331 tests, 0 violation.
- **Non vérifié** : le parcours avec un vrai IdP et la vraie API ; les écrans de règle, d'application, d'ADR, de gap, d'enjeu, de non-conformité et de revue en édition dans un navigateur (seule l'initiative l'a été) ; la modification concurrente à l'intérieur d'un même jour.
- **Limites assumées** : pas de recherche de personnes (porteur, décideur sont des champs texte) ; pas d'édition des liens ; `ModifierObjet` ne couvre pas la qualification ni le classement d'une initiative (commandes dédiées).
- **Reste à faire** : audit indépendant de l'epic entière, corrections, puis fusion dans `develop-cadre`.

## Audit de l'epic et lot L5 (corrections)
- **Audit indépendant** : fusion possible après corrections ; aucun bloquant ; aucun contournement de la liste blanche trouvé (clés `__proto__`/`constructor`, casse, Unicode, valeur imbriquée, élévation de droits du porteur, TOCTOU, forge de `modifiePar`).
- **Corrigé (L5)** : (1) la description (`corps`) peut être vidée : elle part comme texte vide, jamais `null` que le schéma refuse ; (2) « requis avant » d'un ADR n'est plus un ID de revue tapé : recherche de revue à venir avec la valeur fixe « à la fin de l'instruction », et un test détecte désormais tout champ texte dont l'exemple ressemble à un ID ; (3) **conflit de modification exact** : `modifierObjet` compare l'empreinte du contenu lue avec la fiche (409 `conflit_modification`, « Enregistrer quand même » réécrit sans empreinte) ; la comparaison par date du jour ne subsiste que pour règle et application (commandes dédiées) ; (4) **un porteur ne modifie plus son initiative après l'arbitrage** (brouillon, qualification, instruction seulement). Mineurs : revues sans saisie triées « prochaines d'abord », étiquettes sans doublons, `Objet.parse` redondant retiré, historique testé strictement, JSON hostile testé en route, actions masquées pendant l'édition et focus restitué au bouton « Modifier », nombre de suggestions annoncé, focus sur le premier champ en erreur.
- **Reporté (assumé)** : lecture `index.lire` par revue à chaque frappe (N+1, sans effet à l'échelle visée) ; normalisation des ligatures (« cœur ») ; message « planifiez une revue » quand aucune n'est à venir ; ajout d'un sujet en séance sans filtre de statut par type (le serveur refuse ensuite) ; plafonds de longueur sur `titre`, `tags`, `membres` ; contrôle de cohérence de la date d'une revue avec les ADR « requis avant ».
- **Non revérifié dans un navigateur après L5** : le chemin de conflit par empreinte (testé en composant et en route), le focus et l'annonce vocale.

## Bilan du lot L6 (F06 · ADR, F07 · commentaires, F08 · dépôt)
- **F06** : `champsModifiablesDansEtat` (domaine) : un ADR brouillon ou proposé garde tous ses champs ; un ADR **décidé** (accepté, refusé, remplacé, déprécié) reste modifiable pour `titre`, `tags` et `corps`, jamais pour le décideur ni le statut. Le contrôle est refait dans `modifierObjet` après lecture de l'objet (un champ interdit dans cet état est refusé comme hors liste blanche) et dans `LireFiche.modifiable`. Chaque modification crée une version d'historique. Décision de produit prise sur retour d'usage : elle remplace la règle initiale « un ADR décidé n'est plus modifiable » du LLD de F04.
- **F07** : zone de saisie pleine largeur qui grandit avec le texte (76 à 280 px, ajustée par le CSSOM, redimensionnable), `Ctrl/Cmd+Entrée` envoie, avatars à initiales (`utils/personnes.ts`), erreur reliée à la zone.
- **F08** : `ZoneDepot` (composant partagé) : glisser-déposer ou « parcourir » ; l'`input` natif reste dans le DOM, masqué, donc clavier et focus visibles ; plusieurs fichiers envoyés un par un avec état par fichier ; type vérifié tout de suite (extensions du serveur) ; liste des documents avec pastille de type par famille.
- `pnpm verifier` et tests ajoutés (domaine, application, composants). **Lot non audité** (audit demandé après tous les lots).
- **Vérifié dans Chromium** (vraie page de fiche, API et session simulées) : « Modifier » proposé sur un ADR accepté avec titre, étiquettes et description mais sans décideur ; zone de commentaire pleine largeur qui grandit (76 → 208 px) ; `Ctrl+Entrée` envoie ; input natif masqué ; pastilles de type ; dépôt d'un `.docx` valide avec un `.exe` refusé. Ce contrôle a fait trouver un défaut que les tests unitaires manquaient : un fichier valide déposé avec un refusé **effaçait le message de refus** (ordre des événements) ; corrigé, avec un test du cas mixte.
- **Non vérifié** : le dépôt par un vrai glisser-déposer de la souris (simulé par l'`input`), l'envoi réel vers l'API, le rendu sous les autres thèmes.

## Lot L7 (F09 · listes de liens gérables)
- **Politique du domaine** (`LIENS_GERABLES`, `liens-gerables.ts`) : par type source, les liens ajoutables et retirables à la main et leurs types de cibles (inventaire complet dans la feature F09). Un test garantit qu'ils sont tous des couples autorisés et que `accepte`, `remplace`, `remediee_par` et `traite` (effets de bord) n'y figurent pas. Un ADR n'a de liens à gérer que brouillon ou proposé.
- **Commande `GererLien { id, action: 'ajouter' | 'retirer', lien, empreinte? }`** (rôles : architecte, porteur sur ses initiatives ; contrôle dans le use case, refus journalisé) : refuse un lien hors politique (`lien_non_gerable`), un objet en état non modifiable, un lien vers soi ou vers un objet inexistant, un retrait de lien absent ; inscription : revue planifiée seulement, issue jamais posée ici, pas de désinscription après une issue ; un ADR bloquant non tranché ne vise pas une initiative déjà décidée ; ajouter une cible déjà liée remplace ses attributs ; sans changement réel, aucune version d'historique. Pour `retirer`, type et cible suffisent. `LireFiche` rend `liensGerables` (même calcul que le serveur à l'écriture, `liensGerablesPour`). API : `POST /commandes/gererLien`.
- **Front** : `SectionLiens` affiche « Ajouter » (dialogue du formulaire par configuration, cible par `ReferenceRecherche`, attributs du lien dérivés de `utils/liens.ts`) et « Retirer » par ligne, uniquement pour les listes que le serveur annonce ; un refus s'affiche sous le titre ; la fiche est relue après chaque changement.
- `pnpm verifier` : 1 400 tests, 0 violation.
- **Non vérifié** : le parcours dans un navigateur connecté à la vraie API ; **lot non audité**.
- **Limites assumées** : les listes « Cité par » (entrantes) ne se gèrent pas ; pas de retrait groupé ; pas de confirmation avant un retrait (le lien se rajoute par la même liste, l'historique garde la version précédente).

## Retours d'usage sur L7
- **Lien `modifie` : la valeur, pas seulement le champ** — la liste « Applications modifiées » n'affichait que « Classement TIME » / « Statut ». Le lien porte désormais `valeur` (classement TIME ou statut d'application, vérifiée contre le champ), saisie à l'ajout et affichée dans une colonne « Valeur » (ADR et application). Schéma de lien modifié : `docs/adr/ADR-PROJET-lien-modifie-valeur.md`, spec et `typage.md` alignés, seeds régénérés. Les liens sans valeur (fichiers antérieurs) restent lisibles, cellule vide.
- **Filtres des listes** : l'option vide d'un filtre à choix se lit « Toutes les familles », « Toutes les catégories », « Toutes les gravités », « Tous les classements TIME » (plus le nom du champ seul) ; un test impose cette mention à tout nouveau filtre.
- `pnpm verifier` : 1 402 tests, 0 violation. Non vérifié dans un navigateur.
- **Séance : valider l'ordre du jour renvoyait « l'objet n'est pas dans un état… »** — la recherche d'un sujet proposait n'importe quel ADR (accepté sans dérogation, refusé…) que la validation refuse ensuite. `ChercherReferences` accepte `pour: 'ordre_du_jour'` (ADR décidables, initiatives non closes) ; les sujets proposés et ajoutés à la main portent leur libellé ; un refus du serveur nomme l'objet (« ADR-001 : … »).
- **Actions de suivi d'une revue gérables** : commande `GererActionRevue` (ajouter, modifier, supprimer par rang ; architecte ; à tout moment, revue close comprise ; sans changement réel, rien n'écrit), boutons « Ajouter », « Modifier » et « Supprimer » dans la carte « Actions » de la séance (formulaire par configuration `utils/revues.ts`).
- `pnpm verifier` : 1 416 tests, 0 violation. Non vérifié dans un navigateur.
- **Refonte ergonomique de l'onglet Séance** (retour d'usage) : bouton « + » (composant `BoutonPlus`) qui ouvre un **écran de recherche** (`RechercheSujet`, résultats visibles « ID · libellé · statut », ajout de plusieurs sujets sans refermer) à la place du champ en ligne ; carte **Actions** en tableau (action, responsable, échéance, statut **modifiable sur place**, Modifier, Supprimer, « + » pour ajouter) ; **compte rendu** rendu en markdown avec « Modifier » (`ZoneMarkdown` : Écrire / Aperçu, pleine largeur, grandit avec le texte, redimensionnable, Ctrl/Cmd+Entrée) et commande `RedigerCompteRendu` (architecte, tout état de revue, corps plafonné) ; la clôture ne porte plus que le bouton « Clore la revue ».
- **Filtres de liste** : l'option « Toutes les … » est désormais **sélectionnée par défaut** (les filtres démarraient sans valeur, donc sans option sélectionnée) ; test de non-régression.
- `pnpm verifier` : 1 427 tests, 0 violation, lint sans avertissement. Non vérifié dans un navigateur.
- **Fiche d'une revue : même schéma « + » que les autres** — « Initiatives traitées » (la revue gère son lien `traite`, initiatives non closes) et « ADR inscrits » reçoivent un « + » en tête de bloc et « Retirer » par ligne, **sans passer par « Modifier »** (visibles dès que le serveur annonce des liens gérables). Le sens du lien est masqué : le « + » d'« ADR inscrits » appelle `inscrireAdrARevue` (l'ADR reçoit le lien) et « Retirer » la nouvelle commande `desinscrireAdr` (refusée si la revue est tenue ou close, ou si une issue est posée). Le bouton « Inscrire un ADR à l'ordre du jour » du haut de fiche disparaît ; « Générer le pack de la séance » reste (livrable, pas une liste).
- **« Cité par » reformulé** : chaque liste entrante a un titre qui dit ce qu'elle contient (« Initiatives qui visent ce gap », « ADR qui modifient cette application », « Revues qui la traitent »…) ; le groupe générique devient « Autres objets liés ».
- `pnpm verifier` : 1 436 tests, 0 violation. Non vérifié dans un navigateur.
- **Tableaux partout, « + » partout** : l'ordre du jour de la séance et les sujets proposés passent en `Tableau` (ordre, ID, titre, statut, issue, gestes « Décider » / « Supprimer » ; case « Retenir » pour les propositions) ; le bouton texte « Ajouter » des listes de liens de fiche devient le « + » (`BoutonPlus`), identique partout. « Supprimer » d'un ADR de l'ordre du jour appelle `desinscrireAdr`. Règle : une liste d'objets = un tableau, un ajout = un « + » en tête de bloc.
- **Statut modifiable d'un clic (F10)** : le statut d'une fiche est une pastille cliquable (`MenuStatut`, composant unique pour tous les types) qui ouvre les statuts disponibles ; en choisir un appelle `ChangerStatut` (architecte). Domaine : `statutsDirects` = transitions du cycle de vie, moins celles qui relèvent d'un flux dédié (ADR `accepte`/`refuse` = décideur en revue, `remplace` = remplacement, NC `acceptee` = dérogation, revue = séance). La fiche annonce `statutsAtteignables` ; le domaine revalide transition et cohérence (initiative décidée avec ADR bloquant, NC en remédiation sans gap, ADR sans texte), empreinte contrôlée, historique conservé. Les boutons de tête « Changer d'étape », « Changer le statut » (règle, application), « Proposer l'ADR » et « Lever la non-conformité » disparaissent. Hors périmètre pour l'instant : le même menu dans les cellules « Statut » des listes.
- **Lien `modifie`, suite** : la valeur proposée à l'ajout dépend du champ (matrice TIME ou statuts d'application, remise à zéro au changement de champ) ; la liste affiche une seule colonne « Modification » (« Classement TIME : Migrer ») et dit « valeur non renseignée » pour un lien ancien. Pour corriger un lien ancien : « + », même application, champ et valeur (le lien existant est mis à jour).
