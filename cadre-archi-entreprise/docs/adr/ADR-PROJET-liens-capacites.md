# ADR projet · Liens des capacités : attributs facultatifs sur `vise` et `sert`

**Statut** : proposé (pris en autonomie pendant l'epic L2-E01, hypothèse la plus prudente ; à valider par l'architecte)  
**Contexte** : la spec (`Types de liens`) ajoute `enjeu vise capacite`, `gap porte_sur capacite` et `application sert capacite` (attribut `couverture` : totale ou partielle). Les noms `vise` et `sert` existent déjà : `initiative vise gap` porte un `niveau` obligatoire, `gap sert enjeu` n'a aucun attribut. L'union discriminée des liens (`Lien`) n'admet qu'un schéma par nom de lien.

**Décision** : on ne crée pas de nouveau nom de lien ; les attributs deviennent facultatifs dans le schéma, et obligatoires ou interdits **par couple**, dans le domaine (`erreursLiens`).

- `vise.niveau` : `reduit` ou `contribue` ou `null` (défaut `null`). Obligatoire pour `initiative vise gap`, interdit (nul) pour `enjeu vise capacite`.
- `sert.couverture` : `totale` ou `partielle` ou `null` (défaut `null`). Obligatoire pour `application sert capacite`, interdit (nul) pour `gap sert enjeu`.
- Les fichiers existants se relisent sans changement (valeurs par défaut) ; aucun fichier n'est migré.
- Écriture : `GererLien` exige la couverture pour `application sert capacite`.

**Alternatives écartées** : nouveaux noms de liens (`vise_capacite`, `sert_capacite`) : s'écartent de la spec, qui nomme `vise` et `sert`.

**Conséquences** : `docs/spec.md` inchangée ; `typage.md` mis à jour (COUPLES) ; les lecteurs de `vise.niveau` (matrice, Flash) ignorent les liens sans niveau.
