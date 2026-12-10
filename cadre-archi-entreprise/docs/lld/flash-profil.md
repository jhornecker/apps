# LLD — Flash par profil : parties serveur encore simulées

Maquette « Flash par profil » validée par le porteur le 10 décembre 2026 (PR 26, PNG figés : `flash/flash-architecte.png`, `flash-gouvernance-dsi.png`,
`flash-manager-portfolio.png`, `flash-directeur-hors-dsi.png`, `flash-lecteur-transverse.png`). La maquette compose la réponse de `GET /flash-profil` dans
`packages/maquette/src/simulation-flash-profil.ts` à partir des vraies lectures du serveur. Ce document la rend réelle : **le serveur compose le Flash, applique
le profil, le périmètre et les droits ; le front affiche tel quel** (aucun total, droit ni périmètre calculé dans le front).

## 1. Inventaire

| Sujet | Aujourd'hui | Où |
|---|---|---|
| Route `GET /flash-profil` | Simulée par la maquette (surcharge de route) ; le vrai serveur ne sert que l'ancien `GET /flash` | `maquette/src/serveur.ts`, `maquette/src/simulation-flash-profil.ts` |
| Forme de la réponse | Type TS dupliqué dans la simulation et dans le front | `simulation-flash-profil.ts`, `front/utils/flash-profil.ts` |
| Profil | Déduit du **premier** rôle reconnu (`architecte` → architecte, `decideur` → gouvernance DSI, `porteur` → manager portfolio, `lecteur` → lecteur transverse) ; « directeur hors DSI » obtenu par `?profil=` réservé à une session qui n'a que le rôle lecteur | `simulation-flash-profil.ts` |
| Rôles | Quatre rôles issus des groupes de l'IdP (`architecte`, `decideur`, `porteur`, `lecteur`) | `domaine/role.ts`, `api/configuration.ts` |
| Périmètre du manager portfolio | Fixe : portefeuille `digital` | `PORTEFEUILLE_MANAGER` |
| Périmètre du directeur hors DSI | Fixe : initiatives dont le sponsor commence par « Direction commerciale » | `DIRECTION` |
| Lien personne → portefeuille | N'existe pas. `Portefeuille.proprietaire` est un libellé libre (« Directrice du digital »), pas un identifiant | `domaine/portefeuilles.ts` |
| Direction d'une initiative | N'existe pas comme champ ; `Initiative.sponsor` est un texte libre qui porte en pratique la direction (« Direction financière », « DSI »…) | `domaine/objets/initiative.ts` |
| Dernière visite | Date fixe `2026-11-24` | `DERNIERE_VISITE` |
| OKR en retard | Règle simulée : progression < 50 % (rouge sous 30 %) | bloc `okr_en_retard` |
| Qualification des initiatives | Simulée : « à qualifier » = `brouillon`, « en cours » = `en_qualification` | `iniAQualifier`, `iniEnCours` |
| Qualification des applications | Simulée : « à qualifier » = aucun des 5 critères saisis, « en cours » = critères partiels (`CRITERES_SAISIS`) | `criteresRenseignes` |
| Applications du portefeuille | Simulées : applications touchées (`touche`) par les initiatives du périmètre, lues fiche par fiche | `appsPerimetre` |
| Lecture seule | `lecteur_transverse` et `directeur_hors_dsi` : tous les liens deviennent « consulter » | `lectureSeule`, `action()` |

Déjà réel et réutilisé tel quel : agenda des instances, synthèses de campagnes et engagé, écart des équipes, arbre des enjeux et progression des résultats clés
(RG-ENJ-07), décisions à arbitrer et dette (`flash`), enjeux servis par une initiative (`enjeuxServisPar`), montants de l'exercice.

## 2. Modèle cible

### 2.1 Une requête, une fonction pure

- **Domaine** `domaine/src/flash-profil.ts` : schémas zod de la sortie (`FlashProfil`, `Tuile`, `Bloc`…, repris de la simulation sans changement de forme),
  règles pures (`profilsPossibles`, `okrEnRetard`, `etatQualificationInitiative`, `etatQualificationApplication`) et `composerFlashProfil(lectures, profil, perimetre)`
  qui porte la composition aujourd'hui écrite dans la simulation (tuiles et blocs par profil).
- **Application** `application/src/requetes/flash-profil.ts` : `lireFlashProfil(deps)(demande)` autorise (`flashProfil`), choisit le profil, résout le
  périmètre, lit **l'index une seule fois par type** (plus de lecture fiche par fiche) et appelle les requêtes existantes (`flash`, agenda, synthèses,
  écart, arbre) avec le même utilisateur : chaque lecture garde ses propres droits.
- **API** : `GET /flash-profil?profil=<code>` (paramètre facultatif), sortie zod `SortieFlashProfil` dans `sorties.ts` ; `POST /flash-profil/visite` (2.5).
- La maquette perd sa surcharge : elle appelle la vraie route. Le champ `simule` reste dans la sortie et se vide lot après lot ; le front le montre déjà.

### 2.2 Profil (RG-FLP-01)

Le profil n'est **pas un rôle** : il est déduit des rôles de la session (IdP) et du périmètre déclaré dans Cadre (2.3). Aucun rôle n'est ajouté, la matrice
`PERMISSIONS` ne change pas (seule l'entrée `flashProfil: TOUS` s'ajoute, en fin de bloc).

| Profil | Condition | Lecture seule |
|---|---|---|
| `architecte` | rôle `architecte` | non |
| `gouvernance_dsi` | rôle `decideur` | non |
| `manager_portfolio` | rôle `porteur` | non |
| `directeur_hors_dsi` | rôle `lecteur` **et** au moins une direction déclarée dans son périmètre | oui |
| `lecteur_transverse` | rôle `lecteur` sans direction | oui |

Sans rôle reconnu : refus 403, comme toute lecture.

`profilsPossibles(roles, perimetre)` rend la liste ordonnée ci-dessus. **Plusieurs rôles** (question Q1) : proposition, le profil par défaut est le premier de
la liste ; `?profil=` permet de basculer vers un autre profil **de cette liste seulement** (sinon 403 `profil_non_autorise`, journalisé comme un refus).
La sortie ajoute `profilsPossibles` pour que le front propose la bascule (le sélecteur de la maquette devient ce choix réel).

`lectureSeule` est calculé par le serveur : vrai si la session n'a aucun rôle d'écriture (`architecte`, `decideur`, `porteur`). Il ne fait que changer les
libellés des liens ; les droits restent appliqués par chaque route.

### 2.3 Périmètre (RG-FLP-02)

Nouveau fichier de paramétrage `parametrage/perimetres.yaml`, écrit seulement par le code (port `ParametragePerimetres`, adaptateurs fichiers et mémoire,
écriture atomique comme les préférences de notifications) :

```yaml
utilisateurs:
  - id: m.martin          # identifiant de l'IdP
    portefeuilles: [digital]
  - id: c.bernard
    directions: [Direction commerciale]
```

- **Manager portfolio** : périmètre = initiatives des portefeuilles déclarés. Sans portefeuille déclaré : initiatives dont il est `porteur` ou `creePar`
  (même règle que `proprietaireResteAFaire`). Applications du périmètre = applications liées par `touche` à ces initiatives, lues depuis l'index.
- **Directeur hors DSI** : périmètre = initiatives dont le **sponsor** correspond à une de ses directions (comparaison `cleTag` : sans casse ni accents,
  égalité exacte, plus de « commence par »). Proposition Q3 : le sponsor fait office de direction, pas de nouveau champ.
- **Architecte, gouvernance, lecteur transverse** : tout le SI (`{ type: 'si' }`).
- Échéances, budget, décisions et signal des équipes sont filtrés sur les portefeuilles (manager) ou les initiatives (directeur) du périmètre, comme dans la
  simulation.
- Lecture du fichier : `lirePerimetres` réservé à l'architecte ; écriture `definirPerimetre` réservée à l'architecte. **V1 sans écran** : le fichier est
  rempli par l'architecte (seed, import). L'écran viendra par une maquette dans Paramétrage, validée d'abord.
- **Le périmètre filtre le Flash, il ne restreint pas les autres écrans** (question Q2) : un directeur garde les droits de lecture du rôle lecteur.

### 2.4 Règles calculées

- **RG-FLP-03 OKR en retard** (question Q4). Proposition : un résultat clé est en retard quand sa progression (RG-ENJ-07) est inférieure de plus de
  10 points à la **progression attendue à date**, interpolée linéairement de 0 % au 1er janvier de l'année de création de l'enjeu à 100 % à l'échéance
  (échéance du résultat clé, sinon 31 décembre de l'`horizon` de l'enjeu). Sans échéance ni horizon : règle de repli « progression < 50 % ». Rouge si l'écart
  dépasse 25 points. Progression nulle (« à mesurer ») : jamais en retard. Les trois plus en retard sont montrés.
- **RG-FLP-04 Qualification d'une initiative** : `brouillon` → à qualifier ; `en_qualification` → en cours ; autre statut actif → qualifiée ; `cloturee` et
  `abandonnee` hors compte. C'est le cycle de vie existant, rien de simulé : la règle de la maquette est gardée.
- **RG-FLP-05 Qualification d'une application** : à qualifier = aucun des cinq critères saisis (`CRITERES_SAISIS`) ; en cours = de 1 à 4 ; qualifiée = les
  cinq. Règle de la maquette gardée, calculée depuis l'index (les critères y sont déjà).
- Constantes (horizon des échéances 7 jours, seuil de 30 jours des décisions) : dans le domaine, nommées, pas de paramétrage en V1.

### 2.5 Dernière visite (RG-FLP-06)

Nouveau port `JournalVisites` (`lire(utilisateur)`, `noter(utilisateur, jour)`), fichier `parametrage/visites.json` : `{ "<id>": { "precedente": "AAAA-MM-JJ",
"courante": "AAAA-MM-JJ" } }`. `noter` au jour J : si `courante < J`, alors `precedente ← courante` et `courante ← J` ; sinon rien (plusieurs visites le même
jour ne vident pas « depuis votre dernière visite »).

- `GET /flash-profil` **n'écrit rien** : il rend `derniereVisite = precedente`, ou J − 7 jours si l'utilisateur n'a jamais été noté.
- Le front appelle `POST /flash-profil/visite` une fois le Flash affiché (tout rôle reconnu, `noterVisite: TOUS`). C'est le code qui écrit, jamais le modèle.
- Donnée personnelle minimale : identifiant de l'IdP et deux dates, rien d'autre. Non exportée par l'export du référentiel, non lue par l'assistant.

## 3. Droits et sécurité

- `flashProfil: TOUS`, `noterVisite: TOUS`, `lirePerimetres: ARCHITECTE`, `definirPerimetre: ARCHITECTE` (ajouts en fin de bloc de `permissions.ts`).
- Le profil ne donne aucun droit : chaque lecture interne passe par `autoriser` avec les rôles de la session ; un profil demandé hors `profilsPossibles` est
  refusé (403) et journalisé.
- La réponse ne contient que des identifiants, titres, montants agrégés et codes ; pas de corps de fiche. Les liens sont des chemins internes.
- L'assistant (port `Assistant`) n'intervient pas : le Flash est entièrement calculé par le code.

## 4. Conversion des données

Aucune migration d'objet. `perimetres.yaml` et `visites.json` absents = défauts (aucun périmètre déclaré, aucune visite). Le seed fictif reçoit un
`perimetres.yaml` (un manager du portefeuille Digital, un directeur « Direction commerciale ») et le jeu de la maquette le même contenu, pour garder les
captures validées. `GET /flash` reste servi (chat, front de repli) ; le composant `FlashClassique.vue` est retiré au dernier lot.

## 5. Découpage

Chaque lot : une PR vers `epic/UX-E05-refonte-adherences`, tests ciblés (Vitest depuis `cadre-archi-entreprise/`), rebase avant PR, ajouts en fin de bloc dans
`permissions.ts`, `routes.ts`, `sorties.ts`. Hors `services/rendu-python`.

| Lot | Contenu | `simule` restant |
|---|---|---|
| F1 | Domaine `flash-profil.ts` (schémas, composition, RG-FLP-01/03/04/05), requête, route `GET /flash-profil`, sortie zod, profil par défaut + `?profil=` contrôlé, périmètre SI pour tous ; maquette branchée sur la vraie route (simulation supprimée), test de concordance maquette / vrai serveur | `perimetre`, `derniere_visite` |
| F2 | Port, adaptateurs et seed de `perimetres.yaml` ; manager portfolio et directeur hors DSI réels ; applications du périmètre depuis l'index | `derniere_visite` |
| F3 | `JournalVisites`, `POST /flash-profil/visite`, appel du front | aucun |
| F4 | Front : bascule de profil depuis `profilsPossibles` (remplace le sélecteur maquette), retrait de `FlashClassique.vue` et du repli ; captures des 5 profils | aucun |

Relecture Opus à la fin (droits, refus journalisés, filtres de périmètre, accessibilité de la bascule).

## 6. Questions au porteur (une à la fois)

- **Q1 — Plusieurs rôles** : quand une session a plusieurs rôles, lequel donne le profil ? Proposition : le plus élevé (architecte > gouvernance > manager >
  directeur > lecteur) par défaut, avec une bascule vers les autres profils auxquels la personne a droit.
- **Q2 — Périmètre du directeur hors DSI** : le périmètre filtre seulement le Flash ; sur les autres écrans, le directeur lit tout le SI comme un lecteur.
  Proposition : oui en V1 (cloisonner toutes les lectures est un chantier à part).
- **Q3 — Direction d'une initiative** : le sponsor fait office de direction (égalité sans casse ni accents). Proposition : oui, pas de nouveau champ.
- **Q4 — OKR en retard** : trajectoire linéaire jusqu'à l'échéance (proposition 2.4) ou seuil simple « progression < 50 % » de la maquette ?

Réponses : à reporter ici.
