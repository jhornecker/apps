# UX-E10 · Notation des applications

> **Maquette validée par le porteur le 6 décembre 2026** (`docs/maquettes/qualification-evaluation/`, écrans 1, 2, 3, 4, 6, 7) ; features et lots à écrire, puis développement lot par lot. Epic distinct du TCO (UX-E07), à la demande du porteur.

**Numérotation** : la note de vision (`backlog/ux/vision-pilotage-portefeuille.md`, § 5) réserve UX-E06 à UX-E09 ; cet epic prend le numéro libre suivant.
**Méthode** : pas d'ADR ; maquette HTML validée par le porteur avant tout écran.
**Maquette de référence** : `docs/maquettes/qualification-evaluation/`, validée le 6 décembre 2026 (l'écran 5, import de règles, est hors de cet epic).

## Existant

La fiche application porte `santeTechnique` et `adequationFonctionnelle` (notes de 1 à 5, saisies à la main, facultatives), qui placent l'application sur la carte TIME ; le classement TIME se saisit à part (`time`, `timeJustification`).

## Décisions du porteur

| # | Question | Décision |
| --- | --- | --- |
| N1 | Comment obtient-on une note ? | **Proposée puis retenue** : quelques critères simples, dont certains déjà connus, donnent une note proposée ; un humain la retient ou la corrige, en écrivant pourquoi |
| N2 | Quels critères proposent chaque note ? | **Santé technique** (4) : fin de support de la stack (calculée : supportée, < 2 ans, hors support) ; dette et vulnérabilités connues (faible, moyenne, forte) ; stabilité en production (bonne, moyenne, mauvaise ; importable plus tard) ; **évaluation de l'architecture** (ajout du porteur). **Adéquation fonctionnelle** (3) : couverture des besoins (complète, partielle, insuffisante) ; satisfaction utilisateurs et métier (bonne, moyenne, mauvaise) ; contournements manuels (aucun, quelques-uns, nombreux). Note proposée = moyenne des critères renseignés, ramenée sur 1 à 5 ; un critère vide est ignoré |
| N2 bis | Critères de l'adéquation fonctionnelle (ajout du porteur) | **Complétude fonctionnelle** (à la place de « couverture des besoins », même sens) et **nombre d'utilisateurs** ajoutés ; satisfaction et contournements manuels conservés tant que le porteur ne dit pas le contraire. Le nombre d'utilisateurs est un poids, pas un niveau (N4) |
| N3 | D'où vient le critère « évaluation de l'architecture » ? | **Soit une note donnée par l'architecte, soit une analyse de l'assistant sur l'ensemble des documents** de l'application (fiches, études, revues, NC, transcriptions…). **Pas d'évaluation règle par règle** (« pas la peine d'évaluer 300 règles ») : plus il y a d'éléments, plus la recommandation de l'assistant est claire. Conformément à `ia.md`, l'analyse de l'assistant est une proposition (brouillon, sources citées) que l'architecte retient ou corrige, comme les autres notes (N1) |
| N3 bis | Évaluation règle par règle | **Possible si on le veut**, jamais obligatoire : on peut évaluer chacune des règles applicables ; ces évaluations deviennent des éléments de plus pour l'analyse de l'assistant et la note de conformité (lien avec UX-E09) |
| N3 ter | Évaluer sans le détail | **On peut évaluer au niveau supérieur** : une évaluation par principe (règles de niveau « principe ») ou par famille de règles, sans descendre sur chaque règle. Trois niveaux possibles, tous facultatifs : note globale de l'architecte, évaluation par principe ou famille, évaluation règle par règle. Tous nourrissent l'analyse de l'assistant |
| N4 | À quoi sert le nombre d'utilisateurs ? | **Un poids, hors de la note** : il n'entre pas dans l'adéquation (une petite application bien adaptée n'est pas pénalisée). Il sert à **prioriser**, par exemple une refonte : une application très utilisée et peu adaptée remonte en tête, pour l'efficacité opérationnelle. Il sert aussi au tri et à la taille de la bulle sur la carte TIME |
| N5 | Qui met à jour la note, et quand ? | **Sur événement et sur planification.** Événements : livraison d'une initiative qui touche l'application, fin de support qui approche, revue d'architecture ; la note passe « à revoir » et une nouvelle note est proposée, retenue par un humain (N1). Planification : une revue périodique, par exemple annuelle, fait passer « à revoir » toute note non revue depuis ce délai. « À revoir » est un signal, jamais un blocage |
| N6 | Note et TIME | **Chaque note est automatique, manuelle ou forcée** (proposée par les critères, saisie, ou proposée puis corrigée). **TIME est le réceptacle** du travail fait en amont : les deux notes placent l'application sur ses deux axes. Si rien n'a été fait en amont, on saisit TIME à la main, sur les deux axes. On laisse libre : aucun chemin n'est imposé |
| N7 | Noter tout le parc | **A et B obligatoires dès le départ** : saisie directe dans le tableau du parc (deux axes ou critères) et import d'un fichier tableur. **L'assistant aussi, dès ce lot, pas plus tard** : au fur et à mesure qu'on récupère des documents sur une application, il propose des notes (sources citées) et alimente TIME ; l'architecte retient ou corrige, une par une ou en lot (N1, `ia.md`) |
| N8 | Des critères à la note de 1 à 5 | **Moyenne simple avec plafond, pour commencer** : chaque critère renseigné pèse pareil ; un critère à son plus mauvais niveau (par exemple « hors support », « vulnérabilités fortes ») plafonne la note de son axe à 2. La note reste forçable (N6). Une pondération réglable pourra venir plus tard si le besoin apparaît |
| N9 | Référentiel des technologies | **Connecté à une source externe** (demande du porteur) : les versions et dates de fin de support viennent d'une source externe, pas d'une saisie ; la correction à la main reste possible, avec sa source. Source retenue : **endoflife.date**, site public avec une API gratuite (par produit et par version : date de sortie, fin du support actif, fin de vie ou de sécurité, support étendu, LTS, dernière version). Les progiciels absents du site restent saisis à la main. À préciser : si l'outil installé chez le client n'a pas le droit de sortir sur Internet, import d'un fichier téléchargé |

## Features et lots

**État** : découpé le 6 décembre 2026 ; **lots L1 à L6 développés (F01 à F07 : domaine, use cases, adaptateurs, API ; F08, F09 : onglet Notation et synthèse, parc en tableau, carte TIME en bulles ; F10, F11 : référentiel des technologies, évaluation d'architecture et onglet Évaluations, écran des seuils ; F12 à F14 : propositions de l'assistant, verdicts proposés, export et import xlsx du parc) ; L7 (F15, rattachement à endoflife.date, demande du porteur du 7 décembre 2026) développé sauf la vérification visuelle dans un navigateur (non faite : critère ouvert)**. L6 : assistant à la demande seulement, propositions citées et vérifiées par le code, retenues ou rejetées par un humain (provenance `assistant`) ; mode dégradé `assistant_inactif` ; import en aperçu puis application (provenance `importe`, architecte) ; LLD `docs/lld/UX-E10-F12.md` à `F14.md`. L5 : requêtes d'écran `technologies/ecran`, `parametrage/notation/ecran` et `apercu`, `applications/:id/evaluations/onglet` ; assistant (F12, F13) affiché désactivé « à venir » ; « Relancer l'extraction » affiché désactivé : l'extraction du graphe est dans UX-E09 (Q1) ; sans l'extension Architecture, aucune trace des NC à l'écran. Pas de parcours Playwright (dette d'epic, ci-dessous). L4 : requêtes d'écran (LLD `docs/lld/UX-E10-F09.md`), `MatriceTime.vue` retiré ; assistant, xlsx et export pptx affichés désactivés « à venir ». L3 : type `evaluation` (`EVA-NNN`, dossier `evaluations/`), lien `cite`, source de NC `evaluation`, clé `architecture` de l'application ; le critère « évaluation de l'architecture » et le signal `revue_architecture` sont alimentés (dérivés). L2 : sans import hors ligne (F05 Q4) ; synchronisation pilotée par le réglage `synchronisationAuto` (stockage et commande prêts, écran de la maquette 08 à venir) et verrouillable par le déploiement (`CADRE_ENDOFLIFE`). Les décisions de schéma sont écrites dans chaque feature (section « Impacts modèle et stockage ») ; pas d'ADR. Aucune migration prévue : tous les champs ajoutés sont facultatifs et **omis du fichier tant qu'ils sont vides**.

| Feature | Titre | Couche |
| --- | --- | --- |
| [UX-E10-F01](UX-E10-F01-criteres-et-note-proposee.md) | Critères de notation et note proposée (moyenne arrondie, plafond à 2, nombre d'utilisateurs) | domaine, application, fichiers |
| [UX-E10-F02](UX-E10-F02-note-retenue-time-et-priorite.md) | Note retenue (proposée, forcée avec motif, manuelle), TIME proposé / décidé, priorité de refonte | domaine, application, fichiers |
| [UX-E10-F03](UX-E10-F03-a-revoir-et-revue-planifiee.md) | « À revoir » : événements (livraison, fin de support, référentiel, revue d'architecture) et revue annuelle | domaine, application, fichiers |
| [UX-E10-F04](UX-E10-F04-referentiel-des-technologies.md) | Référentiel des technologies (type `technologie`, lien `utilise`), fin de support calculée | domaine, application, fichiers, index |
| [UX-E10-F05](UX-E10-F05-synchronisation-endoflife.md) | Synchronisation endoflife.date (port dédié, désactivable, hebdo et à la demande), import hors ligne | port, adaptateur, planificateur |
| [UX-E10-F06](UX-E10-F06-note-d-architecture-trois-niveaux.md) | Note d'architecture à trois niveaux (architecte, famille ou principe, règle par règle ; la plus fine compte) | domaine, application, fichiers |
| [UX-E10-F07](UX-E10-F07-evaluation-d-architecture-datee.md) | Évaluation d'architecture datée : graphe, C1 / C2 par le code, verdicts par règle, NC et questions | domaine, application, fichiers, rendu |
| [UX-E10-F08](UX-E10-F08-onglet-notation-et-synthese.md) | Écran : onglet Notation de la fiche application et synthèse | front |
| [UX-E10-F09](UX-E10-F09-parc-et-carte-time.md) | Écrans : notation du parc en tableau (saisie directe) et carte TIME en bulles | front, requêtes |
| [UX-E10-F10](UX-E10-F10-ecran-referentiel-techno.md) | Écran : référentiel des technologies | front |
| [UX-E10-F11](UX-E10-F11-ecrans-evaluation-d-architecture.md) | Écrans : évaluation d'architecture (sources et graphe, règles) | front |
| [UX-E10-F12](UX-E10-F12-propositions-de-l-assistant-pour-la-notation.md) | Propositions de l'assistant pour la notation (critères, note d'architecture ; retenir une à une ou en lot) | application, assistant |
| [UX-E10-F13](UX-E10-F13-assistant-graphe-et-verdicts.md) | Assistant de l'évaluation : graphe depuis pptx et transcriptions, verdicts proposés | application, assistant, documents |
| [UX-E10-F14](UX-E10-F14-export-et-import-xlsx-du-parc.md) | Export et import xlsx de la notation du parc (aperçu, mise à jour) | application, xlsx |
| [UX-E10-F15](UX-E10-F15-rattachement-endoflife.md) | Rattachement des technologies à endoflife.date (recherche dans la liste officielle, « Vouliez-vous dire », suivi manuel, « non rattachée ») | domaine, port, adaptateur, application, front |
| [UX-E10-F16](UX-E10-F16-niveaux-de-modele.md) | Niveaux de modèle de l'assistant (`simple`, `orchestration`, `analyse`), choisis par le code, réglés par déploiement avec repli sur le modèle actuel | port, adaptateur assistant |

### Lotissement

| Lot | Features | LLD | Contenu et pourquoi ensemble |
| --- | --- | --- | --- |
| L1 | F01, F02, F03 | oui (trois) | Domaine et calculs de la notation : critères, note proposée, plafond, retenue / forcée / manuelle, TIME, priorité, « à revoir ». Le contrat commun, en séquence |
| L2 | F04, F05 | oui (deux) | Référentiel techno et endoflife.date : nouveau type `technologie`, critère « fin de support » calculé, port et adaptateur sortant désactivable, ~~import hors ligne~~ (abandonné, F05 Q4), signal « à revoir » |
| L3 | F06, F07 | oui (deux) | Évaluation d'architecture : note à trois niveaux, puis l'évaluation datée qui fournit le niveau « règle par règle » (graphe, verdicts, NC, questions) |
| L4 | F08, F09 | F09 : LLD court (requêtes parc et carte) | Les écrans de la notation : onglet Notation et synthèse, parc en tableau avec saisie directe (N7 A), carte TIME en bulles |
| L5 | F10, F11 | non (maquette validée) | Les écrans du référentiel techno et de l'évaluation ; parallélisables en worktrees |
| L6 | F12, F13, F14 | F12, F13 : oui ; F14 : court | L'assistant (propositions de notation, verdicts proposés ; l'extraction du graphe est dans UX-E09, Q1) et l'import / export du parc (N7 B et C). Dans l'epic, pas plus tard (N7) |
| L7 | F15 | oui (`docs/lld/UX-E10-F15.md`) | Demande du porteur du 7 décembre 2026 : rattacher chaque technologie à un produit de la liste officielle d'endoflife.date, sinon la fin de support n'est jamais contrôlée. Maquette `maquette-rattachement-endoflife/`, **validée par le porteur le 7 décembre 2026 (« c'est très bien »)**. Questions ouvertes retenues par défaut, à confirmer |
| L8 | F16 | oui (`docs/lld/UX-E10-F16.md`) | Demande du porteur du 7 décembre 2026 : un modèle par niveau de cas d'usage (Haiku, Sonnet, Opus visés), le code choisit le niveau ; réglage vide = modèle actuel, donc Haiku partout tant que rien n'est rempli. Aucun écran, aucune maquette. Questions ouvertes retenues par défaut, à confirmer |

L1 à L3 sont le domaine et les ports : en séquence, un seul agent par branche de lot (`branches.md`). L4 suit L3 parce que l'onglet Notation affiche la fin de support (F04) et la note d'architecture (F06). Dans L6, F12 et F14 ne dépendent pas de F13 : si F13 est reportée (voir Q5), L6 reste livrable avec F12 et F14. Les écrans de L4 montrent les emplacements de l'assistant et de l'import désactivés (avec leur raison) jusqu'à L6.

### Ce que l'epic ne prend pas

- Écran 5 de la maquette (import de règles), familles de règles paramétrables, modes de vérification `contrat` et `diagramme`, aller-retour d'un pptx C4 modifié, rapports de la chaîne agentique : UX-E09.
- Grille de qualification de 22 critères (onglet Qualification de la maquette 01, hors trois blocs de synthèse), risque global, TCO, import Jira, stabilité importée de l'outil d'incidents : UX-E07 ou plus tard.
- TIME cible (maquette 01) ; positions de technologies qui préparent une décision.

### Conventions à mettre à jour au fil des lots

L1 : `typage.md` et `stockage.md` ont leur section « Notation des applications (UX-E10-L1) ». L2 : sections « Référentiel des technologies et endoflife.date (UX-E10-L2) » dans `typage.md`, `stockage.md`, `architecture.md` et `securite.md` (le type `technologie`, `TecId`, le couple `application utilise technologie`, le dossier `technologies/`, le journal, le port `SourceCycleDeVie` sont écrits). L3 : sections « Note d'architecture et évaluation datée (UX-E10-L3) » dans `typage.md` et `stockage.md` (type `evaluation`, `EvaId`, graphe, verdicts, lien `cite`, clé `architecture`, dossier `evaluations/`). Reste à écrire, au fil des lots suivants :

- `typage.md` et `stockage.md` : propositions de l'assistant pour la notation (F12) et import xlsx du parc, avec sa note d'écriture (F14).
- `ia.md` : usages `noter_application` (F12) et `evaluer_regles` (F13) : faits injectés, citations vérifiées par le code, confiance posée par le code, mode dégradé. L'extraction du graphe est dans UX-E09.
- `front-nuxt.md` : `PastilleProvenance`, carte TIME en bulles, composants de l'évaluation (L4 et suivants).

### Dette d'epic

- **Parcours Playwright** (F08, F09, F10, F11) : non faits, le projet n'a pas d'outillage e2e (même dette qu'UX-E04-L11). Les écrans sont couverts par des tests de composants et d'écritures, et par des captures à 1 280 et 390 px.
- **Redécoupage du Paramétrage** : la maquette 08 montre d'autres onglets que Général et Qualification (seuls livrés en L5) ; à reprendre hors epic.

### Écarts relevés (maquette, décisions, code)

- **Placement sur la carte** : `matriceTime` range aujourd'hui une application dans le quadrant de son **TIME décidé** ; la maquette 02 la place par ses **notes retenues** et entoure l'écart avec le décidé (F09).
- **Fin de support** : une **année** saisie à la main (`finSupport`) aujourd'hui ; la maquette donne un mois, calculé depuis un référentiel qui n'existe pas (F04). La stack est du texte libre (`stack: string[]`).
- **Familles de règles** : la maquette montre API et Événements ; le référentiel a une liste fermée (`donnees`, `integration`, `build`, `saas`, `code`, `securite`) (F06).
- **Évaluation d'application** : n'existe pas ; seule une **initiative** s'évalue (`evaluee_sur` : `conforme | ecart | a_confirmer`), vocabulaire repris pour les verdicts (F07). Aucun support pour une « question à la prochaine revue » (F07).
- **Graphe** : les schémas C1 / C2 existants n'ont ni mode d'échange, ni preuve, ni confiance (F07).
- **Maquette 02 / 06** : APP-010 est « placée à la main » en Tolerate sur la carte, mais sans note dans le tableau du parc (F09, Q1).
- **Vision § 7** : classait en « coupé » la campagne de qualification du parc en tableau et les positions de technologies ; N7 et la maquette 07 validée les reprennent. Les décisions N1 à N9 et la maquette font foi.

## Questions ouvertes

Consolidées depuis les features (le détail et la proposition par défaut sont dans chaque feature).

1. ~~**Frontière avec UX-E09**~~ **Tranché (porteur, 6 décembre 2026)** : UX-E10 livre l'évaluation avec un **graphe saisi à la main** ; l'assistant propose les notes. L'**extraction du graphe depuis un document** (pptx, transcription) passe dans **UX-E09**. « Avec l'assistant en déclaratif on peut déjà faire pas mal ; ça peut se travailler en dehors et recharger un .md ; ce n'est pas bloquant. »
2. ~~**Support de l'évaluation**~~ **Tranché (porteur, 6 décembre 2026)** : nouveau type `evaluation` du référentiel (F07 Q1), modifiable, une nouvelle évaluation = une nouvelle fiche. ~~**Technologie**~~ **Tranché (porteur, 6 décembre 2026)** : nouveau type `technologie` du référentiel (F04 Q3), parce qu'une technologie bouge avec le temps.
3. ~~**Placement sur la carte TIME**~~ **Tranché (porteur, 6 décembre 2026)** : toujours selon les **notes retenues** (une note forcée compte comme retenue), TIME décidé affiché à côté avec l'écart signalé ; sans note, pas de bulle, liste « Non placées » (F09 Q1, Q3).
4. ~~**« À revoir »** : signaux stockés ou dérivés~~ **Tranché au LLD (UX-E10-F03, N3-1)** : **tous dérivés** à la lecture ; seuls sont stockés la date de revue de l'application (`revue_notation_le`) et le fait daté sur l'objet qui le porte (`livree_le` de l'initiative, `livre_le` du lot, posés par le code au passage à l'état livré). Aucune écriture croisée (Q2 sans objet), aucun champ `signaux_revue`. ~~Applications notées avant l'epic, délai~~ **Tranché (porteur, 6 décembre 2026)** : date de revue d'une application notée avant l'epic = **date de dernière modification de sa fiche** (elles passent « à revoir » au fil de l'année, pas d'un coup) ; délai de revue **12 mois pour toutes**.
5. **endoflife.date** : ~~activée ou désactivée par défaut~~ **tranché (porteur, 6 décembre 2026)** : activée par défaut, saisie à la main toujours possible (F05 Q1). Après audit : **réglage de l'outil** (maquette 08, `synchronisationAuto` dans `parametrage/notation.yaml`), doublé d'un verrou de déploiement (`CADRE_ENDOFLIFE=inactif`, outil sans Internet) ; réglage désactivé = aucun appel sortant, pas même à la demande. `eol: true` = hors support, date inconnue (aucune date fabriquée). Nouvelle version majeure **signalée seulement** (le catalogue suit les technologies réellement utilisées) ; pas de fichier hors ligne (F05 Q3, Q4).

> Idée notée (porteur, 6 décembre 2026), hors epic : plus tard, scanner les dépôts Git pour vérifier les versions réellement utilisées.
6. ~~**Motif d'une note forcée**~~ **Tranché (porteur, 6 décembre 2026)** : motif **facultatif**, fortement conseillé ; la note forcée reste repérée comme telle, l'historique garde qui et quand. Une valeur **importée** est enregistrée telle quelle, marquée « importée », sans validation une par une.
7. ~~**Familles API et Événements**~~ **Tranché (porteur, 6 décembre 2026)** : avec les familles paramétrables d'UX-E09, rien d'ajouté ici ; règles et familles propres à chaque client ou apportées par la mission de conseil (F06 Q1).
8. ~~**Questions à la prochaine revue**~~ **Tranché (porteur, 6 décembre 2026)** : l'évaluation produit un **ADR en brouillon** (points à trancher, verdicts) qui cite l'évaluation et s'inscrit à la séance ; parcours ADR existant, rien de nouveau dans la séance (F07 Q2).
9. ~~**Vocabulaire des positions**~~ **Tranché (porteur, 6 décembre 2026)** : en anglais, Invest, Strategic, Tolerate, Decommission. Position changée sans décision, tracée par l'historique (proposition par défaut) (F04 Q1, Q2).
10. ~~**Synthèse de la notation**~~ **Tranché (porteur, 6 décembre 2026)** : dans l'onglet Synthèse existant ; l'onglet Qualification viendra avec la grille de 22 critères (F08 Q1).
11. ~~**Assistant**~~ **Tranché (porteur, 6 décembre 2026)** : à la demande seulement ; documents lus : application, initiatives qui la touchent, transcriptions qui la citent, bornés en taille (proposition par défaut) (F12 Q2, Q3).
12. ~~**Seuils**~~ **Tranché (porteur, 6 décembre 2026)** : les seuils (priorité de refonte 3 / 1 000 / 300, délai de revue 12 mois, horizon de fin de support 6 mois) sont **modifiables dans l'outil dès cet epic**, rangés dans `parametrage/` ; les valeurs ci-dessus sont les défauts. Le stockage et la lecture viennent avec L1 ; l'écran (onglet Qualification du Paramétrage) suit la maquette `08_parametrage_seuils.html`, **validée par le porteur le 6 décembre 2026** : réservé à l'architecte, mêmes seuils pour tout le parc (sans valeur par portefeuille), effet sur le parc avant d'enregistrer ; il entre dans L5 (F02 Q3, F03 Q4).
13. ~~**Reprise de la stack et règle INF-09**~~ **Tranché (porteur, 6 décembre 2026)** : la stack en texte libre fait l'objet d'une **proposition de correspondance** vers le catalogue, jamais d'un lien posé d'office (F04 Q4) ; la règle INF-09 est **hors epic** (F04 Q5).
