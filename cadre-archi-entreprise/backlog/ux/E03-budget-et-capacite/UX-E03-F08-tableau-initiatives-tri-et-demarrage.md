# UX-E03-F08 · Tableau des initiatives : chiffrer, prioriser, décider du démarrage

**Epic** : UX-E03 · Budget et capacité de la roadmap  
**Périmètre** : Cœur (domaine, application, API, front) ; extensions Budget et Capacité pour les colonnes de charge et de budget  
**Dépend de** : UX-E03-F02, UX-E03-F06, L4-E05 (priorisation)  
**Écran modifié** : la liste des initiatives (`pages/initiatives.vue`, configuration `LISTES.initiatives`)

## Story

En tant qu'architecte, je veux, dans la liste des initiatives, voir ce que chacune pèse, la prioriser et fixer son démarrage à six mois près, pour décider « par quoi on commence » avant d'ouvrir la roadmap.

## Le flux visé (porteur, 3 décembre 2026)

1. On liste les initiatives et on **chiffre toutes à grosse maille**.
2. On les revoit toutes pour **fixer une priorité**, sur plusieurs critères.
3. On décide **par quoi on commence et ce qu'on fait ensuite, à six mois près** : le démarrage.
4. **Seulement ensuite**, on passe à la roadmap.
5. **En parallèle**, chaque équipe affine ses initiatives et lots et travaille les adhérences ; on revient à la roadmap pour voir ce que donne l'étude détaillée.

## Décisions de cadrage

| Sujet | Décision |
| --- | --- |
| Démarrage | Champ **distinct** de la date souhaitée : le démarrage est **décidé** (priorités, capacité), pas demandé |
| Valeurs du démarrage | **T1, T2, T3, T4 de l'année en cours, ou « année suivante »** : grosse maille, six mois près. La roadmap reste affichée sur deux ans à partir de l'année en cours (T1 de l'année en cours au dernier trimestre de l'année suivante) |
| Date souhaitée | Gardée **pour mémoire** : c'est la date d'arrivée voulue par le demandeur, « tout le monde veut tout tout de suite » ; elle n'est pas le démarrage et ne le pilote pas |
| Écriture | Le démarrage s'écrit **sur l'initiative**, jamais dans une composition ni un scénario ; le brouillon de roadmap reste réservé à l'affinage |
| Priorité | Liste déroulante P1, P2, P3 **dans le tableau** ; les droits seront précisés plus tard (architecte ou porteur aujourd'hui, comme `definirPriorite`) |
| Rang des P1 | Inchangé (RG-PRI-01) : passer en P1 donne une « P1 non classée » ; le classement reste dans la page Priorisation ; une P1 classée ne change de priorité que par décision |

## Colonnes du tableau

Existantes conservées : portefeuille, origine, sponsor, catégorie, complétude, classement.

Ajoutées ou renommées, avec **tri sur chacune** :

| Colonne | Contenu | Éditable |
| --- | --- | --- |
| Priorité | P1, P2, P3 (pastille + liste) | oui, sur place |
| Charge (j·h) | issue des lots ou du chiffrage en développeurs (F06) ; extension Capacité | non dans le tableau : **se retouche dans la fiche de l'initiative** |
| Budget | build et run (F02), en k€ ou M€ ; extension Budget | non dans le tableau : **se retouche dans la fiche de l'initiative** |
| Démarrage | T1 à T4 de l'année en cours, année suivante, ou vide | oui, sur place et en masse |
| Date souhaitée | trimestre demandé, pour mémoire | non |
| Échéance souhaitée | fin voulue par le demandeur (aujourd'hui `dateSouhaitee` affichée comme échéance : renommage et séparation claire) | selon l'existant |
| Échéance | échéance de classement (transitoire) | selon l'existant |
| Statut | statut de l'initiative | selon l'existant |

## Critères d'acceptation

- [ ] Charge et budget sont **affichés** dans le tableau, **modifiés dans la fiche de l'initiative** (décision du porteur) : un lien mène de la cellule à l'onglet concerné de la fiche

- [ ] Champ facultatif `demarrage` sur l'initiative (`T1`, `T2`, `T3`, `T4` de l'année en cours, `annee_suivante`, ou nul), **omis du fichier tant qu'il est vide**, sans migration ; schéma zod unique dans le domaine ; la valeur `T1` à `T4` s'interprète par rapport à l'année en cours à la lecture
- [ ] Commande `definirDemarrage` (une ou plusieurs initiatives, un trimestre), même permission que `definirPriorite` ; refus pour une initiative en cours ou livrée ; journalisée, avec test de refus dans `controle-acces.test.ts`
- [ ] Le tableau des initiatives propose les colonnes ci-dessus, **triables**, dans la configuration `LISTES.initiatives` (aucun texte en dur)
- [ ] **Priorité modifiable sur place** par une liste déroulante (`PastilleEditable`), via `definirPriorite` ; le serveur annonce ce qui est modifiable ; une P1 classée reste protégée (message dit, pas de refus muet)
- [ ] **Sélection multiple** : cases à cocher et barre d'action « Démarrer à T1, T2, T3, T4 ou année suivante » qui applique `definirDemarrage` aux initiatives cochées ; compte rendu « 5 initiatives démarrent en T2 » et annulation possible
- [ ] La roadmap affiche le **démarrage décidé** en trait plein et, à défaut, la date souhaitée en pointillé comme aujourd'hui ; un démarrage « année suivante » place l'initiative au premier trimestre de l'année suivante
- [ ] Colonnes de charge et de budget **absentes** si les extensions Capacité et Budget sont inactives (aucune trace)
- [ ] Une initiative non chiffrée affiche « non chiffré », pas 0
- [ ] Rien ne bloque : un démarrage incompatible avec la capacité ou une dépendance lève une alerte (déjà calculée ailleurs), jamais un refus

## Critères Étant donné / Quand / Alors

- Étant donné 5 initiatives cochées, quand je choisis « Démarrer à T2 », alors leur démarrage vaut T2 de l'année en cours et la roadmap les place en T2.
- Étant donné une initiative P3, quand je la passe en P1 dans le tableau, alors elle devient « P1 non classée », sans rang.
- Étant donné une P1 classée, quand je tente de la passer en P2 depuis le tableau, alors le message « déclassement par décision » s'affiche et rien n'est écrit.
- Étant donné l'extension Budget inactive, alors la colonne Budget n'apparaît pas.

## Questions ouvertes

- **Initiative multi-portefeuille ou à lots** : le démarrage est porté par l'initiative ; un lot déjà placé garde son placement. À confirmer.
- **« Année suivante »** : placée au premier trimestre de l'année suivante, en pointillé « à affiner ». Hypothèse à confirmer.
- **Changement d'année** : un démarrage « T2 » saisi en 2026 reste-t-il en T2 2026 une fois 2027 commencé (valeurs absolues figées à la saisie, ex. `2026-T2`) ? Hypothèse retenue : on stocke le trimestre absolu, l'interface propose T1 à T4 de l'année en cours et l'année suivante.
