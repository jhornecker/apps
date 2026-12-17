# LLD — Séance du comité de mise en production : fiche de passage, checklist client, verdict (UX-E37)

Règle du porteur (16 décembre 2026) : **le comité de mise en production n'est pas un comité de décision**. Une séance MEP liste les versions inscrites
depuis la fiche de l'initiative ; chaque version se déplie en **fiche de passage** : une checklist propre au client (Paramétrage), **jamais bloquante**,
modifiable en séance, puis un verdict. Références figées : `usabilite/seance-mep/seance-mep-v3.png` (séance) et
`usabilite/seance-mep/parametrage-checklist-mep.png` (Paramétrage). Ce document complète la LLD `mises-en-production.md` (UX-E16, close le
11 décembre) sans la contredire ailleurs : releases, documents, NC du comité et rôle « responsable de la production » restent tels quels.

Principe inchangé : **le serveur calcule** l'état de chaque point, les compteurs (« Checklist 8 sur 13 · 1 N/A »), les gestes permis ; le front affiche.
La checklist n'empêche jamais un verdict.

## 1. Inventaire (branche `lot/mobile-pwa`, c04c54ee)

| Sujet | Aujourd'hui | Où | Écart avec les PNG |
|---|---|---|---|
| Release | Embarquée dans l'initiative (`INI-001-R1`), `version`, `lot`, `prevue`, `reelle`, `commentaire`, `passages[]` | `domaine/src/mises-en-production.ts` | Pas d'heure de bascule (« 26/01/2027 · 21h ») |
| Passage | `seance`, `inscritPar/Le`, `decision` (`validee`, `rejetee`, `reportee`), `decidePar/Le`, `nc` | idem | Pas de checklist, pas de réserves, pas d'« acceptée sous réserve » |
| Séance du comité | Instance `comite_mep` ordinaire ; `demarrerSeance` la passe à `tenue` (`demarreeLe`) ; ordre du jour calculé depuis les passages | `objets/instance.ts`, `commandes/seances.ts`, `requetes/mises-en-production.ts` | Rien |
| Vue d'une séance | `GET /instances/:seance/production-releases` : releases, inscriptibles, gestes `inscrire` / `decider` | `routes-mep.ts`, `lireComiteMep` | Pas de fiche de passage ni de compteurs |
| Écran | `ComiteMep.vue` : tableau (version, initiative, prévue, documents, décision) + fenêtre `DialogueDecision` | `front/components/mep/` | Pas de dépliage, pas de checklist |
| Documents de gouvernance | Quatre liens fixes : `cadrage`, `hld`, `securite`, `conformite` ; la colonne « Pour » de la fiche dit à quoi ils servent | `DocumentsGouvernance` | Ni « PV de recette » ni « Plan de retour arrière » |
| Actions de séance | `instance.actions[]` (`libelle`, `responsable`, `echeance`, `statut` à faire / fait / abandonné), suivies après la clôture (`gererActionRevue`) | `objets/instance.ts`, `commandes/seances.ts` | Pas de lien à une release |
| NC du comité | `source: comite_mep`, `bloquante`, `release`, `motif` ; rejet ⇒ NC ; `ouvrirNcComite` sans release ; NC automatique « documents manquants » à la validation (RG-MEP-045) | `commandes/mises-en-production.ts` | « + Ouvrir une non-conformité » doit pouvoir viser la version dépliée |
| Droits | `deciderRelease`, `requalifierNc`, `ouvrirNcComite`, `leverNcComite` : architecte + responsable de la production (assoupli le 16 déc., droits à revoir plus tard) ; `demarrerSeance` : architecte | `securite/permissions.ts` | Rien de neuf à trancher ici sauf Q2 |
| Paramétrage | Un fichier YAML par sujet sous `parametrage/` (portefeuilles, enjeux, idéation, notation…), chacun derrière un port qui « ne lève jamais » à la lecture | `application/src/ports/parametrage-*.ts` | Pas de checklist MEP |

Rien n'est simulé côté maquette pour la fiche de passage aujourd'hui (la maquette de la séance MEP est en cours dans un autre fil). Ce que cette LLD
décrit remplacera ce que la maquette aura simulé ; chaque étape dit quoi retirer.

## 2. Modèle cible

### 2.1 Modèle de checklist du client (Paramétrage)

Nouveau fichier `parametrage/checklist-mep.yaml`, nouveau port `ParametrageChecklistMep` (`lire` ne lève jamais ; `ecrire` atomique, refuse d'écraser un
fichier invalide, comme `ParametrageIdees`). Absent ou invalide : le **modèle Cadre** (constante du domaine) s'applique, `source: 'defaut'`.

```ts
// domaine/src/checklist-mep.ts
RUBRIQUES_MEP = ['contenu', 'pret', 'risques', 'retour_arriere', 'exploitation'] // libellés dans locales/fr ; l'ordre d'affichage suit celui des points
QUI_REMPLIT = ['porteur', 'responsable_production', 'architecte']               // points manuels
SOURCES_CADRE = ['documents', 'aucune_nc_ouverte', 'autres_versions_meme_soir'] // points que Cadre coche seul

PointChecklist = z.strictObject({
  id: z.string().regex(/^[a-z0-9_]{1,40}$/),     // stable : les réponses d'un passage s'y réfèrent ; les points Cadre ont un id réservé (`cadre_…`)
  rubrique: z.enum(RUBRIQUES_MEP),
  libelle: z.string().trim().min(1).max(120),
  remplissage: z.discriminatedUnion('par', [
    z.strictObject({ par: z.literal('manuel'), qui: z.enum(QUI_REMPLIT) }),
    z.strictObject({ par: z.literal('cadre'), source: z.enum(SOURCES_CADRE), documents: z.array(TypeDocumentGouvernance).max(6).default([]) }),
  ]),
  actif: z.boolean().default(true),
})
ModeleChecklistMep = z.strictObject({ version: z.number().int().min(1), points: z.array(PointChecklist).max(40) })
```

- `MODELE_CADRE` : les onze points du PNG Paramétrage, dans cet ordre (dont « Supervision prête » inactif).
- Règles pures : ids uniques ; un point `cadre` ne se supprime pas (il se désactive : `point_cadre_non_supprimable`) ; `documents` non vide si et
  seulement si `source: 'documents'` ; au moins un point actif n'est **pas** exigé (une checklist vide est permise, elle n'empêche rien).
- `version` augmente à chaque écriture : un passage jugé garde la version qu'il a figée (2.3).
- Commandes : `modifierChecklistMep({ points })` (remplace la liste : ajout, modification, ordre par glisser, activation, retrait des points manuels) et
  `reinitialiserChecklistMep()` (« Repartir du modèle Cadre »). Les deux tracées dans l'historique du dépôt.

### 2.2 Documents de gouvernance : deux types de plus

`TYPES_DOCUMENT_GOUVERNANCE` gagne **`pv_recette`** et **`retour_arriere`** (champ omis tant que nul, comme les autres ; colonne « Pour : Mise en
production » de la fiche). `TYPES_DOCUMENT_MEP` (alerte et NC « documents manquants » de UX-E16) n'est **pas** élargi : ces deux documents ne comptent
que par la checklist, pour ne rien bloquer ni créer de nouvelle NC automatique (voir Q1).

### 2.3 Fiche de passage dans le passage

Le passage (dans la release, donc dans le fichier de l'initiative) gagne trois champs, omis tant que vides :

```ts
Passage += {
  reponses: z.array(ReponsePoint).max(60).default([]),   // ce que les personnes ont marqué, point par point
  ajouts: z.array(EntreeAjoutee).max(20).default([]),    // « + Ajouter une entrée » : ce passage seulement
  figee: ChecklistFigee.nullable().default(null),        // posée au verdict, jamais recalculée ensuite
}
EtatPoint = 'fait' | 'manque' | 'na'
ReponsePoint = { point: id, etat: EtatPoint, note: texte ≤ 200 (défaut ''), par: Personne, le: DateIso }
EntreeAjoutee = { id: `aj_${n}`, rubrique, libelle ≤ 120, etat: EtatPoint, par, le }
ChecklistFigee = { versionModele: number, lignes: LigneChecklist[] }   // l'affichage exact au moment du verdict
```

**Calcul d'une ligne** (fonction pure `ficheDePassage(modele, initiative, release, passage, contexte)`), dans l'ordre :

1. Une réponse existe pour le point : son `etat` l'emporte (« marqué en séance », auteur et date servis). Vaut aussi pour un point Cadre (le PNG montre
   ✓ / × / N/A sur « Recette validée »).
2. Sinon point `cadre` :
   - `documents` : **une ligne par document** listé (le point « Avis sécurité, formulaire de conformité » donne deux lignes, comme le PNG) ; `fait` si le
     lien existe sur l'initiative, sinon `manque` ; le lien `https` est servi pour l'affichage (« PV de recette ↗ »).
   - `aucune_nc_ouverte` : `fait` si aucune NC non levée ne `concerne` l'initiative (Q3), sinon `manque` avec le nombre et les ID.
   - `autres_versions_meme_soir` : état **`signal`** (« ! », jamais compté comme manque) s'il existe d'autres releases, toutes initiatives confondues,
     avec la même date `prevue` ; texte servi « 1 autre version le même soir : INI-002 v2.3 ». Sans autre version : `fait`. Lecture de l'index des
     initiatives, filtrée par les droits de lecture (une version que l'utilisateur ne voit pas est comptée sans être nommée).
3. Sinon point `manuel` : `manque` (rien n'est présumé fait).

Ligne servie : `{ cle, rubrique, libelle, etat: EtatPoint | 'signal', note, source: 'cadre' | 'manuel' | 'ajout', marqueEnSeance, lien?, par?, le? }`.
Compteurs servis : `faits`, `total` (lignes hors N/A et hors signal), `na` → « Checklist 8 sur 13 · 1 N/A ». Teinte : vert si `faits = total`, ambre
sinon (présentation).

**Figer** : au verdict, `figee` reçoit les lignes calculées et la version du modèle. Un passage jugé s'affiche depuis `figee` ; modifier le modèle ensuite
ne le change pas (note du PNG Paramétrage). Un passage non jugé suit toujours le modèle courant.

**Champs de la release lus par la checklist** : `heureBascule` (nouveau, `HH:MM` facultatif, même règle que `instance.heure`) s'ajoute à la release pour
« bascule prévue 26/01/2027 · 21h ». Les notes des points manuels (« Périmètre : commande en ligne, suivi de livraison ») sont les `note` des
réponses, saisies par le porteur avant la séance ou en séance (Q4).

### 2.4 Verdict

- `DECISIONS_COMITE` devient `['validee', 'validee_sous_reserve', 'reportee', 'rejetee']`. Les codes restent (aucune conversion) ; seuls les libellés
  changent : « Acceptée », « Acceptée sous réserve », « Reportée », « Rejetée ».
- `validee_sous_reserve` exige **au moins une réserve** (`reserve_obligatoire`) : `{ libelle ≤ 300, responsable: personneDesignee, echeance: DateIso }`.
  Chaque réserve devient une **action de la séance** (`instance.actions`, statut `a_faire`) qui gagne un champ facultatif `release: RelIniId | null`
  (omis si nul). Elle est donc suivie comme les autres actions de séance (passage à « fait » après la clôture, `gererActionRevue`), et l'onglet Mises en
  production de l'initiative les liste sous la release. Pas de second registre.
- `rejetee` : inchangé (NC obligatoire, bloquante ou non).
- **Verdict modifiable tant que la séance n'est pas close** (« tout se modifie en séance ») : `deciderRelease` accepte un passage déjà jugé de la
  séance en cours ; `figee` est recalculée ; les réserves retirées passent à `abandonne` (jamais supprimées) ; une NC née d'un rejet n'est pas
  supprimée si le verdict change, elle se lève par le geste habituel (trace conservée). Séance close : verdict figé (`etat_incompatible`).
- `état de la release` (calculé) gagne `validee_sous_reserve` ; `reelle` se renseigne après une acceptée ou une acceptée sous réserve.
- « + Ouvrir une non-conformité » : `ouvrirNcComite` gagne `release?: RelIniId` (la version dépliée), à tout moment de la séance, quel que soit le verdict.

### 2.5 Clôture d'une séance MEP

`cloreRevue` exige aujourd'hui une issue pour chaque ADR inscrit. Pour une séance `comite_mep` : les versions **sans verdict** passent
automatiquement à `reportee` à la clôture (tracé : `decidePar` = la personne qui clôt, note `reportee_a_la_cloture`), ce qui les rend inscriptibles
à la séance suivante. Rien ne bloque la clôture.

### 2.6 Commandes et routes (ajouts en fin de `routes-mep.ts`, sorties zod)

| Commande / route | Effet | Droits |
|---|---|---|
| `GET /instances/:seance/production-releases` (existante, enrichie) | Chaque release porte `fiche: { lignes, compteurs, reserves, versionModele, figee }` et `heureBascule` ; gestes `marquer`, `ajouterEntree` | tous |
| `GET /settings/production-checklist` | Modèle courant, `source`, `erreur` (code neutre), points Cadre repérés | tous |
| `POST /commandes/modifierChecklistMep`, `POST /commandes/reinitialiserChecklistMep` | 2.1 | Q2 (proposé : architecte, responsable de la production) |
| `POST /commandes/marquerPointPassage` `{ release, seance, point, etat: EtatPoint \| null, note? }` | Pose ou retire (`null`) une réponse sur le passage courant | voir 3 |
| `POST /commandes/ajouterEntreePassage` / `retirerEntreePassage` | Entrée « ajoutée en séance », ce passage seulement | voir 3 |
| `POST /commandes/deciderRelease` (existante) | Accepte `validee_sous_reserve` + `reserves[]` ; verdict modifiable séance non close ; fige la fiche | inchangé |
| `POST /commandes/ouvrirNcComite` (existante) | `release` facultative | inchangé |
| `POST /commandes/modifierRelease` (existante) | `heureBascule` | inchangé |

Règles des gestes sur la fiche : passage courant de la release dans cette séance ; séance ni `close` ; passage non figé **ou** séance en cours (le
verdict se refait). Écriture dans le seul fichier de l'initiative (une écriture, sous `enEcriture`), sauf le verdict sous réserve : actions de
l'instance d'abord, puis l'initiative ; si la seconde échoue, les actions ajoutées sont retirées dans le même verrou (même schéma que le rejet).

## 3. Droits et sécurité

- Marquer un point, ajouter une entrée :
  - **avant la séance** (séance `planifiee` ou `ordre_du_jour_valide`) : le porteur de l'initiative (ses initiatives seulement, `roleSurObjet`) pour
    les points `qui: porteur` et les entrées ; architecte et responsable de la production pour tous les points ;
  - **en séance** (`tenue`) : architecte, responsable de la production et animateur de la séance, pour tous les points (Q2).
- Le serveur calcule les gestes avec la même fonction que le contrôle ; refus 403 journalisés. La checklist ne protège rien : lire la séance reste
  ouvert à tous, mais les libellés des versions d'initiatives que l'utilisateur ne peut pas lire ne sont pas servis (2.3, point 2).
- Les liens de documents ne sont servis que s'ils sont `https` (règle existante), ouverts en `noopener noreferrer`.
- L'assistant ne marque rien et ne rend aucun verdict en V1 ; il lit les compteurs et les libellés (jamais les URL).
- Aucune donnée client dans le modèle Cadre ni dans les seeds.

## 4. Conversion des données

Aucune migration :

- `reponses`, `ajouts`, `figee`, `heureBascule`, `release` d'une action : défauts vides ou nuls, omis du fichier par `sansMepVide` (étendu) et par
  l'écriture de l'instance.
- `validee_sous_reserve`, `pv_recette`, `retour_arriere` : nouvelles valeurs d'énumération, n'invalident aucun fichier existant.
- **Passages déjà jugés avant ce lot** : `figee` nul. Ils s'affichent avec le modèle courant, mention « checklist non figée (passage antérieur) »,
  sans recalcul écrit. On ne réécrit pas l'historique.
- `parametrage/checklist-mep.yaml` absent : modèle Cadre. Le seed fictif (`seeds/referentiel`) reçoit le fichier du PNG et les deux passages du PNG
  séance (INI-001 v1.0 sous réserve, INI-002 v2.3 acceptée) pour que les captures restent identiques ; jeux hôpital et Lumenor : modèle Cadre seul.
- Fichiers écrits par la nouvelle version non relus par une ancienne (strictObject) : accepté, comme pour UX-E16.

## 5. Découpage en étapes

Un seul travail serveur à la fois ; tests ciblés (Vitest depuis `cadre-archi-entreprise/`) ; branche poussée sans PR, le coordinateur réunit.
**Fichiers hors périmètre** (fil mobile en cours) : Roadmap, Arbitrage, Écarts, `front/utils/menu.ts`. Ajouts en fin de bloc dans `permissions.ts`,
`routes-mep.ts`, `sorties.ts`.

| Étape | Contenu | Stories | Simulé restant |
|---|---|---|---|
| S1 | Domaine : `checklist-mep.ts` (schémas, `MODELE_CADRE`, règles), `Passage` étendu, `heureBascule`, `validee_sous_reserve`, deux types de documents, `release` sur `ActionRevue`, `ficheDePassage` pure ; tests du domaine | F01, F02, F03 | tout l'écran |
| S2 | Paramétrage : port + adaptateur fichiers, lecture, deux commandes, onglet « Comité de mise en production » du Paramétrage branché | F01 | fiche de passage |
| S3 | Fiche de passage : lecture enrichie, `marquerPointPassage`, entrées ajoutées, droits avant/en séance ; séance branchée (dépliage, ✓ / × / N/A) | F03, F04 | verdict sous réserve |
| S4 | Verdict : sous réserve + réserves en actions, verdict modifiable séance ouverte, fiche figée, NC sur la version, clôture qui reporte ; onglet de l'initiative | F05, F06 | aucun |
| S5 | Seed, captures 1440 / 390 comparées aux deux PNG, mentions « Simulé » retirées, test de concordance maquette ; relecture Opus (droits, écriture en deux fichiers, figeage, accessibilité du dépliage et des boutons d'état) | toutes | aucun |

## 6. Questions au porteur (une à la fois)

- **Q1 — NC automatique « documents manquants »** (RG-MEP-045, UX-E16) : **tranchée le 17 décembre 2026, retirée.** `deciderRelease` ne crée
  plus cette NC (ni ne met à jour sa description) ; les documents manquants se voient dans la checklist (×) et deviennent des réserves si besoin.
  Les NC « documents manquants » déjà ouvertes restent telles quelles (elles se lèvent par le geste habituel). L'alerte non bloquante
  `documents_gouvernance_manquants` de l'onglet et de la demande d'avis DA reste. Retrait fait à l'étape S4 (`traiterNcDecision`, tests associés).
- **Q2 — Qui coche en séance et qui règle le Paramétrage** : **tranchée le 17 décembre 2026, comité élargi** : en séance l'architecte, le
  responsable de la production et l'animateur ; avant la séance le porteur pour ses points (architecte et responsable de la production pour tous) ;
  Paramétrage (`modifierChecklistMep`, `reinitialiserChecklistMep`) : architecte et responsable de la production. Matrice du § 3 confirmée.
- **Q3 — « Aucune NC ouverte »** : **tranchée le 17 décembre 2026, toutes les NC** non levées qui `concerne` l'initiative, quelle que soit leur
  source (architecture, audit, comité). Le point reste non bloquant.
- **Q4 — Préparation par le porteur** : **tranchée le 17 décembre 2026, oui** : le porteur remplit ses points (avec une note courte) depuis
  l'onglet Mises en production de sa fiche dès l'inscription ; tout reste modifiable en séance. L'onglet affiche donc la fiche de passage du
  passage courant (même lecture, gestes servis), étape S3.

**LLD close le 17 décembre 2026** : les quatre questions sont tranchées. Développement (S1 à S5, Sonnet ; relecture finale Opus) après le feu vert
du coordinateur, un seul travail serveur à la fois.

Choix pris sans question (réversibles) : codes de verdict gardés (`validee` = « Acceptée ») ; réserves = actions de la séance ; verdict modifiable
jusqu'à la clôture ; versions sans verdict reportées à la clôture ; un point « documents » donne une ligne par document.
