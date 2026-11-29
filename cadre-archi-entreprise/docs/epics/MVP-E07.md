# Spec d'epic — MVP-E07 · Front : socle

**Branche d'epic** : `epic/MVP-E07-front-socle` (depuis `develop-cadre`)

**Objectif** : poser le socle commun du front avant les écrans (E08) : mise en page et thèmes (F01), composants partagés (F02), fiche générique pilotée par une configuration d'affichage par type (F03). Aucun écran de rubrique ici : la liste et la fiche propres à chaque rubrique sont celles d'E08 ; E07 livre ce qu'elles assembleront.
**Chaîne** : écrans = maquette + schéma tiennent lieu de LLD (workflow) ; la spec d'epic tient lieu de LLD pour F01 à F03. dev-front → audit en fin de lot.

## Lotissement

| Lot | Branche | Features | Pourquoi ensemble |
| --- | --- | --- | --- |
| L1 | `lot/MVP-E07-L1` | F01 Mise en page et thème · F02 Composants du socle | F02 s'écrit dans la mise en page de F01 (variables de thème, pastilles, tableaux) ; audit commun du visuel |
| L2 | `lot/MVP-E07-L2` | F03 Fiche générique et configuration d'affichage | Seule feature qui touche l'API (route d'historique) et la sécurité du rendu markdown ; audit à part |
| L3 | `lot/MVP-E07-L3` | F04 Connexion et menu utilisateur | Ajouté après coup : la barre haute montrait l'utilisateur sans moyen de se connecter ni de se déconnecter. Les routes du BFF (E04-F01) existaient déjà ; seul le front manquait. Audit à part (sécurité de la redirection de fin de session) |

## Décisions techniques

| Sujet | Choix |
| --- | --- |
| Mise en page | `layouts/default.vue` : menu latéral (`AppMenu`), barre haute (`AppTopbar`), zone de contenu, cible `#panneau-assistant` à droite pour le panneau assistant (epic IA : il s'y téléporte ; vide, elle ne prend aucune place). Sans session, le layout redirige vers la connexion du BFF (aucun menu ni badge en 401) : pas de layout `nu` séparé |
| Menu | Rubriques décrites dans `utils/menu.ts` (clé de route, clé i18n, groupe principal ou configuration, source du badge) : aucun libellé en dur. En pied : fournisseur LLM et état de l'index, affichés « — » tant que l'API n'expose pas ces informations (hypothèse 3) |
| Badges | Un composable `useBadges` agrège des requêtes existantes (`/flash`, `/matrice-gaps`, `/objets?type=regle&statut=active`). Une erreur ou un 403 sur une source masque le badge, jamais la page. Rouge quand la règle de la spec le dit (ADR en attente > 30 j) |
| Thèmes | `assets/themes/{clair,ardoise,sombre,chaud}.css` : mêmes variables (`--fond`, `--surface`, `--texte`, `--texte-secondaire`, `--couleur-accent`, `--bordure`, plus rayons, ombres, polices), redéfinies par `:root[data-theme='…']`. `clair` est `:root`, sans attribut. Les couleurs de statut sont **dans `clair.css` seul**, sur `:root`, jamais redéfinies : identiques partout. Les fonds de pastille sont des mélanges (`color-mix`) de la couleur de statut avec `--surface`, pour garder le contraste AA dans tous les thèmes |
| Préférence de thème | Par utilisateur : cookie `cadre_theme` (valeur dans une liste fermée, lue côté serveur au rendu pour éviter le flash, `SameSite=Lax`, un an). Pas de stockage serveur au MVP (hypothèse 1). Une valeur inconnue retombe sur `clair` |
| Recherche globale | Champ de la barre haute branché sur `GET /recherche?texte=` ; saisie temporisée (250 ms), 2 caractères minimum, résultats `ResumeObjet` dans un panneau (liste de `IdLink` et `Pill`), navigation au clavier, `Échap` ferme. Un ID exact saisi mène directement à sa fiche |
| Session | `useSession` : `GET /auth/session` (nom, connecté) + `GET /api/moi` (rôles). Utilisateur et rôle dans la barre haute ; initiales dans la pastille d'avatar ; **menu du compte (F04)** : le bouton avatar ouvre « Se déconnecter » (`POST /auth/deconnexion` avec le jeton CSRF de `/auth/session`, puis navigation vers la destination du BFF, filtrée par `cibleDeconnexion` : chemin du site ou https seulement) ; session absente : lien « Se connecter » vers `/auth/connexion`. Le front ne décide aucun droit : il masque ce que les rôles n'autorisent pas (le contrôle reste dans les use cases) |
| Fil d'Ariane | Déclaré par la page : `definePageMeta({ fil: [...] })` pour les rubriques ; la fiche fournit l'ID et le titre de l'objet |
| Composants du socle | `components/socle/` : `Pill` (code neutre de statut → classe de couleur, libellé via `useI18nStatut`), `IdLink`, `Carte`, `Onglets` (ARIA tablist, flèches), `Tableau` (colonnes déclarées, tri, filtre texte, ligne cliquable au clavier), `EtatVide`, `Chargement`, `Erreur` (avec « Réessayer »), `Historique`. Chacun est un composant sans appel réseau : les données arrivent par props. `Tableau` trie et filtre sur le texte affiché (`colonne.texte`), pas sur le code brut ; un lien ou un bouton dans une ligne n'ouvre pas la ligne |
| Couleur d'un statut | Table `utils/statuts.ts` : (type, code) → `conforme` (vert) / `attente` (orange) / `ecart` (rouge) / `derogation` (violet) / `brouillon` (gris). Un code absent de la table : gris. Test : tous les codes de `statut.*.json` sont couverts |
| IdLink | Reconnaît un ID par son motif (`utils/ids.ts`, motifs identiques à ceux du domaine, un test les compare à `ObjetId`) et mène à `/fiches/<ID>` (fiche générique, F03) ; E08 ajoutera les routes de rubrique et `lienFiche` les prendra en charge au même endroit. Un texte qui n'est pas un ID reste du texte |
| Fiche générique | Page `pages/fiches/[id].vue` ← `GET /objets/:id` (`LireFiche` : objet, sortants, entrants). La configuration (`utils/fiches/configuration.ts`) décrit par type : champs du bandeau, onglets, sections de liens (type de lien, sens, colonnes, ordre), attributs affichés. Aucune relation codée à la main dans un composant ; un type sans configuration retombe sur une configuration par défaut (bandeau + tous les liens groupés par type) |
| Onglets communs | Commentaires (lecture et ajout, rôle ≠ lecteur), Documents (liste, téléchargement `attachment` via le proxy, dépôt pour architecte et porteur), Historique (versions de l'objet) |
| Historique | Ajout d'une route `GET /objets/:id/versions` (`ListerVersions` existe et n'est pas exposé) ; sortie validée par zod, liée au type du use case |
| Markdown | `utils/markdown.ts` : `markdown-it` en `html: false`, puis `sanitize-html` à liste blanche (titres, listes, tableaux, code, liens relatifs `/fiches/…` et `https:`, `rel="noopener noreferrer"`). Les ID cités dans le texte deviennent des liens vers leur fiche avant l'assainissement (`decouperIds`, `TexteAvecIds` pour le texte brut : c'est F03 qui rend « tout ID cité » en texte). Un seul composant `Markdown`, qui est le seul endroit où `v-html` est autorisé (règle ESLint `vue/no-v-html` désactivée sur ce fichier seul) |
| i18n | Un fichier par rubrique dans `locales/fr/` (`menu`, `theme`, `recherche`, `socle`, `fiche`) ; un test existant vérifie que chaque clé littérale existe ; la règle ESLint `vue/no-bare-strings-in-template` (déjà en place) interdit un texte en dur dans les `<template>` |
| Tests | Composants du socle en Vitest + Vue Test Utils (happy-dom) ; logique pure en tests unitaires (`utils/`, composables avec client d'API factice) ; `pnpm verifier` à chaque lot. Playwright : un parcours de rendu des thèmes et des fiches arrive avec E08 (aucun écran de rubrique ici) ; l'audit compare à la main les captures Playwright de la mise en page et d'une fiche aux maquettes 01 et 03 |

## Hypothèses à valider

1. **Le thème est une préférence du navigateur de l'utilisateur** (cookie), pas un réglage stocké côté serveur : « par utilisateur » est tenu tant qu'il utilise le même navigateur. Un réglage serveur demanderait une commande et un schéma (epic Paramétrage).
2. **Rubriques sans écran.** Tant qu'E08 n'a pas livré ses pages, les entrées du menu pointent vers des routes qui rendent un état vide « bientôt » ; le menu est complet dès maintenant parce que le badge et la navigation sont testables sans l'écran.
3. **Pied de menu.** Le fournisseur LLM actif et l'état de l'index ne sont exposés par aucune route (le port `Assistant` arrive avec E09) : le pied affiche des tirets. Une route `GET /etat` est à ajouter avec E09 et E08 (Paramétrage).
4. **Badges non disponibles.** « Jours avant la prochaine séance » (Revues), « enjeux sans indicateur », « capacités sans application » et « objets à revoir » (Import) n'ont pas de requête dédiée : ils sont masqués. Les quatre autres (initiatives en instruction, gaps sans initiative, ADR en attente, NC ouvertes, règles actives) sont servis par les requêtes existantes.
5. **Mise en page fidèle, pas pixel-parfaite.** Les maquettes sont des PNG : on reprend la structure, la typographie, les espacements et les couleurs relevés, pas une mesure au pixel. Les captures de l'audit servent à repérer les écarts visibles.
6. **Capacités métier** (lot 2) : l'entrée de menu existe (spec), mais n'a pas d'objet à afficher au MVP ; elle mène à l'état vide.
7. **Liens vers les fiches** : `/fiches/<ID>` est la seule route de fiche jusqu'à E08.

## Critères de sortie de l'epic
- [x] `pnpm verifier` passe
- [x] Menu, barre haute et zone de contenu conformes aux maquettes 01 et 03 (structure, badges, états)
- [x] Quatre thèmes ; couleurs de statut identiques dans les quatre (test sur les fichiers CSS) ; bascule sombre mémorisée
- [x] Recherche globale branchée sur `Rechercher`
- [x] Pill, IdLink, Tableau, EtatVide, Chargement et Erreur utilisés par la fiche (aucune duplication)
- [x] Une fiche de chaque type s'affiche depuis la configuration, avec « cité par », commentaires, documents et historique
- [x] Aucun `v-html` hors du composant `Markdown` ; aucun texte en dur ; aucune couleur en dur dans un composant

## Bilan
- `pnpm verifier` : 1 034 tests (950 à la fin d'E06), 0 violation dependency-cruiser. Front : mise en page (menu, barre haute, cible `#panneau-assistant`), quatre thèmes (clair, ardoise, sombre, chaud) avec statuts identiques, bascule sombre par cookie, recherche globale (combobox ARIA), huit composants du socle, fiche générique `/fiches/<ID>` pilotée par `utils/fiches/configuration.ts` (huit types), rendu markdown assaini (`markdown-it` + `sanitize-html`), route API `GET /objets/:id/versions`.
- Audits L1 « à reprendre » et L2 « fusion possible » (indépendants, lecture seule). Corrigés : contrastes AA (pastille « attente », badge d'alerte, rouge d'écart assombri), couleurs et ombres en variables, recherche (liens imbriqués, fermeture au blur, ARIA, flèche haut, résultats périmés), tableau (tri sur le texte affiché, clic sur un lien de ligne, `aria-sort`), titre du document, redirection sans session ; L2 : course de requêtes sur la fiche, années sans séparateur, liens refusés gardant leur texte, seuls `/fiches/<ID>` et https autorisés, historique du plus récent au plus ancien. **Les corrections n'ont pas été ré-auditées.**
- **Dette / écarts assumés**
  1. Capture visuelle comparée aux maquettes faite à la main sur la mise en page seule (build de production, sans session) ; pas de Playwright de parcours (arrive avec E08).
  2. Badges Revues (J-x), enjeux sans indicateur, capacités sans application et objets à revoir : masqués (pas de requête dédiée). Pied de menu (LLM, index) : tirets.
  3. Le thème est une préférence du navigateur (cookie), pas du compte.
  4. Pas de tests de composants pour `RechercheGlobale`, `AppMenu`, la page fiche et ses onglets (logique extraite et testée : `useRecherche`, `construireFiche`, `formaterChamp`).
  5. Les éléments propres à une rubrique de la maquette 03 (onglets Qualification, Règles et écarts, Schémas, Décisions, cartes Valeur et Contexte C1, pastille « ADR en attente », barre de complétude) sont à ajouter par E08.
  6. Un rechargement échoué après un ajout de commentaire ou de document remplace la fiche par l'état d'erreur ; 413 et type refusé partagent un message.
  7. Aucune route `/etat` (fournisseur LLM, index) ; panneau assistant : cible seulement.
- Prochain epic : E08 (écrans).

## Bilan du lot L3 (F04 · Connexion et menu utilisateur)
- `pnpm verifier` : 1 222 tests, 0 violation. Menu du compte dans la barre haute (nom, rôle, avatar, « Se déconnecter ») et lien « Se connecter » quand la session est perdue.
- **Audit indépendant fait** : fusion possible après corrections, appliquées : `cibleDeconnexion` refuse tabulations, retours à la ligne, espaces de bord et antislash (`/\t/hote` aurait été lu `//hote`) ; `--couleur-sur-accent` défini dans les thèmes ardoise et chaud (avatar et bouton illisibles sinon) ; une déconnexion qui échoue (403, réseau) n'est plus présentée comme réussie : l'état est conservé et une alerte s'affiche, seul un 401 (session déjà expirée) repart sur l'accueil ; `aria-haspopup` remplacé par `aria-controls`, menu fermé à la navigation, libellé accessible « Utilisateur » sans nom ; `terminerSession` extraite et testée (jeton CSRF, 401, 403, réseau).
- **Restent** : le lien « Se connecter » n'emporte pas `retour` (cohérent avec le layout, qui redirige sans `retour`) ; pas de fermeture quand le focus quitte le menu ; la maquette 01 ne montre ni nom ni rôle (écart toléré, pas de maquette du menu) ; menu jamais vu dans un navigateur réel (aucun IdP disponible dans la session) ; si le BFF est en panne, le layout peut boucler sur la connexion (antérieur à F04).
