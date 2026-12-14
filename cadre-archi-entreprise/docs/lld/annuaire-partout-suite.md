# LLD · L'annuaire partout, suite : les noms qui restent en identifiants (TECH-E02-F09, suite)

**Statut** : proposée le 14 déc. 2026 (fil « Afficher les vrais noms via l'annuaire partout »). Complète `annuaire-partout.md` (A1-A3, B1-B3 codées le 12 déc.) sans en changer les choix.

Demande du porteur (14 déc.) : « lancer de manière transverse le lien avec l'annuaire partout où il y a des noms ».

## 1. Constat : parcours de toute la maquette

Parcours automatique de la maquette (branche `lot/catalogue-api`, 23 écrans, 22 fiches et tous leurs onglets) à la recherche d'identifiants de personne (`a.durand`, `u-lea`…) dans le texte affiché. Ce qui reste :

| # | Où | Ce qui s'affiche | Champ | Cause |
|---|---|---|---|---|
| 1 | Décisions (liste) et fiche décision | « Décideur c.bernard » | `Decision.decideur` | texte, jamais traduit |
| 2 | Fiche décision, Caractéristiques | « Validé par c.bernard » | `Decision.validePar` | le serveur rend le nom (`noms`), le bloc Caractéristiques ne le lit pas |
| 3 | Fiche décision, onglet Décisions (tâches) | « j.roux », « Karine Leroy k.leroy » | `TacheDecision.responsable` (texte), `creePar`, `cloturePar` | responsable en texte ; auteur affiché nom puis identifiant côte à côte |
| 4 | Non-conformités (liste) et fiche NC | « k.leroy » | `Nc.responsable` | personne désignée stockée en texte dans le jeu |
| 5 | Enjeux (arbre) et fiche enjeu | « l.petit · 2027 », « Porteur j.roux » | `Enjeu.porteur` | idem |
| 6 | Fiche instance | « Membres a.durand, c.bernard… » | `Instance.membres` | liste de textes |
| 7 | Fiche application, adéquation | « Saisi a.durand · 10/11/2026 », « Mise à jour par a.durand » | `par` de la notation | lecture sans `noms` |
| 8 | Fiche application, Historique | « Responsable métier l.petit → devient u-lea » | valeurs des champs personne dans l'historique | les valeurs avant/après ne passent pas par `noms` |

Non vus par le parcours (pas d'écran ouvert sans geste, ou dialogue), relevés dans le code : auteur des clichés d'exercice (`SnapshotsExercice`), auteur d'un import de transcription (`CarteTranscription`, `importePar`), mises en production (`inscritPar`, `decidePar`), bilan budgétaire (`par`), journal d'import (`auteur`), adhérences (`qualifiePar`), versions (`listerVersions`, `comparerVersions`), cartes du chat, exports xlsx et dossier de porte.

Deux défauts du jeu de la maquette s'ajoutent : `l.petit`, `j.roux`, `a.dubois` ne sont pas dans l'annuaire de la maquette, et les personnes désignées du jeu sont écrites en texte (`k.leroy`) au lieu de la forme annuaire (`{ annuaire: k.leroy }`). Sur ces données, même un écran branché montre l'identifiant.

## 2. Ce qu'on change

Rien de neuf dans la mécanique : les deux familles de la LLD d'origine, étendues.

### 2.1 Famille A (auteurs d'un geste) : noms partout

Toute lecture qui rend un auteur ajoute ses identifiants à `noms` (`nomsDes`), et le front l'affiche par `NomPersonne`. Reliquat : notation et adéquation (`par`, `demandeePar`, `validePar`), décision (`validePar` dans le bloc Caractéristiques, `creePar` et `cloturePar` des tâches : le nom seul, plus l'identifiant à côté), clichés, transcription, mises en production, bilan budgétaire, journal d'import, adhérences (`qualifiePar`), versions. L'historique rend aussi dans `noms` les identifiants présents dans les **valeurs** avant/après des champs personne (forme annuaire ou auteur).

La correspondance `sub → oid` (point d'audit ouvert) : `noter` est appelé aujourd'hui par le socle d'écriture des objets seulement. Il passe dans tous les gestes qui écrivent un auteur hors objet (notation, mises en production, bilan, import, transcription), pour que l'annuaire de production retrouve le nom.

### 2.2 Famille B (personnes désignées) : élargie

Passent en `PersonneDesignee` (annuaire ou texte libre, aucune migration, les textes restent valides ; les conventions `typage.md` et `stockage.md` sont mises à jour) :

- `Decision.decideur`, `TacheDecision.responsable` ;
- `Instance.membres` (liste : chaque membre est une personne désignée ; le front devient un choix multiple de `ChoixPersonne`) ;
- `Application.responsableMetier`, `Application.responsableIt` ;
- `Portefeuille.proprietaire` : **laissé en texte à l'étape N3** (c'est un champ du paramétrage `portefeuilles.yaml`, pas d'un objet : sa lecture, son écran de paramétrage et ses commandes n'ont pas de `noms` ; à reprendre dans un fil à part si le porteur le veut).

**Reste en texte** : `Initiative.sponsor`. Le Flash compare le sponsor aux **directions** déclarées du directeur hors DSI (`sponsorDansDirections`) : c'est une direction, pas une personne.

Lecture, recherche, écriture, import et assistant : comme B1-B3 (nom en clair pour trier, filtrer, exporter et pour l'assistant ; l'import et l'assistant écrivent du texte libre).

### 2.3 Jeu de la maquette

Les personnes citées par le jeu sont toutes dans l'annuaire de la maquette (ajout de `l.petit`, `j.roux`, `a.dubois` et des autres manquants, noms fictifs), et les personnes désignées du jeu sont écrites en forme annuaire. Les textes libres utiles à la démonstration (une direction, un nom externe) restent en texte.

### 2.4 Sécurité

Inchangée : seuls le nom et la direction sont rendus, seulement pour des identifiants présents dans une donnée que l'appelant a déjà le droit de lire ; annuaire absent ou en panne : l'identifiant reste affiché, jamais d'erreur. Pas de nouvelle route.

## 3. Découpage

| Étape | Contenu | Tests ciblés |
|---|---|---|
| N1 (fait) | jeu de la maquette : annuaire complété, personnes désignées en forme annuaire | jeu : toute personne citée est dans l'annuaire |
| N2 (fait) | famille A : `noms` dans les lectures du § 2.1, `noter` dans les gestes hors objet, valeurs de l'historique ; front `NomPersonne` sur ces écrans (dont Caractéristiques de la décision et tâches) | requêtes touchées : nom rendu, identifiant inconnu rendu tel quel ; composants touchés |
| N3 (fait, 14 déc.) | famille B élargie : domaine (5 champs), lecture (`noms`, `extrait`, `designees`), front (`ChoixPersonne`, choix multiple pour les membres), assistant et exports en clair | schémas (texte, objet), fiche et liste d'une décision, d'une instance, d'une application ; composant choix multiple |
| N4 | contrôle : nouveau parcours de toute la maquette, zéro identifiant affiché ; captures | le parcours lui-même |

Fichiers partagés avec d'autres fils (`chemins.ts`, `serveur.ts`, `commandes-assistant.ts`) : pas touchés (aucune route nouvelle ; l'assistant écrit déjà du texte, valide dans le nouveau schéma). Si une étape doit y toucher, le coordinateur est prévenu avant.

## 4. Question au porteur

Aucune bloquante : la demande « partout » tranche l'élargissement de la famille B, et le sponsor reste une direction (§ 2.2).

## 5. Contrôle N4 (14 déc.)

Nouveau parcours de la maquette (23 écrans, 74 fiches et leurs onglets) : **aucun identifiant de personne affiché**. Reliquats corrigés au contrôle : décideur posé par le code pour une clôture ou un snapshot acté (`designeeAuteur`, forme annuaire), décideur d'une porte proposée accepté en forme annuaire, responsables d'application du scénario, phrase « suivi par <identifiant> » retirée du corps des enjeux générés. Restent en texte : `Portefeuille.proprietaire`, `Initiative.sponsor` (direction), les créations par l'import et l'assistant. Captures : fichiers projet `annuaire-partout/`.
