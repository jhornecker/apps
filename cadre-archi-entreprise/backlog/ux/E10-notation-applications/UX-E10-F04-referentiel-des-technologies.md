# UX-E10-F04 · Référentiel des technologies et fin de support calculée

**Epic** : UX-E10 · Notation des applications  
**Périmètre** : cœur ; domaine, application, API, fichiers, index (écran : F10)  
**Sources** : décisions N2 (fin de support calculée), N9 ; maquette validée le 6 décembre 2026, `07_referentiel_techno.html`, `06_saisie_criteres.html` (« Fin de support », « + Ajouter une technologie »)  
**Dépend de** : F01 (critère « fin de support »), F03 (signal)  
**LLD** : `docs/lld/UX-E10-F04.md` · **État** : développé (lot UX-E10-L2, sans écran : F10)

## Contexte

Aujourd'hui, la stack d'une application est une liste de textes libres (`stack: string[]`) et sa fin de support une **année** saisie à la main (`finSupport`). Aucun objet « technologie » n'existe (seul `technologie` est un libellé de relation dans les schémas C1 / C2 d'initiative). N2 veut un critère « fin de support » **calculé** (supportée, moins de 2 ans, hors support) et N9 un référentiel des technologies alimenté par une source externe (F05). Cette feature pose le référentiel, son lien avec les applications et le calcul ; la synchronisation est F05.

## Story

En tant qu'architecte, je veux un catalogue des technologies par version majeure, avec leurs dates de fin de support, et rattacher la stack de chaque application à ce catalogue, pour que la fin de support d'une application se calcule au lieu de se saisir.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-TEC-01 | Une **technologie** est un objet du référentiel (nouveau type `technologie`, ID `TEC-NNN`) : nom (« Node.js »), catégorie (`socle_execution`, `base_de_donnees`, `systeme`, `integration_plateforme`, `framework`, `progiciel`, `autre`), produit endoflife.date correspondant (`nodejs`, nullable) et sa confirmation. | maquette 07 (catalogue groupé par catégorie) |
| RG-TEC-02 | Elle porte une liste de **versions majeures** (granularité : « Node.js 22 », pas 22.11). Chaque version : sortie, fin du support actif, **fin des correctifs de sécurité**, support étendu, LTS (booléen), dernière version mineure ; toutes facultatives ; « sans calendrier » possible. | N9, maquette 07 |
| RG-TEC-03 | **Fin de support retenue** d'une version = sa fin des correctifs de sécurité (pas la fin du support actif). | maquette 07 (« À valider ») |
| RG-TEC-04 | **Source par version** : `endoflife` (synchronisée, F05) ou `manuelle` (avec un motif : « contrat éditeur », « pas de calendrier publié »). Une **correction à la main** d'une version synchronisée garde la valeur de la source à côté, avec le motif ; la synchronisation ne l'écrase pas. | N9, maquette 07 (« Corriger à la main (la source reste affichée) ») |
| RG-TEC-05 | **Position** par version, facultative : `invest`, `strategic`, `tolerate`, `decommission` (Q1 tranchée) ; nulle = « non positionnée ». La position ne joue sur aucune note. Voir Q1 (vocabulaire) et Q2 (décision). | maquette 07 |
| RG-TEC-06 | Une application **utilise** des versions de technologies : lien typé `application utilise technologie`, attribut `version` (obligatoire, une version de la cible). Plusieurs versions d'une même technologie possibles. | maquette 06 (« Node.js 22 ✕ ») |
| RG-TEC-07 | **Fin de support d'une application** = la date de fin retenue **la plus proche** parmi les versions utilisées qui en ont une. Sans lien ou sans date : repli sur le champ existant `finSupport` (année, lue comme le 31 décembre) ; sinon nulle. | maquette 07 (« Effet sur les applications »), existant |
| RG-TEC-08 | **Critère « fin de support »** (F01) : hors support (date passée) = 1 ; fin dans moins de 2 ans = 3 ; au-delà = 5 ; fin de support nulle = critère vide. Fonction pure, date du jour en paramètre. Il porte la provenance `calcul` et la référence de la version qui le fixe. | N2, maquette 07 |
| RG-TEC-09 | Une technologie **proposée par l'assistant** (lue sur un diagramme) entre « non positionnée », sans date, et ne pénalise rien tant qu'elle n'a pas de date. | maquette 07 (« À valider ») |
| RG-TEC-10 | Requêtes : catalogue (une ligne par technologie et version : position, fin de support, source, nombre d'applications) avec compteurs (par position, non positionnées, dates par source) ; détail d'une technologie (versions, applications par version) ; alerte « N technologies en fin de support avant <date> touchent N applications, dont N de criticité haute ». | maquette 07 |
| RG-TEC-11 | Commandes : `creerTechnologie`, `modifierTechnologie` (nom, catégorie, produit), `enregistrerVersion` (ajout ou correction manuelle avec motif), `positionnerVersion` ; lien `utilise` géré comme les autres liens (`LIENS_GERABLES`). Une version utilisée par une application ne se supprime pas (refus `version_utilisee`). Architecte. | `front-nuxt.md` (liens gérables) |
| RG-TEC-12 | Changer une date de fin (à la main ou par F05) pose le signal `referentiel_techno` sur les applications qui utilisent la version (F03). Aucune note n'est changée. | N5, maquette 07 |

## Critères d'acceptation

- [ ] Type `technologie` : `objets/technologie.ts` (zod), `TecId` (`/^TEC-\d{3,}$/`), dossier `technologies/`, index, cycle de vie (`active`, `retiree`), `CHAMPS_MODIFIABLES`
- [ ] Couple `['application', 'utilise', 'technologie']` dans `COUPLES`, attribut `version` ; lien gérable dans la fiche application
- [ ] Fonctions pures `finDeSupportApplication` et `critereFinDeSupport` ; F01 les appelle
- [ ] Requêtes catalogue et détail ; compteurs ; alerte
- [ ] Une application sans lien `utilise` garde son comportement (`finSupport` annuel en repli) ; `stack` (texte libre) reste lisible et affiché
- [ ] Données de seed **fictives** (noms de produits publics, dates indicatives), aucune donnée client

## Critères Étant donné / Quand / Alors

Données fictives de la maquette ; date du jour 6 décembre 2026.

- Étant donné APP-002 utilise Node.js 22 (sécurité avril 2027) et PostgreSQL 15 (novembre 2027), alors fin de support avril 2027 (Node.js 22), critère = 3 (moins de 2 ans).
- Étant donné APP-006 utilise Windows Server 2016 (janvier 2027) passé au 1er février 2027, alors critère = 1 (hors support), santé proposée plafonnée à 2.
- Étant donné une application utilisant Kubernetes managé (sans calendrier) seulement et `finSupport` vide, alors critère vide.
- Étant donné Node.js 22 synchronisé, quand je corrige à la main sa fin de sécurité avec un motif, alors la valeur manuelle compte, la valeur de la source reste lue, et APP-002, APP-009 reçoivent le signal `referentiel_techno`.

## Impacts modèle et stockage (existant → cible)

- **Nouveau type d'objet** `technologie` (`TYPES_OBJET`, `PREFIXES`, `objets/index.ts`, dossier `technologies/`). Proposition à trancher au LLD (Q3) : alternative d'un fichier de paramétrage unique (`parametrage/technologies.yaml`), plus léger mais sans historique par objet ni liens.
- `application.stack` (textes) : conservé tel quel ; une correspondance texte → technologie peut être proposée (Q4). `application.finSupport` (année) : conservé comme **repli** saisi à la main.
- **Aucune migration** : aucun fichier existant ne porte de lien `utilise`.
- Conventions à mettre à jour lors du dev : `typage.md` (liste des types, `TecId`, couple `utilise`, énumérations catégorie, position, source), `stockage.md` (dossier `technologies/`, clés en `snake_case` : `produit_endoflife`, `fin_securite`…), `front-nuxt.md` si le lien gérable demande un composant.

## Maquette de référence

`07_referentiel_techno.html` (catalogue, détail Node.js, positions, dates à la main, effet sur les applications) ; `06_saisie_criteres.html` (bloc « Fin de support » de la santé). Écran : F10.

## Tests

- Domaine : schéma ; fin de support la plus proche ; repli sur l'année ; critère aux bornes (date du jour, + 2 ans pile) ; version sans date.
- Application : commandes et refus ; signal posé sur les seules applications concernées ; lien `utilise` refusé vers une version inconnue.
- Fichiers et index : aller-retour, comptage des applications par version.

## Questions ouvertes

1. ~~**Vocabulaire des positions**~~ **Tranché (porteur, 6 décembre 2026)** : **en anglais**, celui du catalogue du porteur : Invest, Strategic, Tolerate, Decommission (écart assumé avec la maquette 07). Codes neutres dans le domaine, libellés dans les fichiers de langue.
2. ~~**Positions et décisions**~~ **Tranché (porteur, 6 décembre 2026)** : « changer une position prépare une décision » (maquette 07). La vision (§ 7) classait « positions par version et décisions sur les technologies » en **coupé**. Proposition retenue par défaut (porteur informé le 6 décembre 2026, sans objection) : position changée directement par l'architecte, tracée par l'historique, sans décision ; lien `decision modifie technologie` plus tard.
3. ~~**Type d'objet ou paramétrage**~~ **Tranché (porteur, 6 décembre 2026)** : nouveau type `technologie`, objet du référentiel (fichier, ID, historique). « Une techno bouge avec le temps » : versions et fins de support évoluent, il faut l'historique.
4. ~~**Reprise de `stack`**~~ **Tranché (porteur, 6 décembre 2026)** : **proposition de correspondance**, jamais d'automatisme. `lireCorrespondancesStack` propose « Node.js 22 » → TEC-001, version 22 ; rien n'est écrit, l'architecte relie à la main (`gererLien`, lien `utilise`). LLD N4-8.
5. ~~**Règle INF-09**~~ **Tranché (porteur, 6 décembre 2026)** : **hors epic** (« conforme si chaque technologie de la stack est au catalogue et positionnée », maquette 07) ; elle relève des règles (UX-E09). LLD N4-9.
