# UX-E10-F15 · Rattachement des technologies à endoflife.date

**Epic** : UX-E10 · Notation des applications  
**Périmètre** : domaine, port, adaptateur, application, API, front (dialogue « + Technologie », page Technologies)  
**Sources** : demande du porteur du 7 décembre 2026 ; maquette `maquette-rattachement-endoflife/index.html` (3 écrans, captures dans `maquette-rattachement-endoflife/captures/`), **validée par le porteur le 7 décembre 2026 (« c'est très bien »)**  
**Dépend de** : F04, F05, F10  
**LLD** : `docs/lld/UX-E10-F15.md` · **État** : développé (lot UX-E10-L7), sauf la vérification visuelle dans un navigateur (non faite)

## Contexte

Demande du porteur (7 décembre 2026) : « Quand on ajoute une technologie, il faudrait pouvoir la classifier correctement pour qu'elle corresponde à un profil endoflife, sinon le check ne se fait pas. »

Avant ce lot, le produit endoflife.date d'une technologie est un champ de texte libre et facultatif. Laissé vide, ou mal saisi (« NodeJS » au lieu de `nodejs`), aucune date de fin de support n'est jamais récupérée, sans aucun avertissement. Le code sait proposer un produit d'après le nom (`proposerProduit`), mais seulement sur l'écran des dates manuelles.

## Story

En tant qu'architecte, quand j'ajoute une technologie, je veux choisir son produit dans la liste officielle d'endoflife.date (avec une proposition faite d'après le nom), ou dire explicitement qu'elle n'est pas suivie par le site, pour que la fin de support soit vraiment contrôlée ; et je veux voir les technologies qui ne sont rattachées à rien pour les rattacher en un clic.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-RAT-01 | **Recherche dans la liste officielle** : à la création, le champ produit devient une recherche dans la liste des produits d'endoflife.date (`GET <url>/api/all.json`, environ 400 noms courts). La recherche porte sur ces noms courts ; le nom de la technologie sert seulement à la proposition (Q6). | demande du porteur |
| RG-RAT-02 | **Proposition** : le produit deviné d'après le nom (`proposerProduit` : « Node.js » → `nodejs`) est proposé d'emblée, jamais posé d'office. Il est « vérifié » s'il figure dans la liste, « non vérifié » quand la liste n'est pas disponible (Q9). | F04 (LLD N4-4) |
| RG-RAT-03 | **Produit inconnu refusé** par le serveur quand la liste est disponible (`produit_inconnu_endoflife`). Pour un nom inconnu, Cadre suggère les plus proches par distance d'édition (« Vouliez-vous dire `nodejs` ? »), sans jamais les choisir à la place de l'utilisateur. | demande du porteur |
| RG-RAT-04 | **« Pas suivi par endoflife.date »** : choix explicite pour une technologie interne ou rare. La technologie est marquée « dates saisies à la main » (`suiviEndoflife: manuel`). Un produit et ce choix s'excluent (`suivi_incoherent`). | demande du porteur |
| RG-RAT-05 | **Pas de remise en cause rétroactive** : un produit déjà posé et absent de la liste reste tel quel (Q2) ; il n'est pas revalidé tant qu'il ne change pas (la synchronisation le signale déjà en erreur). | F05 |
| RG-RAT-06 | **« Non rattachée »** est un état **calculé à la lecture** : ni produit, ni `manuel`. Rien n'est stocké. Les technologies existantes sans produit restent non rattachées, sans écriture automatique (Q1). | — |
| RG-RAT-07 | **Liste des technologies** : un compteur « n non rattachées » (bouton bascule : il filtre le catalogue sur les technologies non rattachées, `rattachement=non_rattachee`) et une carte « Rattachement à endoflife.date » qui liste les technologies non rattachées, celles suivies à la main et celles rattachées pendant la session (pour pouvoir annuler). Chacune propose « Rattacher à `<proposition>` » en un clic, « Choisir… » et « Pas suivi ». « Annuler » remet la technologie non rattachée. | maquette, écran b |
| RG-RAT-08 | **Liste lue au plus une fois par jour** : cache de 24 h en mémoire (Q3), lectures simultanées regroupées en un seul appel. En cas d'échec, la dernière liste connue est servie, marquée « ancienne », et **aucun nouvel essai n'est fait avant 15 minutes** ; sans liste connue, le mode libre s'applique (RG-RAT-09). | demande du porteur |
| RG-RAT-09 | **Mode libre** : synchronisation désactivée (réglage `synchronisationAuto` ou `CADRE_ENDOFLIFE=inactif`) ou liste indisponible : **aucun appel ne part** dans le premier cas ; la saisie redevient libre, validée **au motif seulement** (`verifie: false`). Le signal « non rattachée » reste affiché, en gris, sans bandeau d'alerte (Q4). | F05 (RG-EOL-02), maquette, écran c |
| RG-RAT-10 | **Appel sortant** : seulement `GET <url>/api/all.json`, sans paramètre, sans cookie ni jeton, sans aucune donnée du référentiel. Mêmes garde-fous que F05 : https, aucune redirection, 10 s, 1 Mo, validation zod, **liste rejetée entière si un nom est invalide** (2 000 noms au plus). | `securite.md` |
| RG-RAT-11 | **Rôles** : rattacher (`rattacherTechnologie`) et créer sont réservés à l'architecte (Q7), contrôle dans le use case ; la recherche de produits est ouverte à tout rôle reconnu. | `architecture.md` |
| RG-RAT-12 | **Rattacher n'appelle rien** (Q5) : les dates arrivent à la prochaine synchronisation ou au bouton « Synchroniser ». La colonne « fin » de la carte affiche « à la prochaine synchro » tant qu'aucune version n'est synchronisée. | — |
| RG-RAT-13 | **Un seul produit** par technologie (Q8). Le serveur accepte encore une création sans produit ni « pas suivi » (import, assistant) : la technologie apparaît alors « non rattachée » ; seul le dialogue impose le choix (LLD N15-6). | — |

## Critères d'acceptation

- [x] Port `SourceCycleDeVie.listerProduits` ; adaptateurs HTTP, `aucun`, mémoire ; même suite de contrat ; tests sans réseau (client HTTP et horloge injectés)
- [x] Cache 24 h, lectures regroupées, liste « ancienne » servie après un échec, pas de nouvel essai avant 15 min
- [x] Double verrou : réglage désactivé (aucun appel), `CADRE_ENDOFLIFE=inactif` (`desactive`)
- [x] `creerTechnologie`, `modifierTechnologie` et `rattacherTechnologie` refusent un produit absent de la liste disponible ; mode libre : motif seul
- [x] Clé `suivi_endoflife: manuel` omise tant qu'elle est nulle, sans migration ; « non rattachée » calculé à la lecture
- [x] Proposition et « Vouliez-vous dire » rendus par le serveur (`GET /technologies/produits`)
- [x] Gestes venant du serveur (`gestes.rattacher`), aucun texte en dur, composants de moins de 250 lignes, données des tests front générées par le serveur
- [x] Conventions mises à jour (`typage.md`, `stockage.md`, `securite.md`, `architecture.md`, `front-nuxt.md`), sans ADR
- [ ] Dialogue et liste conformes à la maquette, vérifiés dans un navigateur (non fait : aucune vérification visuelle ; tests de composants seulement, pas de parcours Playwright ni de capture)
- [x] Compteur « n non rattachées » qui filtre le catalogue (`LigneCatalogue.rattachement`, filtre `non_rattachee`, bouton bascule) ; la carte affiche « liste lue le … · N produits » (`liste.lueLe`, `liste.nombre`) ; la liste n'est lue que s'il y a une technologie non rattachée (`liste.etat: non_lue`) ; `GET /technologies/produits` rend `retenu`, le produit normalisé que le front envoie

## Critères Étant donné / Quand / Alors

Liste de produits fictive (`nodejs`, `postgresql`, `apache-tomcat`, `redis`…).

- Étant donné le nom « Node.js », quand j'ouvre le dialogue « + Technologie », alors `nodejs` est proposé, vérifié.
- Étant donné la saisie « nodejsx », alors elle est inconnue, « Créer » reste désactivé et Cadre suggère « Vouliez-vous dire `nodejs` ? ».
- Étant donné un client qui envoie `produitEndoflife: nodejsx`, alors le serveur refuse `produit_inconnu_endoflife`.
- Étant donné « Pas suivi par endoflife.date », quand je crée, alors la technologie porte `suivi_endoflife: manuel` et apparaît « suivie à la main ».
- Étant donné TEC-013 sans produit ni choix, alors elle est « non rattachée » et la carte propose « Rattacher à `<proposition>` » ; un clic la rattache sans appel à endoflife.date ; « Annuler » la remet non rattachée.
- Étant donné endoflife.date injoignable sans liste connue, alors la proposition est « non vérifiée », la saisie est libre (motif seul) et aucun nouvel essai n'a lieu avant 15 minutes.
- Étant donné la synchronisation désactivée, alors aucun appel ne part et la saisie est libre.
- Étant donné un produit déjà posé et retiré de la liste, quand je modifie le nom de la technologie, alors la modification passe (RG-RAT-05).

## Impacts modèle et stockage (existant → cible)

- `Technologie` gagne `suiviEndoflife: 'manuel' | null` (nul par défaut). Fichier : clé `suivi_endoflife: manuel`, **omise tant qu'elle est nulle**. **Aucune migration**.
- « Non rattachée » : état calculé (`etatRattachement` : `rattachee | manuel | non_rattachee`), jamais stocké.
- Port `SourceCycleDeVie` : `listerProduits()` → `{ produits, lueLe, ancienne }` ou erreur. Cache dans l'adaptateur HTTP (mémoire du processus : un redémarrage coûte un appel).
- Note d'écriture : `rattacherTechnologie`.

## Maquette de référence

`maquette-rattachement-endoflife/index.html` : (a) dialogue « + Technologie » avec la recherche et la proposition ; (b) liste avec le signal « non rattachée » et le rattachement en un clic ; (c) mode sans synchronisation. Les noms de produits de la maquette sont indicatifs.

## Tests

- Domaine : état de rattachement, cohérence produit / manuel, distance d'édition, recherche, « Vouliez-vous dire », lecture de la liste (rejet entier).
- Adaptateur : `all.json` (ce qui part, liste invalide, trop longue), cache 24 h, lectures regroupées, échec puis 15 min, liste ancienne.
- Application : création, modification et rattachement (rôle, refus, mode libre, aucune écriture si rien ne change, RG-RAT-05), recherche, bloc de l'écran.
- Front : recherche (réponse périmée ignorée), dialogue, carte de rattachement (un clic, Annuler, mode libre).

## Questions ouvertes

Les questions 1 à 8 sont retenues avec leur proposition, **par défaut, à confirmer** ; la question 9 est **décidée** par le porteur.

1. **Technologies existantes sans produit** : elles restent « non rattachées », sans écriture automatique ; le signal les fait voir.
2. **Produit déjà posé mais absent de la liste** : laissé tel quel ; la synchronisation le signale déjà.
3. **Cache de la liste** : en mémoire pendant 24 h, sans fichier ; un redémarrage coûte un appel.
4. **Signal en mode sans synchronisation** : « non rattachée » reste affiché, en gris, sans bandeau d'alerte.
5. **Un clic sur « Rattacher à »** : aucun appel au clic ; les dates arrivent à la prochaine synchronisation ou au bouton « Synchroniser ».
6. **Recherche** : sur les noms courts de produits (`all.json` ne donne que ça) ; le nom saisi sert seulement à la proposition.
7. **Qui peut rattacher** : l'architecte seulement, comme `creerTechnologie`.
8. **Plusieurs produits pour une technologie** : non, un seul.
9. **Proposition « non vérifiée » en un clic** (question posée au porteur le 7 décembre 2026, sans réponse) : quand endoflife.date ne répond pas, la carte propose quand même « Rattacher à `<produit deviné>` (non vérifié) » en un clic. Une erreur n'est repérée qu'à la synchronisation suivante. **Décidée par le porteur le 7 décembre 2026 (« Oui on le garde ») : gardé.**
