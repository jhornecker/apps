# UX-E13-F04 · Valeurs sans correspondance

**Epic** : UX-E13 · L'assistant, canal de saisie de données  
**Périmètre** : application (correspondance, outil de question groupée), front (carte de choix)  
**Sources** : règle RG-ASS-09 ; `docs/spec.md` (Paramétrage : portefeuilles et origines) ; `packages/application/src/commandes/creer-portefeuille.ts` ; `domaine/src/id.ts` et schémas d'énumérations  
**Dépend de** : F02  
**LLD** : à écrire (avec F05, lot L2)

## Contexte

Une consigne ou une source peut contenir une valeur que Cadre ne connaît pas : un portefeuille « Digital » absent du paramétrage, une criticité « très haute » qui n'existe pas. Aujourd'hui `poser_question` pose une question libre, et l'import de collecte marque la ligne en erreur. Il n'y a pas de règle commune. Le porteur veut que la valeur ne soit **ni devinée ni ignorée**.

## Story

En tant qu'utilisateur, quand l'assistant rencontre une valeur qu'il ne connaît pas, je veux qu'il me demande quoi en faire (la créer, ou choisir une valeur existante), et qu'il applique mon choix à toutes les lignes concernées.

## Règles

| RG | Règle | Source |
| --- | --- | --- |
| RG-COR-01 | Deux familles de listes. **Paramétrable** : portefeuilles, origines (`parametrage/portefeuilles.yaml`), et ce que le catalogue F02 déclare comme tel. **Fixe du modèle** : statuts, criticité, nature, gravité, catégories, niveaux, priorités (énumérations zod du domaine). Le catalogue de F02 dit pour chaque champ à quelle famille il appartient. | RG-ASS-09 |
| RG-COR-02 | **Liste paramétrable** : l'assistant propose deux choix, **« Créer la valeur "{libellé}" »** et **« Choisir une valeur existante »** (liste cliquable). Créer = appeler la commande existante (`creerPortefeuille`, architecte) après le « oui » de la reformulation ; si l'utilisateur n'a pas le droit de créer, seul le choix d'une valeur existante est proposé, avec la raison. | RG-ASS-09, RG-ASS-01 |
| RG-COR-03 | **Liste fixe** : l'assistant propose la **valeur la plus proche** (calculée par le code : synonymes du catalogue, distance d'écriture) et demande « C'est bien {valeur} ? » avec les autres valeurs en choix. Il ne crée jamais une valeur d'une liste fixe. | RG-ASS-09 |
| RG-COR-04 | La proposition de valeur « la plus proche » est **faite par le code**, pas par le modèle ; le modèle ne fait que présenter. Aucune valeur n'est retenue sans le choix de l'utilisateur. | RG-ASS-11 |
| RG-COR-05 | **Création d'une valeur paramétrée** : le libellé saisi devient le libellé, le code est un identifiant neutre (`snake_case`) proposé par le code, unique, jamais réutilisé ; propriétaire, instance et plafond restent vides (à compléter dans Paramétrage). La reformulation le dit (« Je crée le portefeuille *Digital*, puis je rattache INI-001. »). | `creer-portefeuille.ts` |
| RG-COR-06 | **En masse** : les questions sont **regroupées par valeur** (« "Digital" : 12 lignes », « "RH" : 1 ligne »). Une seule réponse par valeur, appliquée à toutes les lignes. Le tableau avant / après montre la correspondance retenue. | RG-ASS-09, RG-ASS-10 |
| RG-COR-07 | Une valeur écrite différemment (casse, accents, espaces, pluriel) d'une valeur existante n'est pas « inconnue » : le code la **rapproche sans question** et le tableau le montre. | RG-ASS-04 |
| RG-COR-08 | Une valeur refusée par l'utilisateur (« ni l'un ni l'autre ») laisse la ligne **non modifiée**, listée parmi les refusées (RG-ASS-10). Rien n'est écrit pour elle. | RG-ASS-10 |

## Critères d'acceptation

- [ ] Étant donné une source avec le portefeuille « Digital » inconnu sur 12 lignes, quand l'assistant la lit, alors il pose **une** question (« "Digital" : 12 lignes ») avec « Créer » et « Choisir une valeur existante ».
- [ ] Étant donné la réponse « Créer », quand l'utilisateur dit « oui » à la reformulation, alors le portefeuille est créé (architecte), et les 12 lignes y sont rattachées.
- [ ] Étant donné la réponse « Choisir » puis « Socle technique », quand l'utilisateur confirme, alors les 12 lignes reçoivent ce portefeuille et le tableau avant / après le montre.
- [ ] Étant donné un porteur qui demande une valeur de portefeuille inconnue, quand l'assistant propose les choix, alors « Créer » n'est pas proposé et la raison est dite.
- [ ] Étant donné la criticité « très haute » (liste fixe), quand l'assistant ne la trouve pas, alors il propose la plus proche (`haute`) et demande ; il ne l'applique pas seul.
- [ ] Étant donné « finance » écrit « Finance » ou « finances », quand l'assistant lit la valeur, alors il la rapproche de `finance` sans poser de question.
- [ ] Étant donné « RH » sur 1 ligne et un refus de l'utilisateur, quand la masse est appliquée, alors cette ligne est listée parmi les refusées avec le motif.

## Cas limites

- Deux valeurs inconnues proches l'une de l'autre (« Digital », « Digitale ») : questions séparées ; le code signale qu'elles se ressemblent.
- Valeur vide : ce n'est pas une valeur inconnue ; selon le champ, elle efface ou ne change rien (règle de F02 ; « une cellule vide n'efface rien » en masse, comme dans la collecte).
- Liste paramétrable sans commande de création (origines aujourd'hui, question 6 de l'EPIC) : seul le choix d'une valeur existante est offert.
- Code de portefeuille déjà pris : refus `code_en_double`, nouveau code proposé.
- Plus de 8 choix existants : la liste est filtrable ; `poser_question` n'en porte que 8 aujourd'hui, donc un nouveau composant de choix est nécessaire.

## Questions ouvertes

1. Origines : créer une commande, ou ne proposer que le choix d'une valeur existante (question 6 de l'EPIC).
2. Le code proposé pour une valeur créée : dérivé du libellé (« Dépôts » donne `depots`) ; à confirmer.

## Fichiers touchés (indicatif)

`packages/application/src/chat/` (correspondance, outil de choix groupé), `commandes/creer-portefeuille.ts` (appelée) ; `packages/front/components/chat/` (carte de choix, à côté de `CarteQuestion.vue`) ; `docs/conventions/ia.md`.

## Tests

Application : rapprochement sans question, valeur la plus proche, regroupement par valeur, droits de création, refus. Front : carte de choix, filtre, clavier.
