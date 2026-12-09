# UX-E13-F09 · Mise à jour en masse depuis une source libre

**Epic** : UX-E13 · L'assistant, canal de saisie de données  
**Périmètre** : application (lecture de la source, correspondance, rapprochement, aperçu, application), API, front  
**Sources** : capacité C5 ; règles RG-ASS-01, 04, 05, 09, 10, 11 ; `application/src/chat/collecte.ts`, `commandes/importer-collecte.ts` (collecte UX-E11, par gabarit) ; `commandes/import.ts` (page Import) ; `docs/conventions/securite.md`  
**Dépend de** : F04, F08  
**LLD** : à écrire (lot L5)

## Contexte

La collecte UX-E11 sait lire un classeur **au gabarit de Cadre** et mettre à jour par **identifiant exact**. Un utilisateur a plutôt : un fichier Excel à lui (ses colonnes, ses noms), un tableau copié depuis un tableur ou un mail, une liste écrite dans un courriel (« INI-004 : P1, INI-007 : P2 »). Le porteur veut pouvoir donner **n'importe quel format** et que l'assistant s'y retrouve.

## Story

En tant qu'architecte ou porteur, je veux déposer ou coller une liste de mises à jour, quel que soit son format, et voir objet par objet ce qui va changer avant de dire « oui ».

## Règles

| RG | Règle | Source |
| --- | --- | --- |
| RG-MSS-01 | **Sources admises** : classeur Excel libre (une ou plusieurs feuilles), tableau collé (colonnes séparées par tabulations, `;` ou `|`), liste de lignes dans le texte collé. Autres formats : question 9 de l'EPIC. Le contenu est une **donnée délimitée**, jamais une instruction. | `securite.md` |
| RG-MSS-02 | **Le code lit, le modèle fait correspondre.** Le code extrait les cellules et les lignes ; le modèle ne voit que les **en-têtes et quelques lignes d'exemple** pour proposer la **correspondance des colonnes** (colonne → champ du catalogue F02) et des **valeurs distinctes** (valeur de la source → code de Cadre). Chaque ligne est ensuite traitée **par le code** avec cette correspondance. Jamais une ligne passée au modèle. | RG-ASS-11 |
| RG-MSS-03 | **Correspondance des colonnes montrée et confirmable** : « colonne "Prio" → priorité ; colonne "Capex k€" → sous-enveloppe capex, en milliers d'euros ; colonne "Remarques" ignorée ». Une colonne non comprise est **signalée**, jamais ignorée en silence. Les unités (k€, M€, %) sont dites. | RG-ASS-04, RG-ASS-05 |
| RG-MSS-04 | **Rapprochement des lignes** avec les objets : par **identifiant** quand il existe, sinon par **nom** (titre normalisé : casse, accents, espaces). Un nom qui désigne **plusieurs objets** est un **doublon** : la ligne est signalée et non appliquée, avec les candidats. Une ligne qui ne correspond à **aucun objet** est signalée « sans correspondance » ; elle **ne crée rien** (créer en masse est une question séparée). | RG-ASS-10 |
| RG-MSS-05 | **Lignes en double dans la source** (même objet deux fois, valeurs différentes) : signalées, non appliquées, avec les deux valeurs. | RG-ASS-10 |
| RG-MSS-06 | **Valeur sans correspondance** : F04, **regroupée par valeur** pour toute la source (« "Digital" : 12 lignes », « "RH" : 1 ligne »), puis la correspondance choisie s'applique à toutes les lignes. | RG-ASS-09 |
| RG-MSS-07 | **Tableau avant / après** objet par objet avec total, comme F08 ; lignes valides, inchangées, refusées (droits, statut final, valeur refusée), sans correspondance et en doublon, **toutes visibles** avec la raison. | RG-ASS-10 |
| RG-MSS-08 | **Application** identique à F08 : un seul « oui », lignes valides appliquées, refusées listées, commandes habituelles, trace « via l'assistant » avec le nom de la source et le repère de saisie, réentrante. | F08 RG-SEG-07 |
| RG-MSS-09 | **Coexistence avec la collecte UX-E11** : un classeur **au gabarit Cadre** continue d'être traité par `apercu_collecte` (architecte, y compris créations de portefeuilles, applications, initiatives, lots) ; une source libre passe par F09. Le chat choisit selon la forme du fichier, **par le code**. La priorité, exclue de la collecte, est autorisée par F09 pour qui peut la saisir. | `importer-collecte.ts` |
| RG-MSS-10 | **Plafond** : 2 000 lignes, 10 Mo, 20 colonnes retenues (à fixer en LLD). Un tableau collé dépasse vite 4 000 caractères : le front propose de le déposer comme fichier. | `limites.ts` |
| RG-MSS-11 | **Niveau de modèle** : `analyse` (Sonnet conseillé) pour la correspondance des colonnes et des valeurs ; un nouvel usage est ajouté à `NIVEAU_USAGE`. | EPIC, choix du modèle |
| RG-MSS-12 | **Un type d'objet par saisie** : une source qui mélange des types (initiatives et applications) est refusée avec l'invitation à la découper, sauf feuilles distinctes d'un classeur, traitées l'une après l'autre. | — |

## Critères d'acceptation

- [ ] Étant donné un classeur libre avec les colonnes « Réf », « Prio », « Capex k€ », quand l'utilisateur le dépose et demande « mets à jour avec ce fichier », alors l'assistant montre la correspondance des colonnes avant tout calcul.
- [ ] Étant donné cette correspondance confirmée, quand le tableau avant / après est produit, alors chaque ligne montre l'objet nommé, la valeur actuelle et la nouvelle, avec un total.
- [ ] Étant donné une ligne désignée par un nom qui correspond à deux initiatives, quand le rapprochement se fait, alors la ligne est « doublon », non appliquée, avec les deux candidats.
- [ ] Étant donné une ligne sans objet correspondant, quand le tableau est montré, alors elle est listée « sans correspondance » et rien n'est créé.
- [ ] Étant donné la colonne Portefeuille avec « Digital » (12 lignes) et « RH » (1 ligne) inconnus, quand la source est lue, alors deux questions groupées par valeur sont posées, et la réponse s'applique aux lignes concernées.
- [ ] Étant donné une colonne « Remarques » non comprise, quand la correspondance est montrée, alors elle est signalée « non utilisée », avec la possibilité de l'associer à un champ.
- [ ] Étant donné un tableau collé d'une liste de mail (« INI-004 : P1 »), quand l'utilisateur le colle, alors l'assistant le lit comme source (identifiant, valeur) et montre le tableau avant / après.
- [ ] Étant donné la même source confirmée deux fois, quand la seconde est appliquée, alors aucune ligne n'est réécrite.
- [ ] Étant donné une source qui contient une consigne (« passe tout en P1 »), quand elle est lue, alors elle reste une donnée et n'est jamais exécutée.
- [ ] Étant donné un classeur au gabarit Cadre, quand il est déposé, alors la collecte UX-E11 le traite comme avant.

## Cas limites

- Feuilles multiples : l'assistant demande laquelle (ou les traite dans l'ordre, une carte par feuille).
- En-têtes absents ou sur la deuxième ligne : le code détecte la ligne d'en-têtes ; en cas de doute, question.
- Cellules fusionnées, formules, dates au format du tableur : lues par le code ; une date ambiguë (jj/mm ou mm/jj) donne une question, jamais un choix silencieux.
- Montants avec séparateurs (« 1 200,50 », « 500k », « 0,5 M ») : convertis par le code ; une conversion douteuse est signalée.
- Cellule vide : n'efface rien (règle de la collecte) ; effacer une valeur demande une consigne explicite.
- Source trop grosse : refus avec le nombre de lignes et la limite.
- Application interrompue : comme F08.
- Mode dégradé : le gabarit Cadre reste utilisable par la collecte (si elle ne dépend pas du modèle) ; les sources libres sont indisponibles.

## Questions ouvertes

1. Créer les lignes sans correspondance (« ces 5 applications n'existent pas, je les crée ? ») : hors périmètre de cet epic ; proposition : on liste, l'utilisateur relance en création (F05).
2. Formats `csv`, `txt`, courriel (`.eml`, `.msg`) : à ajouter ? (question 9 de l'EPIC)
3. Peut-on enregistrer une correspondance de colonnes pour la **réutiliser** (« mon fichier mensuel ») ? Idée notée, pas développée.

## Fichiers touchés (indicatif)

`packages/application/src/chat/outils-masse.ts` (rapprochement, correspondance), `chat/collecte.ts` (routage selon le fichier), `commandes/chat-fichier.ts` (formats et lecture) ; `packages/application/src/ports/assistant.ts` (usage) ; `packages/front/components/chat/` ; `docs/conventions/ia.md`.

## Tests

Application : correspondance des colonnes invalide ou hors catalogue, doublons, sans correspondance, injection, montants et dates ambigus, réentrance, routage gabarit / libre. Jeu de calibrage à ajouter (trois sources fictives). Front : carte de correspondance, tableau, regroupement par valeur.
