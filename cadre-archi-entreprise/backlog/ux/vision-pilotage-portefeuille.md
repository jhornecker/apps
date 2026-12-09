# Vision : pilotage par portefeuille (cadrage du 6 décembre 2026)

> **Statut au 6 décembre 2026 : en pause.** L'idée est bonne et nécessaire, mais elle a grossi trop vite (§7). Rien ne se développe ni ne se maquette de plus tant que le porteur n'a pas validé la campagne budgétaire (UX-E04). À la reprise, on commence par le découpage noyau / options du §7.

**Statut** : cadrage issu d'une discussion avec le porteur, **aucun développement lancé**. Chaque epic ci-dessous sera instruit (spec, maquette HTML validée par le porteur, LLD) avant tout lot.
**Point de départ** : la campagne budgétaire UX-E04 (exercice annuel, enveloppes, grille d'arbitrage, ligne de flottaison, réserve, vues capacitaire et budget, passage d'exercice) est livrée.

## 1. Constat

Le meilleur niveau actuel (Lean Portfolio Management, Beyond Budgeting, Flow Framework, TBM / FinOps) converge sur quelques principes :

- séparer le run (piloté par l'efficience : TCO, FinOps) du build (piloté par la valeur) ;
- financer de la **capacité** par portefeuille, puis prioriser le contenu dans cette capacité ;
- une liste classée avec une ligne de coupe (déjà dans Cadre : la ligne de flottaison) et une réserve explicite (déjà : réserve non affectée) ;
- un horizon glissant revu chaque trimestre, l'exercice annuel ne servant plus qu'au cadre et à la consolidation ;
- des garde-fous en proportion (métier / dette / obligatoire / exploration) plutôt que la validation ligne à ligne ;
- **mesurer ensemble coût et valeur**, et expliquer tout écart de coût par une cause.

## 2. Modèle cible à trois niveaux

| Niveau | Décision | Fréquence |
|---|---|---|
| **Capacité par portefeuille** | combien investir : équipes (stables si possible) + part variable (externe, licences, hébergement), en € et en ETP ; enveloppe par portefeuille ou unique (paramètre de l'exercice) | annuelle (exercice de projection, grosse maille), révisable à chaque trimestre |
| **Contenu** | quoi faire : classement des initiatives dans la capacité | trimestrielle : on affine 1 à 2 trimestres à l'avance, ils sont figés (engagés), le reste de la roadmap est reprojeté |
| **Résultats** | est-ce que ça marche : coût et valeur lus ensemble, santé du SI | trimestrielle |

### 2.1 Exercice annuel de projection

C'est la campagne actuelle : enveloppes, réserve, ventilation à grosse maille des initiatives en course. Il fixe la capacité de chaque portefeuille (ventilée par trimestre, uniforme ou selon un profil) et produit un snapshot « budget voté », référence de l'année.

### 2.2 Revue trimestrielle de réajustement

À chaque fin de trimestre, un arbitrage léger sur le même écran :

- réalisé du trimestre écoulé face au prévu et à la capacité du portefeuille ;
- reste à faire réestimé des initiatives en cours ;
- prise en compte des retards et des nouvelles priorités : décaler, ajuster (à la hausse comme à la baisse, déjà possible : retour R3 d'UX-E04), arrêter, faire entrer un « à placer » ;
- les 1 à 2 trimestres suivants sont figés (engagés) ; le reste est reprojeté ; l'horizon glisse d'un trimestre ;
- un snapshot par revue (historique des décisions).

### 2.3 Deux tableaux de bord, lus ensemble (souplesse sans dérive)

Une équipe peut avoir grossi et surconsommer : on mesure **les deux**.

**Coût** : prévu, engagé, réalisé par portefeuille et par trimestre ; **écart décomposé par cause** :
- *capacité* (l'équipe a grossi : décision tracée ou dérive ?),
- *périmètre* (l'initiative a grossi : rechiffrage, ajustement),
- *délai* (le même périmètre a pris plus longtemps),
- *taux* (TJ, mix interne / externe).

**Valeur** : prévisibilité (livré ÷ engagé), débit (livraisons par trimestre, métier vs technique), délai de livraison, bénéfices tenus.

| Coût | Valeur | Lecture |
|---|---|---|
| ↑ | ↑ | la croissance paie, à confirmer |
| ↑ | → / ↓ | surconsommation sans effet, à examiner en priorité |
| → | ↓ | perte d'efficience (dette, qualité, organisation) |
| ↓ | → / ↑ | gain d'efficience à capitaliser |

**Règle de gouvernance** : grossir une équipe reste possible à tout moment, mais c'est un événement tracé (registre des décisions L4-E07, nouveau type « changement de capacité », avec son effet sur la capacité du portefeuille). En revue, tout écart de coût sans décision tracée ressort automatiquement.

## 3. Qualification de l'application (santé du SI)

Enrichir les critères de l'application, dans le sens de l'automatisation des livrables et de la capacité d'audit (chaque note appuyée sur des faits traçables) :

- **TCO annuel par application** : licences, hébergement, maintenance (TMA ou équipe interne en ETP × TJ), support. Le run induit des initiatives devient un apport au TCO de l'application concernée ; une décommission le supprime.
- **Dette** : à partir de la notation existante (santé technique, classement TIME), de la fin de support et de la criticité ; « intérêts » = part du TCO due à la dette ; risque = fin de support × criticité.
- **Qualité et vélocité de livraison** (indicateurs DORA, par application et par an) : livraisons majeures, patchs / hotfix, taux de patch, bugs ouverts et tendance, incidents de production et temps de rétablissement, délai de traitement. Source : Jira (versions, tickets), via une correspondance application ↔ projet / composant Jira ; import planifié par l'API REST pour l'historique, MCP Jira pour l'assistant qui **propose** une note de santé technique que l'architecte valide.
- **Vue du parc** : carte TIME en bulles (taille = TCO, couleur = fin de support) ; projection du TCO sur 3 à 5 ans « sans rien faire » contre « avec les initiatives retenues ».
- Grilles de qualification fournies par le porteur le 6 décembre 2026 (fiche de classification application et API, référentiel d'architecture, grille de maturité API) : analysées le 6 décembre 2026 ; critères à revoir par le porteur.

### 3.1 Principes retenus (6 décembre 2026)

- **Simplicité : moins on saisit, mieux c'est.** Chaque critère est d'abord calculé (Cadre), importé (référentiel, Jira) ou **proposé par l'assistant** ; l'architecte valide en un geste. La saisie libre est le dernier recours.
- **Carte TIME** : adéquation fonctionnelle en ordonnée, santé technique en abscisse (comme Gartner et Cadre aujourd'hui). La criticité n'est pas un axe : elle colore et sert au risque.
- **Un critère vide ne vaut pas une note** (« à qualifier » n'est jamais compté) ; sans les critères obligatoires, l'application est « non classable ».
- **Chaque critère garde sa provenance** (saisie, import, assistant, calcul), sa preuve et son validateur : c'est la capacité d'audit.
- **Les critères d'évaluation d'architecture sont les règles** du référentiel (objet `regle` existant : famille, niveau, force, critère, applicabilité). Évaluer une application ou une initiative, c'est dire pour chaque règle applicable : conforme, non conforme (une NC `viole` la règle) ou sans objet. L'alignement à la cible se calcule des NC ouvertes, il ne se saisit pas. Le référentiel de règles du porteur (chaîne agentique, API, événements…) est à importer.
- **Analyse d'un diagramme d'architecture par l'assistant** : depuis un pptx, le code extrait les formes et connecteurs (composants, flux, libellés) en un graphe, et les images de diagrammes passent par un modèle capable de lire une image ; l'assistant confronte ce graphe aux règles applicables et **propose** une évaluation et des NC en brouillon, chacune avec sa preuve (diapositive, élément, règle). Il peut aussi proposer des critères de la fiche (exposition, données, technologies). Rien n'est créé sans validation de l'architecte (convention `ia.md`).

### 3.2 Évaluation d'architecture assistée (C1, C2, évaluation, NC)

- **Référentiel de règles unique** : les règles de Cadre et celles de la stratégie API & Event (86 règles SOC, API, EVT, EVC, ENV, AVR, TOP, FIA, ACK, SEC, BO, GOV, reçues le 6 décembre 2026 depuis la chaîne agentique du Basket Service) sont complétées et réunies. Ce sont des **propositions** : les règles « PROPOSÉ » entrent en brouillon et se valident en revue. Il faut des familles paramétrables (liste fermée aujourd'hui) et deux modes de vérification de plus, `diagramme` et `contrat` ; l'applicabilité peut dépendre du mode d'échange (événement présent : familles EVT à ACK).
- **Sources** : fiche application, diagrammes pptx, transcriptions de revue (L2-E05), puis contrats OpenAPI / Avro et rapports de revue de la chaîne agentique (verdicts GO / NO-GO par règle).
- **Chaîne** : l'assistant extrait un **graphe** (acteurs, systèmes externes, conteneurs, échanges qualifiés par leur mode SOC-02), chaque élément avec sa preuve, contradictions entre sources signalées ; l'architecte valide le graphe ; le **code** en tire, de façon déterministe :
  - **C1 (contexte) et C2 (conteneurs) au format C4**, exportés en **pptx modifiable** (formes et connecteurs natifs, service de rendu existant), et un pptx modifié et redéposé est relu par la même extraction (aller-retour) ;
  - l'**évaluation** : pour chaque règle applicable, conforme (preuve), **NC proposée** (preuve) ou **indéterminé** (information manquante : l'assistant formule la question à poser à la revue suivante, dont la transcription complète le graphe) ;
  - les critères de la fiche application proposés.
- Le graphe est le **support daté d'une évaluation** (cliché rattaché à l'application ou à l'initiative), pas un ensemble d'objets « flux » du référentiel (exclus par la spec du MVP).
- Rien n'est créé sans validation de l'architecte (convention `ia.md`).

### 3.3 Arbitrage des référentiels de règles (6 décembre 2026)

Décision prise par Claude à la demande du porteur (« je te laisse départager »). Le référentiel consolidé (111 règles, à partir de 136) reste hors du dépôt : il contient des textes client.

- **Une règle, un verdict** : deux règles qui jugent le même fait sont fusionnées ; la règle gardée liste toutes ses **sources** (ID d'origine, document), ce qui permet à la chaîne agentique de retrouver ses anciens ID.
- **Une règle chapeau est décomposée** en règles vérifiables et n'est pas importée elle-même.
- **La règle spécifique prime sur la générale** : une NC sur un même fait se lève sur la règle la plus précise, jamais sur les deux.
- **Le texte d'une règle ne nomme pas un outil non choisi.**
- **Statut à l'import selon la source** : source validée → `active` ; source « proposée » ou document non validé → `brouillon`, validé en revue par lot.
- **Moins de questions** : une règle recommandée indéterminée ne pose pas de question ; les obligatoires indéterminées sont regroupées par thème, huit questions au plus par revue.
- **Applicabilité par nature et par graphe** : natures `developpement`, `progiciel_heberge`, `saas`, `plateforme` ; familles conditionnées par la présence d'un échange (API, événement), la nouveauté ou la modernisation de l'application, la criticité, les données personnelles. Les règles qui visent la plateforme s'appliquent aux applications de nature `plateforme` : **pas de mode de vérification « plateforme »**.
- **Non importées** : la démarche et la comitologie (elles ne se vérifient pas sur une application) et les règles propres à un seul référentiel métier.
- **Changements de schéma induits** (règle) : `sources` (liste), `applicableSi`, familles paramétrables, modes `diagramme` et `contrat` ; (application) natures `progiciel_heberge` et `plateforme`.

## 4. Valeur

Trois niveaux complémentaires :

1. **Valeur estimée, relative, pour arbitrer** : axes notés de 1 à 5 (valeur métier, urgence, réduction de risque, effet de levier, à la manière du WSJF). Ils rendent comparables projets métier et projets techniques. Urgence et risque sont nourris par la fiche application (fin de support × criticité, TIME) ; le levier par le graphe des dépendances.
2. **Valeur engagée puis vérifiée** : bénéfice attendu et indicateur déclarés à la porte A ; vérification à la porte B ou à 6 mois ; taux de bénéfices tenus par portefeuille et par porteur.
3. **Mix d'investissement** : catégorie de chaque initiative (métier : grandir / transformer ; technique : dette / socle ; obligatoire : conformité / sécurité) ; part de chaque catégorie face à une cible (garde-fou) dans le bandeau ; livraisons par catégorie ; tendance du TCO et de la dette (seul endroit où la valeur des projets techniques se voit vraiment).

## 5. Découpage en epics (à instruire)

| Epic | Contenu |
|---|---|
| **UX-E06 Revue trimestrielle et capacité budgétaire** | capacité par portefeuille et par trimestre (€ et ETP), horizon glissant, réalisé, reste à faire, 1 à 2 trimestres figés, report des marges, changements de capacité tracés, tableau coût (écart par cause) |
| **UX-E07 TCO, dette et qualité du parc** | critères enrichis de l'application (et de l'API) d'après les grilles du porteur, import du référentiel de règles, évaluation de conformité par règle, analyse d'un diagramme pptx par l'assistant (évaluation et NC proposées), TCO, dette, import Jira, indicateurs de livraison, carte TIME en bulles, note proposée par l'assistant |
| **UX-E09 Évaluation d'architecture assistée** | référentiel de règles unique et paramétrable, import des règles API & Event, extraction d'un graphe depuis pptx et transcriptions, C1 / C2 en pptx modifiable, évaluation par règle (conforme, NC proposée, indéterminé), import des revues de la chaîne agentique |
| **UX-E08 Valeur** | axes de valeur, catégories et mix cible, bénéfice engagé à la porte A et vérifié après livraison, tableau valeur et lecture croisée coût × valeur |
| **UX-E12 Parcours portefeuille simplifié** | décidé le 7 décembre 2026 : une seule date de démarrage, lots datés dans la fiche, Roadmap en lecture seule ; Priorisation, Planification, scénarios et clichés de roadmap retirés (`backlog/ux/E12-parcours-portefeuille/EPIC.md`) |

## 6. Questions ouvertes

1. Capacité : enveloppe annuelle découpée par trimestre pour commencer, ou capacité récurrente (équipes stables) d'emblée ? Les équipes sont-elles stables par portefeuille aujourd'hui ?
2. Marge non consommée d'un trimestre : reste au portefeuille, remonte à la réserve, ou paramètre de l'exercice ?
3. Réalisé : saisi, importé (ERP, comptabilité analytique), ou « conforme au prévu » par défaut ?
4. Seuil d'engagement : 1 ou 2 trimestres figés ?
5. TCO actuel des applications : saisi, importé (contrats, factures cloud), ou seulement déduit des runs induits ? Porté par le portefeuille de l'application ou par un portefeuille run / socle ?
6. Coût de la dette : calcul automatique (coefficients) ou saisie de l'architecte avec proposition calculée ?
7. Valeur : quatre axes notés, ou une note unique pour démarrer ? Vérification des bénéfices obligatoire à la porte B ?
    > Orientation du porteur (6 décembre 2026, UX-E08 non lancé) : valeur **simple et déclarative** ; présente à la **porte B**, **jamais obligatoire** (révisé le 7 décembre 2026 (V4 révisée : valeur requise pour franchir la porte B)) ; reliée à l'analyse de la valeur du pilotage de portefeuille. **Quatre axes**, chacun noté sur 5 (niveau de valeur) ; la valeur métier peut se qualifier de plusieurs façons (image, k€…), pas forcément en euros.
8. Revue trimestrielle : même comité que la campagne annuelle, ou comité allégé ?
9. Référentiel de règles du porteur (chaîne agentique, API, événements…) : où est-il, sous quelle forme (fichiers, wiki, dépôt) ? Combien de règles ?
10. Diagrammes pptx : dessinés avec les formes PowerPoint, ou images collées (Visio, draw.io, captures) ? Notation libre ou ArchiMate / C4 ?
11. Évaluation d'architecture : à l'instruction de l'initiative (porte A), sur l'application (revue périodique), ou les deux ? Démarrer avec les règles SOC et API, ou les 86 d'emblée ?
12. Périmètre de Cadre : outil d'animation de l'architecture, ou logiciel de pilotage de la DSI (voir §7) ?
    > Idée notée (porteur, 6 décembre 2026) : penche pour le pilotage de la DSI et envisage de renommer l'outil **MyDSI**. Rien n'est renommé tant que ce n'est pas décidé.

## 7. Décision du 6 décembre 2026 : on gèle, on valide le budget, on reprend

**Constat.** Partie d'une idée à noter (qualifier l'application, évaluer l'architecture), la piste est devenue XXL en une journée : grille de 22 critères, référentiel des technologies (avec la piste endoflife.date), 111 règles et leur moteur d'applicabilité, extraction d'un graphe, export C4 en pptx avec aller-retour, campagne de qualification du parc. Chaque brique se défend ; l'ensemble n'est plus l'outil « moins je saisis, mieux c'est ». Cause : chaque idée a été ajoutée au lieu d'être arbitrée.

**Décision du porteur.**

1. L'idée est **bonne et on en a besoin** : rien n'est jeté. Note, maquettes (`docs/maquettes/qualification-evaluation/`, 7 écrans, non validées) et référentiel consolidé (hors dépôt) restent la matière de la reprise.
2. **Tout est gelé** : aucun développement, aucune nouvelle maquette sur cette piste.
3. **D'abord, le porteur valide le budget** (epic UX-E04, branche `epic/UX-E04-campagne-budgetaire`), puis on repart sur l'architecture.
4. **Méthode** : une idée nouvelle se note en une ligne ici ; elle ne devient ni maquette ni spec sans demande explicite.

**À la reprise : un noyau, le reste en options** (désactivées par défaut, sur le modèle du masquage de Budget et Capacité). Proposition à trancher :

| Noyau | Plus tard (option) | Coupé |
| --- | --- | --- |
| Carte TIME et les 4 critères qui classent | Grille complète de 22 critères (import xlsx en lecture seule d'abord) | Campagne de qualification du parc en tableau |
| Évaluation assistée mince : un pptx donne un graphe, évalué sur les règles SOC et API, NC proposées | Les 111 règles, le moteur d'applicabilité, les questions bornées | Aller-retour du pptx C4 modifié |
| Fin de support en champ simple, importé | Référentiel des technologies, endoflife.date | Positions par version et décisions sur les technologies |

**Ce que ça dit de Cadre.** Avec le portefeuille, la campagne budgétaire, la capacité, la qualification du parc et la conformité d'architecture, Cadre devient presque **un logiciel de pilotage de la DSI**, et plus seulement un outil d'animation de la démarche d'architecture. Question ouverte n° 12 : l'assumer (et le dire dans la spec), ou borner Cadre à l'architecture et laisser le reste à d'autres outils ?


## 8. Idées notées le 8 décembre 2026 (une ligne chacune, non développées)

- **Revex** : troisième nature de montant à côté du capex et de l'opex (`NatureMontant`) ; à trancher : compte-t-il dans l'enveloppe ?
- **Autre devise** : tout reste stocké en euros ; saisie possible en £ (ou autre) avec un taux fixé par exercice, montant, devise et taux d'origine gardés pour information. Pas de stockage multidevise.
- **Applications imposées** : un attribut de « maîtrise » (nom à choisir) ; elles restent sur la carte, dans les liens et les initiatives, mais sont exclues de la notation (TIME, priorité de refonte, « à revoir », propositions de l'assistant). À trancher : une initiative peut-elle les toucher ?
- **Arrivée espérée, sans casser le modèle** (accord du porteur : « on pilote le démarrage, on voit ce que ça donne dans l'autre sens ») : le démarrage reste la seule date pilotée ; on ajoute une arrivée espérée, on affiche le démarrage conseillé (arrivée − durée) et l'écart entre l'arrivée prévue (démarrage + durée) et l'espérée ; une case « impérative » rend le retard bloquant à l'arbitrage. À trancher : la « date souhaitée » actuelle (lue comme un démarrage) et l'« échéance » (affichage seul) font double emploi.
