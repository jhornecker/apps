# LLD — Charger un jeu de données (serveur)

**Écran** : Paramétrage > Général, carte « Charger un jeu de données », maquette validée par le porteur (PNG `export-chargement/01` à `03` du dossier projet, captures `captures-maquette/`), composant `packages/front/app/components/parametrage/ChargerJeuDonnees.vue`, client `app/api/parametrage.ts` (`analyserJeuDonnees`, `chargerJeuDonnees`), types `app/api/parametrage.types.ts` (`ApercuJeuDonneesApi`, `ResultatChargementJeuApi`). Simulation actuelle : `packages/maquette/src/chargement-jeu.ts` et `serveur.ts`. **Date** : 13 décembre 2026.

**Modèle** : l'export complet (LLD `L4-E06-F01.md`) : même port d'export, même verrou, même livraison en base64. Le chargement en est l'inverse.

**Changements de contrat (à faire en séquence, lot 1)** :
- **Schéma partagé modifié** : `Manifeste` (domaine `export.ts`) gagne `versionModele`, facultatif à la lecture, toujours écrit par l'export (§ 3). Additif : un export d'avant reste lisible.
- **Port partagé modifié** : `TraceExport.nature` (`ports/journal-export.ts`) gagne `avant_chargement`.
- **Nouveaux ports** : `LecteurArchive`, `RemplacementReferentiel`, `JournalChargement`, `CacheReferentiel` (§ 6). **Nouveau code d'erreur** : `chargement_refuse` (avec `raison`) et `referentiel_en_chargement`.
- Aucun schéma de type d'objet n'est modifié. Aucune migration de données.

Données : tous les noms et effectifs cités sont fictifs.

## 1. Objectif

L'architecte remplace **tout** le référentiel par le contenu d'un zip (un export Cadre ou un jeu de démonstration). Il voit d'abord un aperçu sans effet. Ensuite, le serveur valide tout, exporte l'existant, échange les dossiers sous le verrou d'écriture et reconstruit l'index. Pas de fusion. En cas d'échec, le référentiel d'avant est rétabli.

## 2. Couches touchées

| Couche | Fichier | Action |
| --- | --- | --- |
| domaine | `src/chargement.ts` | **créé** : limites, classement des chemins, contrôle du manifeste, compatibilité de version, aperçu, nom de la sauvegarde (fonctions pures, schémas zod) |
| domaine | `src/export.ts` | **modifié** : `VERSION_MODELE`, `Manifeste.versionModele`, `ManifesteLu` |
| domaine | `src/erreur.ts`, `src/index.ts` | **modifiés** : `chargement_refuse`, `referentiel_en_chargement` ; export du module |
| application | `ports/lecteur-archive.ts`, `ports/remplacement-referentiel.ts`, `ports/journal-chargement.ts`, `ports/cache-referentiel.ts` | **créés** |
| application | `ports/journal-export.ts` | **modifié** : nature `avant_chargement` |
| application | `commandes/jeu-donnees/analyse.ts` | **créé** : analyse commune aux deux use cases (non exportée par l'API) |
| application | `commandes/jeu-donnees/analyser-jeu-donnees.ts`, `charger-jeu-donnees.ts` | **créés** ; `chargementEnCours()` exporté |
| application | `memoire/remplacement-referentiel-memoire.ts`, `memoire/journal-chargement-memoire.ts` | **créés** (tests et maquette) |
| application | `securite/permissions.ts`, `composition.ts`, `deps-application.ts`, `index.ts` | **modifiés** : actions `analyserJeuDonnees`, `chargerJeuDonnees` (architecte), dépendances facultatives |
| adaptateurs | `archives/` (nouveau paquet `@cadre/adaptateur-archives`) : `src/lecteur-zip.ts`, `src/index.ts`, `package.json` | **créé** : `LecteurArchiveZip` (TypeScript + `fflate`, **sans `node:`**, utilisable par la maquette dans le navigateur) |
| adaptateurs | `fichiers/src/remplacement-referentiel.ts`, `fichiers/src/reprise-chargement.ts` | **créés** : préparation, échange de dossiers, retour arrière, reprise au démarrage |
| adaptateurs | `fichiers/src/export-referentiel.ts` | **modifié** : écrit `version_modele` dans le manifeste |
| adaptateurs | `fichiers/src/parametrage-{enjeux,idees,perimetres,portefeuilles}.ts`, `observateur.ts` | **modifiés** : `vider()` (port `CacheReferentiel`) ; `_chargements/` ignoré |
| api | `routes-administration.ts`, `sorties.ts`, `erreurs.ts`, `serveur.ts`, `main.ts`, `configuration.ts` | **modifiés** : deux routes, sorties, statuts, garde `referentiel_en_chargement`, composition, reprise au démarrage, `CADRE_CHARGEMENT` (si Q2 retenue) |
| maquette | `src/serveur.ts`, `src/composition.ts`, `src/scenario-chargement.ts`, `tests/concordance.test.ts` ; `src/chargement-jeu.ts` et `tests/chargement-jeu.test.ts` | routes manuelles retirées, adaptateurs branchés, scénario rejoué ; simulation **supprimée** |
| front | `components/parametrage/ChargerJeuDonnees.vue`, `locales/fr/erreur.json`, `locales/fr/parametrage.json` (clés `chargement.*`) | **modifiés** (lot front, § 11) : traduction par `raison` |
| outillage | `.dependency-cruiser.cjs` | règle `adaptateurs-isoles` appliquée au nouveau paquet ; `archives` interdit d'importer `node:` |

## 3. Types (domaine, `chargement.ts` et `export.ts`)

```ts
// export.ts : version du modèle de données = nombre d'étapes de migration connues (égalité vérifiée par un test de l'adaptateur fichiers)
export const VERSION_MODELE = 14   // valeur indicative : ETAPES_MIGRATION.length au moment du lot
export const Manifeste = z.object({ /* inchangé */ ..., versionModele: z.number().int().min(0) })
/** Lecture d'un manifeste importé : versions ouvertes (le contrôle de compatibilité est une règle, § 4), `versionModele` absent pour un export d'avant. */
export const ManifesteLu = Manifeste.extend({ versionFormat: z.number().int().min(1), versionModele: z.number().int().min(0).nullable().default(null) })
export type ManifesteLu = z.infer<typeof ManifesteLu>

// chargement.ts
export const LIMITES_CHARGEMENT = {
  octetsArchive: 48 * 1024 * 1024,        // zip reçu (Q3)
  octetsDecompresses: 256 * 1024 * 1024,  // = plafond de l'export
  octetsParFichier: 32 * 1024 * 1024,
  entrees: 50_000,
  ratioCompression: 200,                   // par entrée : taille décompressée / compressée
  dureeAvantEchangeMs: 120_000,
} as const

export const RAISONS_CHARGEMENT_REFUSE = [
  'indisponible', 'en_cours', 'trop_gros', 'archive_invalide', 'archive_dangereuse',
  'manifeste_absent', 'manifeste_invalide', 'version_plus_recente', 'migration_impossible',
  'jeu_invalide', 'sauvegarde_impossible', 'delai', 'echec_remplacement',
] as const
export const RaisonChargementRefuse = z.enum(RAISONS_CHARGEMENT_REFUSE)

/** Motif de rejet d'un fichier (nombre par motif au journal, jamais le nom du fichier). */
export const CODES_REJET = [
  'hors_liste', 'objet_invalide', 'id_incoherent', 'doublon', 'cliche_invalide',
  'parametrage_invalide', 'piece_refusee', 'hors_manifeste', 'absent_du_fichier', 'empreinte',
] as const
export const CodeRejet = z.enum(CODES_REJET)
export const RejetsJeu = z.record(CodeRejet, z.number().int().min(0))

/** Nom affiché du zip : écho seulement, jamais un chemin. */
export const NomJeu = z.string().trim().min(5).max(200).regex(/^[^\u0000-\u001f\u007f/\\]+\.zip$/i)

/** Ce que devient un chemin du zip (après retrait de la racine). */
export const GENRES_CHEMIN_JEU = ['objet', 'cliche', 'historique', 'corbeille', 'piece', 'parametrage', 'ideation', 'ignore', 'refuse'] as const
export const GenreCheminJeu = z.enum(GENRES_CHEMIN_JEU)

/** Paramétrage métier chargé depuis le zip ; tout autre fichier de `parametrage/` est ignoré et celui du serveur conservé (Q1). */
export const PARAMETRAGE_CHARGE = ['parametrage/portefeuilles.yaml', 'parametrage/notation.yaml', 'parametrage/enjeux.yaml', 'parametrage/ideation.yaml'] as const

export const TYPES_APERCU_CHARGEMENT = ['application', 'initiative', 'enjeu', 'capacite', 'gap'] as const  // lignes de la maquette validée

export const LigneApercuChargement = z.strictObject({ type: z.enum(TYPES_APERCU_CHARGEMENT), avant: entier, apres: entier })
export const ApercuChargement = z.strictObject({
  nom: NomJeu, taille: entier, valide: z.boolean(),
  totalAvant: entier, totalApres: entier, rejetes: entier,
  lignes: z.array(LigneApercuChargement),
})   // = ApercuJeuDonneesApi du front
export type ApercuChargement = z.infer<typeof ApercuChargement>
```

`entier` = `z.number().int().min(0)`. Les comptes par catégorie réutilisent `CategorieExport` et `compterObjets` (`export.ts`). Erreur (`erreur.ts`, union existante) : `{ code: 'chargement_refuse'; raison: RaisonChargementRefuse; rejetes?: number }` et `{ code: 'referentiel_en_chargement' }`.

## 4. Règles de gestion (domaine, fonctions pures)

| Règle | Fonction | Contenu |
| --- | --- | --- |
| RG-CHG-01 Nom d'entrée sûr | `nomEntreeSur(nom)` | Refuse (archive entière, `archive_dangereuse`) : chemin absolu, lettre de lecteur, antislash, segment `..` ou `.` , caractère de contrôle ou NUL, nom vide, plus de 400 caractères ou 7 niveaux. |
| RG-CHG-02 Racine | `retirerRacine(chemins)` | Accepte une racine unique commune (`cadre-export-AAAA-MM-JJ/`, `referentiel/`…) ou aucune ; deux racines distinctes : `archive_invalide`. |
| RG-CHG-03 Classement | `classerCheminJeu(chemin) → GenreCheminJeu` | `<dossier de type>/<ID>.md` → `objet` ; `cliches/<CLI>.md` → `cliche` ; `_historique/**`, `_corbeille/**` → par nom seulement ; `documents/<ID>/<fichier>` → `piece` (ID au motif du type, extension de la liste blanche de `securite.md`) ; `PARAMETRAGE_CHARGE` → `parametrage` ; `ideation/reactions.json` → `ideation` ; `manifeste.yaml`, `LISEZMOI.md`, fichiers et dossiers cachés, `__MACOSX/`, autres fichiers de `parametrage/` (dont `FICHIERS_NON_EXPORTES`) → `ignore` ; tout le reste → `refuse` (rejet `hors_liste`). S'appuie sur `cheminExportValide`. |
| RG-CHG-04 Doublons | `doublons(chemins)` | Deux chemins égaux sans casse ni normalisation Unicode (NFC) : `doublon` (protège un système de fichiers insensible à la casse). |
| RG-CHG-05 Compatibilité | `compatibilite(manifeste) → 'identique' \| 'a_migrer' \| 'version_plus_recente'` | `versionFormat > VERSION_FORMAT_EXPORT` ou `versionModele > VERSION_MODELE` : refus `version_plus_recente`. `versionModele` absent ou inférieur : `a_migrer` (§ 7.2). |
| RG-CHG-06 Concordance du manifeste | `controlerManifeste(manifeste, empreintes)` | Chaque fichier retenu figure au manifeste avec la même taille et le même SHA-256 (`hors_manifeste`, `empreinte`) ; chaque fichier du manifeste est présent (`absent_du_fichier`) ; `objets` égaux au recompte (`compterObjets`) sinon `manifeste_invalide`. Les fichiers `ignore` n'entrent pas dans le contrôle. |
| RG-CHG-07 Validité | `jeuValide(rejets, totalApres)` | Valide si **aucun rejet** et au moins un objet. Un seul rejet bloque le chargement (tout ou rien). |
| RG-CHG-08 Aperçu | `apercuChargement({ nom, taille, avant, apres, rejets })` | Lignes de `TYPES_APERCU_CHARGEMENT`, totaux sur toutes les catégories (clichés compris), `rejetes` = somme des rejets. |
| RG-CHG-09 Sauvegarde | `nomSauvegardeAvantChargement(date)` | `cadre-export-AAAA-MM-JJ-avant-chargement.zip` (PNG 02). |

Les liens vers un objet absent du jeu **ne sont pas** des rejets : un export réel peut en contenir (objets passés à la corbeille), et tout export de la version courante doit se recharger sans rejet (test d'aller-retour, § 10). Leur nombre va au journal.

## 5. Use cases

Garde commune, en première ligne : `autoriser(deps, '<action>')`, **architecte seul** ; un refus est journalisé par `autoriser`, rien n'est lu. Puis : port absent → `chargement_refuse/indisponible` ; chargement en cours (drapeau de processus, comme l'export) → `en_cours`.

**Analyse commune** (`analyse.ts`, interne) : `analyser(deps, octets, nom) → Result<AnalyseJeu, ErreurCommande>`.
1. `octets.length > octetsArchive` → `trop_gros`.
2. `lecteurArchive.lire(octets, LIMITES_CHARGEMENT)` → refus traduits (`archive_invalide`, `archive_dangereuse`, `trop_gros`).
3. Domaine : racine, classement, doublons.
4. `remplacement.preparer(fichiers retenus)` : l'adaptateur lit le manifeste et valide chaque fichier par les schémas du domaine (§ 7.2) ; rend `manifeste` (brut converti en camelCase, ou `null`), rejets par code, comptes après.
5. Domaine : `ManifesteLu.safeParse` (`manifeste_absent`, `manifeste_invalide`), `compatibilite`, `controlerManifeste`.
6. `remplacement.inventaire()` : comptes actuels. Retour : aperçu, jeu préparé (opaque), empreinte SHA-256 de l'archive, rejets par code.

**`analyserJeuDonnees`** — entrée `{ nom: NomJeu, octets: Uint8Array }` ; sortie `Result<ApercuChargement, ErreurCommande>` ; ports : `LecteurArchive`, `RemplacementReferentiel`, `JournalChargement`, `Horloge`. **N'écrit rien** (le dossier de préparation, s'il est utilisé, est supprimé avant le retour). Un jeu avec rejets rend `200` et `valide: false` (le front affiche `chargement.invalide`). Journal `analyse`.

**`chargerJeuDonnees`** — entrée `{ nom, octets, sauvegarde: boolean }` ; sortie `Result<{ charges: number; supprimes: number; sauvegarde: ResultatExportReferentiel | null }, ErreurCommande>` ; ports : ceux de l'analyse, plus `ExportReferentiel`, `JournalExport`, `DepotObjets`, `Index`, `CacheReferentiel[]`.
1. Garde, puis **analyse complète refaite** : rien n'est repris de l'étape 1 (le client renvoie le zip). Jeu invalide → `jeu_invalide` (avec `rejetes`).
2. `sauvegarde` vrai et port d'export absent → `sauvegarde_impossible` (on ne détruit jamais sans la sauvegarde demandée).
3. Drapeau `enCours`, puis `enEcriture(async () => { … })` :
   a. si `sauvegarde` : `exportReferentiel.instantane()` puis `archiver()` **sous le verrou et avant toute écriture** ; volume → `sauvegarde_impossible` ; `journalExport.exporte({ nature: 'avant_chargement', … })` ;
   b. délai écoulé depuis le début > `dureeAvantEchangeMs` → `delai`, rien n'est écrit ;
   c. `remplacement.echanger(jeu, { instant, utilisateur })` → `Echange` ; échec → l'adaptateur a déjà rétabli l'ancien → `echec_remplacement` ;
   d. `index.reconstruire(objets de depot.lister pour chaque type)` ; échec → `echange.annuler()`, puis index reconstruit sur l'ancien, `echec_remplacement` ;
   e. `echange.confirmer()` (garde la version remplacée, purge la précédente, § 7.2) ; `caches.forEach(c => c.vider())`.
4. Hors verrou : `journalChargement.charge(…)`. Retour : `charges` = total après, `supprimes` = total avant, la sauvegarde.

Erreurs métier possibles : `non_autorise`, `chargement_refuse` (toutes raisons), `validation` (entrée). Une panne technique imprévue lève, après le retour arrière de l'adaptateur.

`chargementEnCours(): boolean` est exporté par l'application pour la garde de l'API (§ 8).

## 6. Ports (application)

```ts
// ports/lecteur-archive.ts
export type FichierArchive = { readonly chemin: string; readonly contenu: Uint8Array; readonly sha256: string }
export type ArchiveLue = { readonly fichiers: readonly FichierArchive[]; readonly octetsDecompresses: number }
export type RefusArchive = { readonly code: 'archive_invalide' | 'archive_dangereuse' | 'trop_gros' }
export interface LecteurArchive {
  /** Lit un zip entièrement en mémoire, sous plafonds ; aucun accès disque. Les chemins rendus sont ceux du zip, déjà vérifiés par `nomEntreeSur`. */
  lire(octets: Uint8Array, limites: typeof LIMITES_CHARGEMENT): Promise<Result<ArchiveLue, RefusArchive>>
}

// ports/remplacement-referentiel.ts
export type JeuPrepare = { readonly __marque: 'JeuPrepare' }   // opaque : seul l'adaptateur qui l'a produit sait l'échanger
export type Preparation = {
  readonly jeu: JeuPrepare
  readonly manifeste: unknown | null            // en-tête YAML converti, validé par le use case (ManifesteLu)
  readonly apres: Readonly<Record<CategorieExport, number>>
  readonly rejets: Readonly<Partial<Record<CodeRejet, number>>>
  readonly liensSansCible: number
  readonly migration: 'aucune' | 'faite'
}
export interface Echange { confirmer(): Promise<void>; annuler(): Promise<void> }
export interface RemplacementReferentiel {
  inventaire(): Promise<Readonly<Record<CategorieExport, number>>>
  preparer(fichiers: readonly FichierArchive[], compatibilite: 'identique' | 'a_migrer'): Promise<Result<Preparation, { code: 'migration_impossible' }>>
  echanger(jeu: JeuPrepare, meta: { readonly instant: Instant; readonly utilisateur: string }): Promise<Result<Echange, { code: 'echec_remplacement' }>>
  /** Abandonne une préparation non échangée (analyse seule, refus) : supprime le dossier de préparation. */
  abandonner(jeu: JeuPrepare): Promise<void>
}

// ports/journal-chargement.ts
export type TraceChargement = {
  readonly etape: 'analyse' | 'charge' | 'refus'
  readonly utilisateur: string; readonly instant: Instant
  readonly octets: number; readonly sha256: string
  readonly avant: Readonly<Record<CategorieExport, number>> | null
  readonly apres: Readonly<Record<CategorieExport, number>> | null
  readonly rejets: Readonly<Partial<Record<CodeRejet, number>>>
  readonly raison: RaisonChargementRefuse | null
  readonly sauvegarde: boolean; readonly dureeMs: number
}
export interface JournalChargement { trace(t: TraceChargement): void }

// ports/cache-referentiel.ts
export interface CacheReferentiel { vider(): void }
```

Le compte « avant » vient de l'inventaire disque (les clichés ne sont pas indexés), pas de l'index.

## 7. Adaptateurs

### 7.1 `LecteurArchiveZip` (`adaptateurs/archives`)

- Lit **l'annuaire central** (fin d'archive, pas de ZIP64 : refus `archive_invalide`), puis chaque entrée par son en-tête local : le nom, la méthode et les tailles des deux en-têtes doivent concorder (protège des archives ambiguës).
- Refus `archive_dangereuse` : nom refusé par `nomEntreeSur` ; **lien symbolique** (attributs externes Unix `S_IFLNK`) ou tout type autre que fichier et dossier ; entrée chiffrée (bit 0) ; méthode autre que 0 (stockée) ou 8 (deflate).
- Refus `trop_gros` : plus de `entrees` entrées ; somme des tailles **déclarées** au-delà du plafond, vérifiée **avant toute décompression** ; puis, pendant la décompression en flux (`Inflate` de `fflate`, comme `adaptateurs/documents/src/zip.ts`), arrêt dès que l'entrée dépasse sa taille déclarée, `octetsParFichier`, le ratio ou le total (bombe de décompression). Refus par drapeau, jamais d'exception dans un rappel de `fflate`.
- CRC-32 vérifié par entrée ; SHA-256 par WebCrypto (`crypto.subtle`, disponible dans Node et le navigateur).
- Les entrées de dossier sont ignorées. Aucun accès disque, aucun `node:` (règle depcruise).

### 7.2 `RemplacementReferentielFichiers` (`adaptateurs/fichiers`)

**Préparer** (aucune écriture dans le référentiel en service) :
- Manifeste : `yaml` en `schema: 'core'` (alias plafonnés par défaut), `versCamelCase`.
- Objets : `analyser` de `format.ts` (même lecture que le dépôt, lecture tolérante comprise) ; l'ID et le type lus doivent égaler le nom du fichier et le dossier (`id_incoherent`) ; échec → `objet_invalide`. Clichés : schéma `Cliche` (`cliche_invalide`). Paramétrage chargé : schéma de chaque fichier (`ParametragePortefeuilles`, seuils de notation, enjeux, idéation ; `parametrage_invalide`). `ideation/reactions.json` : `ReactionsIdees`. Historique, corbeille, pièces : nom et taille seulement (une version archivée peut suivre un ancien modèle).
- Écrit le jeu dans `<racine>/_chargements/<instant>/nouveau/` (même système de fichiers, donc `rename` atomique), fichiers en création exclusive (`wx`), mode 0640, chaque chemin passé par `sousRacine`. Le dossier `parametrage/` préparé = fichiers chargés + **copie des fichiers conservés du serveur** (tout ce qui n'est pas dans `PARAMETRAGE_CHARGE`).
- `a_migrer` : la migration existante (`ETAPES_MIGRATION`, code de `pnpm migrer`) est jouée **sur le dossier de préparation** ; une étape en `erreur` → `migration_impossible` ; les `a_saisir` sont comptés au journal. Puis les objets sont revalidés.

**Échanger** (sous le verrou, appelé par le use case) :
- Journal d'intention `_chargements/<instant>/etat.json` (`prepare` → `echange` → `confirme` | `annule`), écrit atomiquement.
- Pour chaque dossier de `DOSSIERS_ARCHIVE` : `rename(racine/D → ancien/D)` s'il existe, puis `rename(nouveau/D → racine/D)` s'il existe. Chaque `rename` fait est empilé ; à la première erreur, la pile est défaite dans l'ordre inverse, état `annule`.
- On n'échange **que** les dossiers de la liste blanche : ni la racine (souvent un point de montage), ni l'index, ni `_migrations/`, ni les conversations, traces ou zone de préparation, ni aucun autre fichier de la racine.
- `confirmer()` : état `confirme`, suppression du `_chargements/` précédent (on garde **le dernier** référentiel remplacé sur le serveur, en plus du zip rendu). `annuler()` : défait la pile.
- `_chargements/` n'est ni exporté (hors `DOSSIERS_ARCHIVE`), ni indexé, ni observé.

**Reprise au démarrage** (`reprise-chargement.ts`, appelée par `main.ts` **avant** la reconstruction de l'index) : un `etat.json` en `prepare` → dossier supprimé ; en `echange` (arrêt brutal pendant l'échange) → retour à l'ancien, état `annule`, journal `chargement_repris`.

**Inventaire** : parcours des dossiers de type et de `cliches/` (comptes `compterObjets`), sans lecture de contenu.

**Mémoire** (`RemplacementReferentielMemoire`, application) : même contrat sur `DepotObjetsMemoire` et le paramétrage en mémoire ; la fonction de lecture d'un `.md` est **injectée** par la composition (la maquette lui passe `analyser` de `format.ts`, sans `node:`). Elle sert aux tests de use case et à la maquette.

**Caches vidés après chargement** : index SQLite (reconstruit, recherche FTS5 comprise), « dernier paramétrage valide » des adaptateurs `parametrage-enjeux`, `parametrage-idees`, `parametrage-perimetres`, `parametrage-portefeuilles`. Le cache endoflife.date et les noms de l'annuaire ne dépendent pas du référentiel : inchangés.

## 8. API

| Route | Entrée (corps strict) | Sortie | Rôle | Débit, taille |
| --- | --- | --- | --- | --- |
| `POST /commandes/analyserJeuDonnees` | `{ nom: NomJeu, contenuBase64: Base64Zip }` | `SortieApercuJeuDonnees` = `ApercuChargement` | architecte (use case) | `limiteStricte(10, 60 000)`, `bodyLimit` 66 Mio |
| `POST /commandes/chargerJeuDonnees` | `{ nom, contenuBase64, sauvegarde: z.boolean() }` | `SortieChargementJeu` = `{ charges, supprimes, sauvegarde: SortieExportReferentiel.optional() }` | architecte (use case) | `limiteStricte(2, 60 000)`, `bodyLimit` 66 Mio |

- `Base64Zip` : `z.string().max(⌈48 Mio × 4/3⌉ + 4).regex(/^[A-Za-z0-9+/]*={0,2}$/)`, longueur multiple de 4 ; décodé dans la route (`Buffer.from`), le use case reçoit des octets. La sauvegarde est rendue comme l'export (`nom`, `type: ZIP`, base64, taille, `genereLe`, `totalObjets`, `fichiers`, `ignores`).
- **CSRF** : écritures `POST commandes/…` du BFF (jeton anti-CSRF + `SameSite`), comme l'export. L'analyse passe aussi par `commandes/` (corps volumineux) ; elle n'écrit rien.
- **Garde `referentiel_en_chargement`** (`serveur.ts`, hook après l'authentification) : tant que `chargementEnCours()`, toute route autre que `GET /moi` rend `503 referentiel_en_chargement`. Les écritures en file sur le verrou ne s'exécutent donc pas sur un référentiel qu'elles n'ont pas lu.
- **BFF** : la limite de corps et le délai du proxy doivent accepter ces deux routes (66 Mio, 180 s) ; à vérifier dans `packages/front/server/` (§ 11, lot 3).
- Statuts (`erreurs.ts`) :

| `chargement_refuse.raison` | HTTP | Clé front proposée |
| --- | --- | --- |
| `indisponible` | 503 | `chargement.erreur.indisponible` |
| `en_cours` | 429 | `chargement.erreur.en_cours` |
| `trop_gros` | 413 | `chargement.erreur.trop_gros` |
| `archive_invalide`, `archive_dangereuse` | 422 | `chargement.erreur.archive_invalide`, `…archive_dangereuse` |
| `manifeste_absent`, `manifeste_invalide` | 422 | `chargement.erreur.manifeste_absent`, `…manifeste_invalide` |
| `version_plus_recente`, `migration_impossible` | 422 | `chargement.erreur.version_plus_recente`, `…migration_impossible` |
| `jeu_invalide` (avec `rejetes`) | 422 | `chargement.erreur.jeu_invalide` (`{ rejetes }`) |
| `sauvegarde_impossible` | 503 (413 si volume) | `chargement.erreur.sauvegarde_impossible` |
| `delai` | 503 | `chargement.erreur.delai` |
| `echec_remplacement` | 500 | `chargement.erreur.echec_remplacement` (« le référentiel d'avant est rétabli ») |
| `referentiel_en_chargement` (code) | 503 | `erreur.referentiel_en_chargement` |

`ChargerJeuDonnees.vue` ne traduit aujourd'hui que `erreur.<code>` : il lira d'abord `chargement.erreur.<raison>` (lot front). Le corps d'erreur ne porte jamais de nom de fichier ni de chemin.

## 9. Sécurité

| Point de `securite.md` | Application |
| --- | --- |
| Contrôle du rôle dans le use case | `autoriser` en première ligne des deux use cases ; le front ne fait que masquer (`aRole('architecte')`). Test de refus pour chaque rôle, sans rôle et non authentifié. |
| Aucun chemin construit depuis une saisie | `nom` n'est qu'un écho ; aucun chemin du zip n'est utilisé sans `nomEntreeSur` (zip-slip), `classerCheminJeu` (liste blanche, alphabet de `cheminExportValide`), puis `sousRacine` à l'écriture. Liens symboliques refusés dans le zip ; le dossier de préparation est créé par le code et parcouru sans suivre de lien. |
| Entrées validées par zod | corps strict, base64 borné ; chaque fichier par le schéma du domaine ; manifeste par `ManifesteLu`. Une sortie invalide n'est jamais « réparée ». |
| Bombe de décompression, tailles, nombre | § 7.1 : tailles déclarées vérifiées avant décompression, plafonds par entrée, total, ratio, nombre d'entrées ; arrêt en flux. |
| Paramètres de déploiement et secrets | Les secrets et paramètres de déploiement sont dans l'environnement (`Configuration`), jamais dans le référentiel : le zip ne peut pas les atteindre. Seuls les quatre fichiers de `PARAMETRAGE_CHARGE` sont lus ; les autres fichiers de `parametrage/` du zip sont ignorés et ceux du serveur conservés. Les verrous de déploiement (`CADRE_ENDOFLIFE=inactif`, `CADRE_EXTENSIONS`…) l'emportent sur tout réglage chargé. |
| Le code écrit, jamais le modèle | Aucun appel à l'assistant ; aucune donnée du zip n'est transmise à un modèle. |
| Données client | Tests sur jeux fictifs générés ; aucun zip réel dans le dépôt. |
| Journalisation | `chargement_referentiel` : étape, utilisateur, instant, octets, SHA-256 de l'archive, effectifs avant et après par catégorie, rejets par code, raison, sauvegarde oui ou non, durée. **Jamais** le nom du zip, un chemin, un ID ou un contenu. La sauvegarde est aussi tracée par `JournalExport` (`avant_chargement`). |
| Un seul chargement, sous le verrou | Drapeau de processus + `enEcriture` ; garde 503 sur les autres routes pendant l'opération. Portée : un processus (comme le verrou). |
| Atomicité | Tout est validé avant d'écrire ; sauvegarde montée avant l'échange ; échange par `rename` avec pile de retour arrière ; reprise au démarrage ; index reconstruit ou retour à l'ancien. |
| Débit, CSRF | `limiteStricte` par utilisateur ; CSRF de la convention du BFF. |

## 10. Tests

- **Domaine** (`chargement.test.ts`) : `nomEntreeSur` (absolu, `C:`, `..`, antislash, NUL, contrôle, longueur, profondeur) ; `retirerRacine` (aucune, une, deux) ; `classerCheminJeu` (chaque genre, `FICHIERS_NON_EXPORTES` ignorés, `parametrage/notifications.json` ignoré, `__MACOSX`, cachés, pièce d'extension interdite) ; `doublons` (casse, NFC) ; `compatibilite` (format et modèle plus récents, égaux, plus anciens, absent) ; `controlerManifeste` (empreinte, hors manifeste, absent, recompte) ; `jeuValide` ; `apercuChargement` ; `nomSauvegardeAvantChargement`.
- **Use cases** (adaptateurs en mémoire, `HorlogeFixe`) : `analyser-jeu-donnees.test.ts` (aperçu, rien d'écrit, jeu avec rejets → `valide: false`, refus par raison, journal sans contenu) ; `charger-jeu-donnees.test.ts` (remplacement complet sans fusion, sauvegarde rendue et tracée, sauvegarde absente refusée, jeu invalide n'écrit rien, analyse refaite, échec d'échange → ancien intact, échec d'index → `annuler`, caches vidés, un seul à la fois, délai, garde `chargementEnCours`) ; `controle-acces.test.ts` (matrice des deux actions).
- **Adaptateur archives** (`lecteur-zip.test.ts`, zips construits par le test) : zip-slip, lien symbolique, chiffré, méthode inconnue, en-têtes discordants, bombe (taille déclarée mentie, ratio), trop d'entrées, CRC faux, zip tronqué, pas un zip.
- **Adaptateur fichiers** (`remplacement-referentiel.test.ts`, répertoire temporaire) : **aller-retour** export → chargement → export identique (hors date) ; préparation sans effet sur le référentiel en service ; paramétrage conservé (`perimetres.yaml`, `notifications*.json`, `visites.json`) et chargé (`portefeuilles.yaml`) ; panne simulée à chaque `rename` → état d'avant ; reprise au démarrage depuis `prepare` et `echange` ; `_chargements/` exclu de l'export et de l'index ; dossier hors liste blanche à la racine intact ; migration sur la préparation ; `VERSION_MODELE === ETAPES_MIGRATION.length` ; contrat commun avec l'adaptateur mémoire.
- **API** (`chargement-jeu.test.ts`) : 200 aperçu, 200 chargement avec sauvegarde, 403 par rôle, 401, 400 (champ en trop, base64 invalide), 413, 422 par raison, 429 au-delà du débit, 503 `referentiel_en_chargement` sur une autre route pendant un chargement.
- **Architecture** : depcruise (nouveau paquet isolé, sans `node:`) ; test qui vérifie que `commandes/jeu-donnees/` n'importe ni `fflate`, ni `yaml`, ni `node:`.
- **Maquette** (concordance) : les deux routes retirées de `ROUTES_PREVUES_SANS_VRAI_SERVEUR` et ajoutées à `ROUTES_REJOUEES` ; `scenario-chargement.ts` joue refus du lecteur, analyse d'un zip fictif (construit par `fflate` dans le scénario), chargement sans sauvegarde, relecture de `GET /objets?type=initiative`, sur le faux et le vrai serveur.
- **Front** (lot front) : traduction de chaque raison ; Playwright sur le parcours carte → aperçu → remplacement (fichier fictif).

## 11. Découpage (lots courts, un seul auteur par branche)

| Lot | Contenu | Dépend de | Parallélisable |
| --- | --- | --- | --- |
| **1 — Contrat** (séquence) | domaine `chargement.ts`, `export.ts` (`versionModele`, `ManifesteLu`), `erreur.ts` ; ports ; `TraceExport.nature` ; export qui écrit `version_modele` ; permissions | — | non |
| **2a — Archives** | paquet `adaptateurs/archives` et ses tests | 1 | oui, avec 2b et 2c (fichiers disjoints) |
| **2b — Fichiers** | `remplacement-referentiel.ts`, `reprise-chargement.ts`, `vider()` des adaptateurs de paramétrage, observateur | 1 | oui |
| **2c — Application** | analyse, deux use cases, adaptateurs mémoire, tests de use case | 1 | oui |
| **3 — API et maquette** | routes, sorties, statuts, garde 503, `main.ts` (composition, reprise), BFF (limite, délai) ; maquette : suppression de la simulation, composition, scénario, concordance | 2a, 2b, 2c | non |
| **4 — Front** | traduction par `raison`, textes `chargement.erreur.*`, Playwright | 3 | — |

Les lots 2a, 2b, 2c se mènent en worktrees, chacun sur sa branche ; aucune ne touche les fichiers d'une autre.

## 12. Ce que deviennent les données

- **Historique, corbeille, pièces jointes, clichés, idéation** : ceux du zip, en entier (remplacement complet). L'historique d'avant n'existe plus que dans la sauvegarde rendue et dans `_chargements/` (dernier remplacement seulement).
- **Paramétrage** : chargés depuis le zip, portefeuilles et équipes, seuils de notation, plafond d'enjeux et durée de vie des idées ; conservés du serveur, périmètres, notifications (réglages, préférences, journal d'envoi), visites, idées passées, correspondance des personnes, journal de synchronisation (Q1).
- **Hors référentiel, intacts** : index (reconstruit), conversations du chat, traces IA, zone de préparation, lots d'écriture, `_migrations/`, utilisateurs et rôles (IdP), extensions (environnement).
- **Utilisateurs connectés** : les sessions restent ouvertes. Pendant l'opération, toute requête reçoit 503 `referentiel_en_chargement`. Ensuite, une page ouverte montre l'ancien état jusqu'à sa relecture. Une écriture avec empreinte est refusée (`conflit_modification`). Une proposition du chat en attente échoue de même. Limite : une écriture **sans empreinte** sur un ID qui désigne désormais un autre objet s'appliquerait (À valider, 3).

## Questions ouvertes pour le porteur

1. **Paramétrage du zip** : faut-il charger le paramétrage métier (portefeuilles, équipes, seuils, plafond d'enjeux, durée des idées) et garder celui propre au déploiement et aux personnes (périmètres, notifications, visites) ? *Recommandation : oui, c'est la règle de ce LLD ; tout charger mettrait les adresses et préférences d'un autre client dans ce déploiement.*
2. **Verrou de déploiement** : faut-il une variable `CADRE_CHARGEMENT=inactif` qui retire la fonction (réponse `indisponible`), comme `CADRE_ENDOFLIFE`, pour qu'un référentiel de production ne puisse pas être remplacé par un jeu de démonstration ? *Recommandation : oui, active par défaut, et à mettre à `inactif` en production avec `CADRE_SEEDS=0`.*
3. **Taille maximale** : 48 Mio de zip (corps JSON en base64), alors que l'export peut produire une archive plus grosse (256 Mio de contenu, pièces jointes non recompressées). Un gros export ne se rechargerait donc pas. *Recommandation : 48 Mio en V1, en le disant dans l'aide de la carte ; un envoi en flux (multipart) dans un lot ultérieur si un client dépasse.*

## À valider

1. Aucune feature du backlog ne porte ce chargement (le composant cite « UX-E18 », qui est l'epic du catalogue d'API) : choisir son rattachement.
2. Un seul rejet bloque tout (RG-CHG-07). Les liens sans cible ne bloquent pas.
3. Écriture sans empreinte après un chargement (§ 12) : accepter la limite, ou ajouter une « génération du référentiel » vérifiée par les commandes.
4. Lots d'écriture antérieurs au chargement : *recommandé* de refuser leur annulation (un lot annulé réécrirait d'anciennes versions sur le nouveau référentiel).
5. Manifeste **obligatoire** : vérifier que `seeds-assurance-lumenor.zip` et `seeds-hopital-helianthe.zip` en portent un (le PNG 02 dit « manifeste valide ») ; sinon, les régénérer par l'export.
6. On garde sur le serveur le dernier référentiel remplacé (`_chargements/`), en plus du zip rendu.
7. Lignes de l'aperçu limitées aux cinq types de la maquette (le total couvre tout). Le PNG 03 affiche « Journalisé : <qui>, <quand> » : `ResultatChargementJeuApi` ne le porte pas (ajouter `par` et `le`, ou retirer de la maquette).
8. Processus : le verrou vaut pour un processus. Vérifier qu'aucun autre processus (serveur MCP) n'écrit dans le référentiel.
