# LLD courte — Outils manquants de l'assistant (lectures servies par le serveur)

**Base** : branche `claude/project-thread-libelles` (`4de3bfa7`, au-dessus de la branche API `claude/project-thread-h83zqy`) · **Branche** : `claude/project-thread-sn6aw0` · **Date** : 14 décembre 2026 · **Epic** : [UX-E33](../../backlog/ux/UX-E33-outils-manquants-assistant/EPIC.md)

Complète la [LLD catalogue d'API et de tools](catalogue-api-tools.md) § 3.4 (rechercher / chercher / lire). Données fictives seulement.

## Ce qui n'est pas vérifié

- Le banc des 50 questions n'est pas rejoué ici : la mesure de l'effet se fera sur le localhost du porteur.
- « Consommé » d'une initiative : Cadre ne suit pas de consommé réel par initiative (le relevé QuimeO n'est pas fait). La lecture le dit (`consomme: null`, `consommeSuivi: false`) au lieu d'inventer un chiffre.
- Le cas « base client / V360 → CRM » n'existe pas dans le jeu hôpital ; il est couvert par un test, pas par un rejeu.

## 1. Constat (banc du 14 décembre)

Les trous viennent d'outils manquants, pas de consignes :

| Question | Ce qui manque | Cause dans le code |
| --- | --- | --- |
| Q29 (INI-012 : 340 k€ au lieu de 361 k€) | Totaux calculés | La partie `budget` de `lire` appelle `/budget/initiatives/:id/amounts` **sans** exercice : refus 400, partie « indisponible ». Le modèle additionne lui-même les sous-enveloppes de la fiche et oublie l'accompagnement. |
| Q27, Q28, Q31 | Budget par portefeuille | Pas d'agrégat portefeuille ; un portefeuille ne se retrouve pas par son libellé (« Soins et médico-technique » = code `soins`). |
| Q53, cas CRM | Synonymes | `/search` ne cherche que le texte exact. |
| Q11 | « En retard » | Aucun signal serveur ; le modèle compare les dates. |
| Q52, Q14 | Adhérences | Pas de partie adhérences dans la grappe d'une initiative. |
| Q20, Q25 | Fin de support | `chercher` ne filtre pas sur la fin de support ; plafond d'appels atteint. |

## 2. Choix

Règle commune : **le serveur calcule, l'outil lit**. Aucun nouveau tool dans le menu du modèle : on enrichit `lire` et `chercher` (les mêmes pour l'assistant interne et pour les chats externes via le MCP, en lecture seule). Chaque nouvelle route est une `lecture()` du catalogue, avec son action de droits : une partie refusée sort `non_autorise`. Les réponses portent **libellés et noms** à côté des codes.

### 2.1 Totaux d'une initiative (F01, priorité 1)

- Nouvelle route `GET /budget/initiatives/:id/totals?exercice=` (exercice **facultatif** : par défaut l'exercice qui contient la date du jour, sinon le plus récent). Cas d'usage `lireTotauxInitiative` dans `application/src/requetes/budget-initiative.ts`, calculé par `montantsInitiative` (domaine), droit `lireMontantsInitiative`.
- Sortie : `unite: "EUR"`, `exercice { id, titre }`, `periode { debut, fin }` (trimestres effectifs), `demande { total, sousEnveloppes[{ libelle, nature, montant }], accompagnement }`, `accorde` (coût total alloué si l'initiative est arbitrée, `null` sinon : même règle que le dossier de porte, « déjà validé = accordé seulement »), `capex`, `opex` (sur le coût total), `run { annuel, debut }`, `exerciceCourant { build, run, total }`, `anneesPrecedentes`, `consomme: null`, `consommeSuivi: false`, `statutBudget { code, libelle }`.
- La grappe `lire` d'une initiative remplace la partie `budget` (toujours en échec) par `totaux` (par défaut).

### 2.2 Budget par portefeuille (F02, priorité 1)

- Nouvelles routes `GET /portfolios/summaries?exercice=` (tous les portefeuilles visibles) et `GET /portfolios/:code/summary?exercice=`. Cas d'usage `lireSynthesePortefeuilles` : lit `chiffresBudget` (domaine `budget-synthese.ts`, la synthèse unique), l'écart des équipes (`lireEcartEquipes`) et le compte d'initiatives par statut.
- Une ligne : `code`, `libelle`, `exercice`, `unite`, `enveloppe`, `arbitre`, `engage`, `projete`, `atterrissage`, `etat` (`dedans` / `depasse` / `sans_enveloppe`), `reste`, `depassement`, `equipes { nombre, coutAnnuel, ecart }`, `initiatives [{ statut, libelle, nombre }]`. Le budget exige le droit budget ; sans lui, la partie `budget` sort `non_autorise`.
- Agrégat `portefeuille` ajouté à `chercher` (le titre de la ligne est le libellé : « Soins et médico-technique » se retrouve par égalité sur `titre`) et à `lire` avec l'identifiant `PTF:<code>` (ex. `PTF:soins`).

### 2.3 Recherche par synonymes (F03)

- Section `## Synonymes` dans `parametrage/assistant.md`, une ligne par groupe : `- CRM : base client, V360, relation client`. Lue par l'adaptateur fichiers au démarrage (déjà en place pour le texte), analysée par une fonction pure du domaine.
- `/search` (cas d'usage `rechercher`) cherche le texte, puis chaque synonyme du groupe qui contient le texte (sans casse ni accents). Chaque résultat trouvé par synonyme porte `via: "V360 → CRM"`.

### 2.4 « En retard » (F04)

- Fonction du domaine `retardInitiative(initiative, lots, aujourdhui)` : en retard si l'échéance calculée (`finCalendrier`) est passée et le statut n'est pas final, ou si un lot non livré a sa fin passée. Rend `{ enRetard, motif, depuis }`.
- `chercher` accepte `criteres.signal: "en_retard"` sur l'agrégat initiative ; la ligne porte `signaux: ["en_retard"]` et le motif. Même signal dans `lire` (partie `fiche`, champ `signaux` ajouté par l'agrégat : appel de `GET /objects?type=initiative&signal=en_retard`).

### 2.5 Adhérences (F05)

- Partie `adherences` (par défaut) dans la grappe initiative : `GET /adherences?parmi=:id`, chaque paire avec l'autre initiative (id et titre) et la nature.

### 2.6 Fin de support (F06)

- `chercher` accepte, sur les agrégats application et technologie, `criteres.signal: "hors_support"` et `criteres.finSupportAvant: "AAAA-MM-JJ"`. Calcul par `finDeSupportApplication` (domaine, RG-TEC-07). La ligne porte `finSupport { le, atteinte, technologie }`.
- Côté route : `GET /objects?type=application&signal=hors_support` / `finSupportAvant=…` ; filtre fait dans `calculerListe`, la ligne gagne un champ `signaux` (le front l'ignore).

## 3. Sécurité

- Toutes les lectures passent par `inject()` avec l'identité de l'appelant ; aucun droit n'est décidé dans `agregats.ts`.
- Les synonymes ne changent que le texte cherché : les résultats restent filtrés par la visibilité de l'utilisateur.
- Le fichier client est une donnée : longueur bornée (16 Kio, existant), 200 groupes au plus, 20 termes par groupe, 80 caractères par terme.

## 4. Étapes

| Étape | Contenu | Tests ciblés |
| --- | --- | --- |
| O1 | F01 totaux (route, cas d'usage, partie `totaux`) | budget-initiative, agregats |
| O2 | F02 portefeuille (routes, agrégat `PTF:`) | portefeuilles, agregats, outils-catalogue |
| O3 | F03 synonymes | instructions-client, rechercher |
| O4 | F04 en retard, F06 fin de support (`signal` dans la liste) | lister, agregats |
| O5 | F05 adhérences dans la grappe | agregats |
| O6 | Description des tools `lire` et `chercher` mise à jour, OpenAPI regénéré | outils-catalogue, openapi |

Les fichiers de consignes (`conversation*.md`) ne sont pas touchés : seules les descriptions des tools changent.
