# LLD court — UX-E04 · Bouton « Ouvrir un exercice » sur la page Budget

**Epic** : `backlog/ux/E04-campagne-budgetaire/EPIC.md` (lot **L3**, avec F05 et F08) · **Spec** : `spec-campagne-budgetaire.md` § 2 · **Existant réutilisé** : commande `creerExercice` (F01, snapshot officiel d'ouverture pris par F04), requête `listerExercices`, `FormulaireCommande`, `EtatVide` · **Dépend de** : F01, F04.

Pas d'ADR. Aucune commande nouvelle, aucun champ nouveau dans les fichiers. Le seul changement de contrat est la sortie de `listerExercices`.

## Décisions prises

| # | Point | Décision | Alternative écartée |
| --- | --- | --- | --- |
| VO-1 | **Qui voit le bouton** | Le **serveur l'annonce** : `listerExercices` rend `peutCreer`, calculé depuis `PERMISSIONS.creerExercice` (architecte, décideur). Le front affiche le bouton si `peutCreer` est vrai et ne connaît aucun rôle. | Tester le rôle dans le front, ou porter `roles` dans l'`ActionConfig` comme seule garde : le front déciderait du droit. |
| VO-2 | **Forme de la sortie** | `listerExercices` rend un objet `{ exercices, peutCreer }` au lieu d'un tableau nu. Changement de contrat fait en S1 (type), S4 (requête), S5 (route), S6 (front), dans cet ordre. | Une requête de plus (`lireDroitsBudget`) : un aller-retour et un use case pour un booléen. |
| VO-3 | **Formulaire** | `FormulaireCommande` avec une `ActionConfig` déclarée dans `utils/budget.ts` (`actionOuvrirExercice`), comme `actionPrendreSnapshot`. Champs : année, titre, mois de début. | Dialogue écrit à la main. |
| VO-4 | **Mode Lecture / Édition** | Le bouton ne dépend pas du mode d'édition : sans exercice il n'y a rien à protéger, et le mode n'est qu'un masque des écrans de la campagne. | Le griser en lecture : l'état vide deviendrait une impasse. |
| VO-5 | **Ce que la livraison de L3 a trouvé** | Une version était déjà livrée sur `pages/budget.vue` (sortie `{ exercices, peutCreer }`, `actionOuvrirExercice`, `anneeSuivante`, bouton dans l'état vide et l'en-tête, tests `ouvrir-exercice.test.ts`). Écart comblé en L3 : la page `pages/arbitrage.vue` (état vide et en-tête). Le bouton et son formulaire sont extraits en `components/budget/BoutonOuvrirExercice.vue`, réemployé par les deux pages ; aucun comportement de `budget.vue` n'a changé (mêmes `data-testid`, mêmes tests). | Recopier le bouton et le formulaire dans la seconde page. |

## 1. Objectif

Permettre à l'architecte et au décideur d'ouvrir un exercice depuis la page Budget : dans l'état vide (aucun exercice) et dans l'en-tête (un exercice de plus, par exemple 2028). Aujourd'hui la commande existe mais aucun écran ne l'appelle.

## 2. Couches touchées

| Couche | Fichier | Action |
| --- | --- | --- |
| application | `src/requetes/exercice.ts` | **modifié [S1 type, S4]** : `ListeExercices`, `peutCreer` |
| application | `tests/exercice.test.ts` (existant), `tests/extensions-aucune-trace.test.ts` | **modifiés [S4]** : sortie en objet ; l'entrée `listerExercices` de `ENTREES` reste valable |
| application | `tests/controle-acces.test.ts` | **modifié [S4]** si l'appel lit la sortie ; seuls appelants de `listerExercices` aujourd'hui : la route et les tests |
| api | `src/sorties-budget.ts` | **modifié [S5]** : `SortieExercices` |
| front | `utils/budget.ts` | **modifié [S6]** : `ListeExercicesApi`, `actionOuvrirExercice` |
| front | `pages/budget.vue`, `pages/arbitrage.vue` (F08) | **modifiés [S9]** : bouton, lecture de `.exercices` |
| front | `locales/fr/budget.json` | **modifié [S6]** : `budget.ouvrir_exercice.*` |

## 3. Types

```ts
// application/src/requetes/exercice.ts
export type ListeExercices = { readonly exercices: readonly ResumeExercice[]; readonly peutCreer: boolean }

// api/src/sorties-budget.ts
export const SortieExercices = z.strictObject({ exercices: z.array(ResumeExercice), peutCreer: z.boolean() }) satisfies z.ZodType<application.ListeExercices>
```

Entrée de la commande, inchangée : `z.strictObject({ annee: AnneeExercice, debutMois: DebutExercice.optional(), titre: Libelle })`.

## 4. Règles et use cases

| Règle | Contenu |
| --- | --- |
| RG-OUV-01 | `peutCreer` = le rôle de l'utilisateur figure dans `PERMISSIONS.creerExercice` (même calcul que `modifiable` de `lireExercice`). Vrai pour l'architecte et le décideur, faux pour le porteur et le lecteur. |
| RG-OUV-02 | Les contrôles restent ceux de `creerExercice` (F01) : rôle revérifié, année unique (`EXE-AAAA` déjà présent → le refus existant de `creerExercice`, inchangé), mois de début parmi 1, 4, 7, 10, titre obligatoire. Le snapshot officiel « ouverture de l'exercice » est pris par la commande (F04). |

| Use case | Changement | Rôles | Erreurs |
| --- | --- | --- | --- |
| `listerExercices` (requête) | sortie `ListeExercices` | `TOUS` | `extension_inactive` |
| `creerExercice` (commande) | aucun | `ARCHITECTE_DECIDEUR` | inchangées |

**Tests** : `listerExercices` rend `peutCreer: true` pour l'architecte et le décideur, `false` pour le porteur et le lecteur ; test de refus de `creerExercice` déjà présent (porteur, lecteur, non authentifié). Route : la sortie validée porte `peutCreer`.

API : routes inchangées (`GET /budget/exercices`, `POST /commandes/creerExercice`). Extension Budget inactive : `listerExercices` passe déjà par `exigerBudget` et figure dans le test de propriété ; `peutCreer` n'est pas une clé budget (aucune fuite, aucune entrée dans `HOMONYMES`).

## 5. Front

```ts
// utils/budget.ts
export const actionOuvrirExercice = (anneeParDefaut: number): ActionConfig => ({
  cle: 'ouvrir_exercice', commande: 'creerExercice', extension: 'budget',
  champs: [
    requis({ cle: 'annee', kind: 'nombre', defaut: anneeParDefaut }),
    requis({ cle: 'titre', kind: 'texte' }),
    { ...choix('debutMois', 'mois_debut_exercice', ['1', '4', '7', '10'], false), numerique: true },
  ],
})
```

- `anneeParDefaut` : l'année qui suit le dernier exercice de la liste, sinon l'année de l'horloge du navigateur + 1 (simple valeur proposée, le serveur valide). Si `ChampForm` n'a pas encore `defaut` ou `numerique`, les ajouter au type et à `FormulaireCommande` (ajout additif, testé dans le socle) ; ne pas convertir la valeur à la main dans la page.
- **État vide** (`etat === 'vide'`) : `EtatVide` garde son titre et son texte ; le bouton « Ouvrir un exercice » s'ajoute dans son slot d'action si `peutCreer`. Sinon le texte existant, complété de « Demandez à l'architecte ou au décideur d'ouvrir l'exercice ».
- **En-tête** : même bouton (variante discrète) à droite du sélecteur d'exercice si `peutCreer`.
- Au succès : recharger la liste, sélectionner l'exercice créé, ouvrir l'onglet Paramètres. Erreurs par `useEnvoi` et `MessageErreur` (le refus « exercice déjà ouvert pour cette année » est traduit).
- Aucun texte en dur ; libellés `budget.ouvrir_exercice.titre`, `.annee`, `.titre_exercice`, `.debut`, `.valider`, `.demander`, et `enum.mois_debut_exercice.*`.

**Tests front** (`tests/socle/budget.test.ts`) : bouton présent dans l'état vide et l'en-tête quand `peutCreer` ; absent sinon ; la soumission appelle `creerExercice` avec `{ annee: 2028, titre, debutMois: 1 }` ; le refus d'une année déjà ouverte est affiché.

## 6. Découpage

Dans les étapes du lot ([F05 § 11](UX-E04-F05.md)) : S1 (type), S4 (requête et appelants), S5 (sortie), S6 (types, action, libellés), **S9** (boutons et tests).

## À valider par le porteur (non bloquant)

| # | Point | Choix retenu |
| --- | --- | --- |
| AO-1 | Ouvrir l'exercice suivant par ce bouton crée un exercice vide ; la reprise des paramètres et du run est F10 | Les deux existent : ce bouton pour un exercice vierge ; « Passer à l'exercice suivant » (F10) pour reconduire |
| AO-2 | Le bouton reste actif en mode Lecture | Oui (VO-4) |
