# LLD — Deck de la porte B rédigé par l'assistant (court)

**Évolution de** : `docs/lld/L4-E10-F03.md` (dossier de porte). **Maquettes validées** (données fictives, charte neutre Cadre) : `/mnt/project-files/deck-gate-b/avec-recit-ia/` (01 à 07, slides fixes) et `…/avec-recit-ia/ajouts/` (A et B, slides libres). **Décisions du porteur (10 déc.)** : 7 slides fixes imposées ; autour, l'agent enrichit librement ; l'agent tourne sur Sonnet ; le code lui passe tout le contexte, il n'explore pas la base ; l'agent décrit, le service Python génère le pptx.

Ce qui n'est pas fait ici : aucun code. Les écarts entre les maquettes et le modèle actuel sont listés en fin de document (questions ouvertes).

## 1. Inventaire de l'existant

| Élément | Où | Ce qu'il fait aujourd'hui | Ce qui change |
| --- | --- | --- | --- |
| Commande `preparerDossierPorte` | `application/src/commandes/dossier-porte.ts` | Droits (architecte, porteur de l'initiative), version `dossier-porte-<INI>-<a\|b>-v<N>.pptx`, faits tirés de `lireValidation`, appel assistant, rendu, pièce jointe jamais remplacée | **Porte B** : bascule vers le deck (§ 3 à 6). **Porte A** : inchangée (pas de deck pour la porte A, décision porteur) |
| Faits et narration | `application/src/dossier/narration-porte.ts` | `FaitsDossierPorte` (porte, initiative, score, attendus, alertes, avis) ; 4 textes (`synthese`, `attendus`, `risques`, `recommandation`) ; mode dégradé | Gardé pour la porte A ; nouveau fichier pour la porte B |
| Usage assistant `dossier_porte` | `ports/assistant.ts`, niveau `simple` | Prompt `prompts/fr/dossier_porte.md` v1 | Gardé pour la porte A ; nouvel usage `deck_porte_b` |
| Rendu Python | `services/rendu-python/rendu/dossier_porte.py`, `modeles.py` (`DemandeDossierPorte`), route `POST /rendu/dossier-porte` | 7 diapositives en texte et tableaux simples | Gardé pour la porte A ; nouvelle route `POST /rendu/deck-porte-b` |
| Briques de slides par objet | `rendu/objets.py`, `tableau.py`, `graphiques.py`, `charte.py` | Cartes enjeux et OKR, tableau à pastilles, Gantt mensuel, tuiles, graphiques natifs | **Lues, jamais modifiées** par ce chantier (périmètre du fil « slides par objet ») |
| Lectures serveur | `requetes/validation.ts`, `enjeux-servis.ts`, `arbre-enjeux.ts`, `budget-initiative.ts`, `ecart-equipes.ts`, `lire-lots.ts`, `equipes.ts` | Chacune applique ses droits | Composées par un nouvel assembleur (§ 3) |
| Front | `components/validation/OngletValidation.vue` | Bouton « Préparer le dossier de porte {A\|B} » | Aucun changement d'écran : même bouton, le fichier produit pour la porte B est le deck |

## 2. Principe

```
bouton porte B ─▶ preparerDossierPorte ─▶ assemblerFaitsPorteB (droits du demandeur)
                                        ─▶ assistant `deck_porte_b` (Sonnet) : textes + slides libres, JSON
                                        ─▶ validation zod (refus si invalide) + contrôle des références
                                        ─▶ rendu-python `POST /rendu/deck-porte-b` (le code écrit le pptx)
                                        ─▶ pièce jointe versionnée (dossier-porte-<INI>-b-v<N>.pptx)
```

- Les **chiffres, noms, dates, états** viennent du serveur. L'assistant ne rédige que du texte et choisit quelles données mettre dans ses slides libres, **par référence** à des faits transmis, jamais en recopiant une valeur.
- C'est toujours le code qui écrit le fichier ; le modèle ne produit qu'un JSON validé.

## 3. Contrat de données élargi (`FaitsPorteB`)

Nouveau fichier `application/src/dossier/faits-porte-b.ts`. Chaque fait porte un **identifiant de référence** stable (`ref`, ex. `budget.t1`, `okr.KR-3`, `alerte.chevauchement_equipe`) et son **origine** (`validation`, `enjeux`, `okr`, `budget`, `equipe`, `roadmap`, `instance`, `avis`) : c'est l'étiquette bleue des maquettes A et B.

| Section | Source (lecture existante) | Contenu |
| --- | --- | --- |
| `garde` | `lireValidation` + initiative | id, titre, portefeuille, porte, instance, séance prévue, cycle, complexité, score, photographie (date, version) |
| `enjeux` | `enjeuxServis` + `arbre-enjeux` | enjeux opé servis (titre, porteur, lien `direct` / `via_gap`), leur enjeu stratégique ; gaps rattachés (titre, échéance) |
| `okr` | résultats clés des enjeux opé servis (`resultatsCles`, `progressionResultat`) | libellé, mode (`calcule` / `saisi` / `jalon`), départ, actuel, cible, unité, progression ; servi ou non par l'initiative |
| `budget` | `lectureMontants` (exercice courant) + `apercuEcartEquipes` | coût par trimestre et nature du chiffrage (fermé, macro), total ; enveloppe du portefeuille (fixée, arbitrée, dont l'initiative, consommée), disponible et voyant |
| `porteurs` | initiative (`sponsor`, `porteur`), avis DA, instance, équipe (`equipes`) | porteur IT, porteur métier (sponsor), architecte référent s'il est connu, design authority (date, avis, réserve), équipe principale (internes, externes, ETP, période), instance décisionnaire |
| `trajectoire` | `lireLotsInitiative` + dépendances | lots (titre, début, fin, phase), jalons (porte B, mise en production), dépendances, alertes de roadmap (dont chevauchement d'équipe avec une autre initiative) |
| `decision` | `lireValidation` | attendus (code, source déclaré / calculé, statut, note), alertes ouvertes (code, niveau), avis DA |

- **Droits** : l'assembleur appelle chaque lecture **avec l'utilisateur demandeur**. Une lecture refusée ne fait pas échouer le deck : la section est marquée `inaccessible` (sans aucune donnée) et la slide affiche « non accessible avec vos droits ». Rien d'une autre initiative n'est transmis au-delà de ce que le demandeur voit déjà (ex. pour un chevauchement : id et titre de l'autre initiative seulement s'il y a accès).
- **Bornes** (corps ≤ 64 Ko vers l'assistant et vers Python) : 10 enjeux opé, 20 résultats clés, 12 trimestres, 20 lots, 50 attendus, 50 alertes ; textes saisis (notes, réserves) coupés à 1 000 caractères.
- **Données délimitées** : les faits partent au modèle dans des blocs `<donnee nom="…">`, comme aujourd'hui ; les notes et titres saisis restent des données, jamais des instructions.

## 4. Sortie de l'assistant (`SortieDeckPorteB`)

Nouveau fichier `application/src/dossier/sortie-deck-porte-b.ts`, schéma zod **strict** (`z.strictObject`, aucun champ en plus), envoyé au modèle comme JSON Schema.

```ts
const Texte = z.string().trim().min(1).max(700)            // markdown simple : paragraphes, gras, puces
const Ref = z.string().regex(/^[a-z_]+(\.[A-Za-z0-9_-]+)*$/) // référence à un fait transmis

// Textes des 7 slides fixes : un cadre « rédigé par l'assistant » par entrée
const RecitFixe = z.strictObject({
  garde: Texte.nullable(),                 // accroche sous le titre (facultative)
  enjeux: Texte,                           // « Lecture »
  okr: Texte,                              // « À retenir »
  budget: Texte,                           // « Signal, pas contrainte »
  porteurs: Texte,                         // « Rôles »
  trajectoire: z.strictObject({ dependances: Texte, alertes: Texte }),
  decision: z.strictObject({
    issue: z.enum(['go', 'go_avec_reserves', 'ajourne', 'no_go']),  // proposée, jamais décidée
    titre: z.string().trim().min(1).max(140),
    conditions: z.array(z.string().trim().min(1).max(200)).max(5),
  }),
})

// Slides libres : schéma générique, pas de catalogue fermé
const Bloc = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('texte'), titre: z.string().max(60).nullable(), contenu: Texte }),
  z.strictObject({ type: z.literal('puces'), titre: z.string().max(60).nullable(), puces: z.array(z.string().min(1).max(200)).min(1).max(6) }),
  z.strictObject({ type: z.literal('citation'), ref: Ref }),                       // texte saisi copié par le code
  z.strictObject({ type: z.literal('faits'), titre: z.string().max(60).nullable(), lignes: z.array(z.strictObject({ libelle: z.string().min(1).max(80), ref: Ref })).min(1).max(8) }),
  z.strictObject({ type: z.literal('tableau'), refs: z.array(Ref).min(1).max(3) }),  // tableau transmis (ex. budget.trimestres)
  z.strictObject({ type: z.literal('graphique'), forme: z.enum(['barres', 'courbes', 'jauge']), refs: z.array(Ref).min(1).max(4) }),
])
const SlideLibre = z.strictObject({
  apres: z.enum(['garde', 'enjeux', 'okr', 'budget', 'porteurs', 'trajectoire', 'decision']),
  titre: z.string().trim().min(1).max(90),
  sousTitre: z.string().trim().max(140).nullable(),
  gauche: z.array(Bloc).min(1).max(3),
  droite: z.array(Bloc).max(3),
})

export const SortieDeckPorteB = z.strictObject({ recit: RecitFixe, libres: z.array(SlideLibre).max(PLAFOND_SLIDES_LIBRES) })
```

- **Valeurs par référence** : un bloc `faits`, `citation`, `tableau` ou `graphique` ne contient **aucun chiffre** : il cite des `ref`. Le code remplace chaque `ref` par la valeur et l'origine qu'il a lui-même transmises. Une `ref` inconnue ou d'un type incompatible (ex. un texte dans un graphique) rend la sortie **invalide**.
- **Refus** : sortie non JSON, hors schéma, ref inconnue, plafond dépassé → refusée **entière**, jamais « réparée » ; on passe au mode dégradé (§ 7) et le front le dit.
- **Contrôle des chiffres (Q3)** : le code extrait chaque nombre d'un texte rédigé (entiers, décimaux, %, k€, dates) et le cherche dans les valeurs transmises. Un nombre introuvable remplace **ce texte seul** par « À compléter » (le reste est gardé) ; le résultat de la commande liste les textes retirés (`textesRetires`), le front le dit.
- **Plafond** : `PLAFOND_SLIDES_LIBRES` = 3 (Q2 tranchée), constante du code, pas du prompt seul.
- Le modèle ne voit **pas** la mise en page : il ne choisit ni couleurs, ni positions, ni police.

## 5. Agent et prompt

- Nouvel usage `deck_porte_b` dans `USAGES_ASSISTANT`, niveau `orchestration` dans `NIVEAU_USAGE` (le niveau dont le modèle configuré est Sonnet). Le choix reste dans le code, jamais dans l'API ; la répartition de `docs/conventions/ia.md` et `niveaux-modele.test.ts` sont mis à jour en D2.
- Prompt `packages/adaptateurs/assistant/prompts/fr/deck_porte_b.md`, version 1, sur le modèle de `dossier_porte.md` : données délimitées ; n'utiliser que les faits fournis ; **ne jamais écrire un chiffre qui n'est pas dans les faits** ; le format du deck est décrit (7 slides fixes, leur rôle, le cadre de texte de chacune) ; une slide libre ne s'ajoute que si un fait mérite d'être mis en avant (point d'attention, focus sur un attendu, arbitrage à demander) ; la décision reste celle de l'instance ; réponse en JSON seul ; français.
- Un seul appel par préparation (pas d'exploration, pas d'outils). Trace habituelle du port `Assistant` (usage, objet, durée, jetons), sans contenu.

## 6. Rendu Python

Nouvelle route `POST /rendu/deck-porte-b`, modèle pydantic strict (`extra=forbid`) qui reprend `FaitsPorteB` (déjà résolus) + `recit` + `libres` **après résolution des références par le code TypeScript** : Python ne reçoit que des valeurs, il ne résout rien et n'a aucun accès au référentiel.

| Fichier | Action |
| --- | --- |
| `rendu/modeles_deck.py` | **créé** : `DemandeDeckPorteB` et ses blocs (bornes recopiées du § 3) |
| `rendu/deck_porte_b.py` | **créé** : les 7 slides fixes, d'après les PNG validés ; réutilise en lecture `charte`, `tableau`, `graphiques` et les fonctions de `objets.py` (cartes enjeux, Gantt) |
| `rendu/slide_libre.py` | **créé** : rendu générique d'une slide libre (deux colonnes, blocs empilés) |
| `rendu/libelles/deck_fr.py` | **créé** : libellés du deck, branchés dans `libelles/__init__.py` (une ligne) |
| `rendu/app.py` | **modifié** : une route ajoutée, rien d'autre |
| `tests/test_deck_porte_b.py` | **créé** |

**Marquage** : chaque texte rédigé est dans un cadre en pointillés violet avec l'étiquette « ✦ Rédigé par l'assistant · à valider » ; chaque slide libre porte en plus « ✦ Slide ajoutée par l'assistant · slide libre · à valider » ; pied de page « Cadre · Dossier de porte B · <INI> · <slide> ». En mode dégradé, les cadres portent « Mis en forme à partir des faits » et aucune slide libre n'est produite.

**Fichiers disjoints** du fil « Produire les slides par objet en Python » : ce chantier ne modifie ni `objets.py`, ni `modeles_objets.py`, ni `charte.py`, ni `tableau.py`, ni `graphiques.py`, ni `libelles/objets_fr.py`. Seuls points communs : une ligne dans `app.py` et une dans `libelles/__init__.py`, faites en fin d'étape et rebasées sur la branche commune.

## 7. Droits et sécurité

- Rôle : inchangé (`preparerDossierPorte` : architecte, porteur de l'initiative), vérifié dans le use case et sur l'objet.
- Chaque section est lue avec les droits du demandeur (§ 3) ; rien n'est assemblé « en administrateur ».
- Le modèle n'est jamais exposé directement : pas de route qui renvoie sa sortie brute ; seul le pptx est joint.
- Corps bornés vers l'assistant et vers Python ; pièce jointe hors racine web, extension `.pptx` de la liste blanche ; aucun contenu dans les traces.
- Données fictives seulement dans le dépôt, les tests et la maquette. Rien des PPTX client réels (ni contenu, ni gabarit).

## 8. Mode dégradé

| Cas | Résultat |
| --- | --- |
| Assistant inactif, quota, indisponible | Deck des 7 slides fixes avec les faits ; cadres « Mis en forme à partir des faits » ou « À compléter » ; décision : aucune issue proposée ; pas de slide libre. `degrade: true` |
| Sortie invalide (schéma, ref inconnue, plafond) | Idem mode dégradé, avec `motif: sortie_invalide` dans le résultat (le front l'affiche) ; trace du refus sans contenu |
| Section inaccessible (droits) | Slide présente, « non accessible avec vos droits » ; le reste du deck est produit |
| Service Python en échec | Erreur, rien n'est joint (comme aujourd'hui) |

## 9. Découpage en étapes

| Étape | Contenu | Fichiers | Agent |
| --- | --- | --- | --- |
| D1 | `FaitsPorteB` + assembleur avec droits + bornes + refs | `application/src/dossier/faits-porte-b.ts`, tests | dev-back (Sonnet) |
| D2 | `SortieDeckPorteB`, résolution des refs, usage `deck_porte_b`, prompt v1, bascule porte B dans `preparerDossierPorte`, mode dégradé | `application/src/dossier/sortie-deck-porte-b.ts`, `commandes/dossier-porte.ts`, `ports/assistant.ts`, `ports/rendu-documents.ts`, `adaptateurs/assistant/prompts/fr/deck_porte_b.md`, `prompts.ts`, `adaptateurs/rendu/src/index.ts`, rendu factice | dev-back (Sonnet) |
| D3 | Rendu Python des 7 slides fixes + slide libre générique + marquages | fichiers du § 6 | dev-back (Sonnet), en parallèle de D2 (fichiers disjoints) |
| D4 | Captures du deck sur le jeu fictif (INI-014), comparées aux PNG validés ; relecture Opus (droits, refus, bornes, tests) | — | relecture (Opus) |

**Tests ciblés** : application (assemblage, section inaccessible, refs inconnues refusées, plafond, dégradé, porte A inchangée), adaptateur (corps, bornes), pytest (7 slides, marquages, slide libre avec chaque type de bloc, entrées refusées), API (parcours, 400, 403).

## 10. Questions ouvertes (posées au porteur une à la fois)

- **Q1 — tranchée (10 déc.)** : V1 sans la colonne « Avec INI », sans contribution forte / moyenne / faible et sans enjeu principal. Le deck affiche actuel, cible, progression et lien (direct / via un gap). Les PNG 02 et 03 seront ajustés en conséquence au rendu.
- **Q2 — tranchée (10 déc.)** : 3 slides libres au plus (`PLAFOND_SLIDES_LIBRES = 3`).
- **Q3 — tranchée (10 déc.)** : un chiffre d'un texte rédigé absent des faits fait remplacer **ce texte seul** par « À compléter » ; le reste du récit et les slides libres sont gardés, le résultat le signale (`textesRetires`).
- **Q4 — tranchée (10 déc.)** : l'architecte référent est le rédacteur de la demande d'avis de la design authority ; sans demande, la carte est omise. **Pour plus tard** : un vrai champ « architecte référent » sur l'initiative, à poser lors d'une passe de validation après la clôture de ce chantier.

LLD close : les quatre questions sont tranchées.
