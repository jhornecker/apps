# ADR projet · Le lien `modifie` porte la valeur fixée

**Statut** : accepté (demande de l'architecte, retour d'usage sur la fiche ADR)  
**Contexte** : la spec (`Types de liens`) décrit `adr modifie application` avec « champ modifié (classement TIME, état) ». La fiche n'affichait que le nom du champ (« Classement TIME »), sans dire à quelle valeur l'ADR le fixe : l'information ne servait à rien.

**Décision** : le lien porte un second attribut, `valeur`, la valeur fixée pour ce champ : un classement TIME (`tolerate`, `invest`, `migrate`, `eliminate`) quand `champ = time`, un statut d'application (`actuelle`, `cible`, `a_decommissionner`, `decommissionnee`) quand `champ = statut`.

- Schéma : `valeur` est nullable (défaut `null`) pour que les fichiers existants restent lisibles ; une valeur non nulle doit appartenir au champ (`erreursLiens`, `validation / valeur_invalide`).
- Écriture : `GererLien` exige une valeur pour ajouter ou mettre à jour un lien `modifie`.
- Affichage : colonnes « Champ » et « Valeur » (libellés traduits), côté ADR et côté application.
- **Hors périmètre** : l'acceptation de l'ADR n'applique pas la valeur à l'application ; le lien documente la décision.

**Conséquences** : spec et `typage.md` mis à jour ; seeds renseignés ; les liens sans valeur affichent une cellule vide jusqu'à correction.
