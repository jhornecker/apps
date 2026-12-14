import { lstat, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  CATEGORIES_EXPORT, Cliche, classerCheminJeu, compterObjets, DOSSIER_EXPORT_PAR_TYPE, DOSSIERS_ARCHIVE, err, ok, ParametrageEnjeux, ParametrageNotation,
  ParametragePersonnes, ParametragePortefeuilles, PARAMETRAGE_CHARGE, ReglagesIdees, TYPES_OBJET,
  type CategorieExport, type CodeRejet, type Instant, type Result,
} from '@cadre/domaine'
import type { Echange, FichierArchive, Horloge, JeuPrepare, Preparation, RemplacementReferentiel } from '@cadre/application'
import { parse } from 'yaml'
import { versCamelCase } from './casse.ts'
import { DOSSIER_PAR_TYPE, sousRacine } from './chemins.ts'
import { analyser } from './format.ts'
import { migrer } from './migration.ts'
import {
  DOSSIER_CHARGEMENTS, ecrireEtat, existe, lireEtat, MODE_DOSSIER, MODE_FICHIER, type OperationsRenommage,
} from './reprise-chargement.ts'

const DELIMITEUR = '---\n'
const NOM_MANIFESTE = 'manifeste.yaml'
const decodeur = new TextDecoder('utf-8')

/** Résultat du contrôle d'un jeu : comptes, rejets par code et nombre de liens dont la cible est absente du jeu. */
type Controle = { readonly apres: Record<CategorieExport, number>; readonly rejets: Partial<Record<CodeRejet, number>>; readonly liensSansCible: number }
type FichierJeu = { readonly chemin: string; readonly contenu: Uint8Array }

/** Jeu préparé : l'objet opaque rendu au use case. Le dossier est `null` quand le jeu a des rejets (rien n'a été écrit). */
type JeuFichiers = JeuPrepare & { readonly dossier: string | null; readonly instant: string }

const estObjet = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v)
const compteVide = (): Record<CategorieExport, number> => Object.fromEntries(CATEGORIES_EXPORT.map((c) => [c, 0])) as Record<CategorieExport, number>

/** En-tête YAML d'un cliché (`---` puis YAML, rien d'autre), converti en camelCase ; `undefined` si illisible. */
const enteteCliche = (texte: string): unknown => {
  const normalise = texte.replaceAll('\r\n', '\n')
  if (!normalise.startsWith(DELIMITEUR)) return undefined
  const fin = normalise.indexOf(`\n${DELIMITEUR}`, DELIMITEUR.length - 1)
  if (fin === -1) return undefined
  try {
    return versCamelCase(parse(normalise.slice(DELIMITEUR.length, fin + 1), { schema: 'core' }))
  } catch {
    return undefined
  }
}

/** Valide un fichier de paramétrage chargé par le schéma du domaine (même lecture que l'adaptateur de paramétrage correspondant). */
const parametrageValide = (chemin: string, texte: string): boolean => {
  let brut: unknown
  try {
    brut = parse(texte, { schema: 'core' })
  } catch {
    return false
  }
  const donnees = brut === null || brut === undefined ? {} : versCamelCase(brut)
  switch (chemin) {
    case 'parametrage/portefeuilles.yaml': return ParametragePortefeuilles.safeParse(donnees).success
    case 'parametrage/notation.yaml': return ParametrageNotation.safeParse(donnees).success
    case 'parametrage/enjeux.yaml': return ParametrageEnjeux.safeParse(donnees).success
    case 'parametrage/ideation.yaml': return ReglagesIdees.safeParse(donnees).success
    case 'parametrage/personnes.yaml': return ParametragePersonnes.safeParse(donnees).success
    default: return false
  }
}

/**
 * Contrôle un jeu en mémoire, fichier par fichier, par les schémas du domaine (LLD § 7.2) : objets (même lecture que le dépôt, tolérance comprise ;
 * l'ID et le type lus doivent égaler le nom du fichier et son dossier), clichés, paramétrage chargé. Rien n'est écrit.
 */
const controler = (fichiers: readonly FichierJeu[]): Controle => {
  const apres = compteVide()
  const rejets: Partial<Record<CodeRejet, number>> = {}
  const rejeter = (code: CodeRejet): void => {
    rejets[code] = (rejets[code] ?? 0) + 1
  }
  const ids = new Set<string>()
  const cibles: string[] = []
  const vus = new Set<string>()
  for (const f of fichiers) {
    if (vus.has(f.chemin)) {
      rejeter('doublon')
      continue
    }
    vus.add(f.chemin)
    const genre = classerCheminJeu(f.chemin)
    const [dossier, nom] = f.chemin.split('/')
    if (genre === 'refuse') rejeter('hors_liste')
    else if (genre === 'objet') {
      const lu = analyser(decodeur.decode(f.contenu))
      if (!lu.ok) rejeter('objet_invalide')
      else if (nom !== `${lu.valeur.id}.md` || dossier !== DOSSIER_EXPORT_PAR_TYPE[lu.valeur.type]) rejeter('id_incoherent')
      else {
        apres[lu.valeur.type] += 1
        ids.add(lu.valeur.id)
        if ('liens' in lu.valeur) for (const l of lu.valeur.liens) cibles.push(l.cible.replace(/-L\d+$/, ''))  // un lot est rangé dans son initiative
      }
    } else if (genre === 'cliche') {
      const lu = Cliche.safeParse(enteteCliche(decodeur.decode(f.contenu)))
      if (!lu.success) rejeter('cliche_invalide')
      else if (nom !== `${lu.data.id}.md`) rejeter('id_incoherent')
      else apres.cliche += 1
    } else if (genre === 'parametrage' && !parametrageValide(f.chemin, decodeur.decode(f.contenu))) rejeter('parametrage_invalide')
  }
  return { apres, rejets, liensSansCible: cibles.filter((c) => !ids.has(c)).length }
}

const total = (rejets: Partial<Record<CodeRejet, number>>): number => Object.values(rejets).reduce<number>((s, n) => s + (n ?? 0), 0)

/** Manifeste : YAML en schéma `core` (alias plafonnés par défaut), converti en camelCase (sauf les clés de type de `objets`). Un YAML illisible rend un objet vide (refusé par `ManifesteLu`). */
const lireManifeste = (contenu: Uint8Array): unknown => {
  try {
    const brut: unknown = parse(decodeur.decode(contenu), { schema: 'core' })
    if (!estObjet(brut)) return {}
    // Les clés de `objets` sont des types d'objet (`donnee_maitre`), pas des champs : elles restent telles quelles.
    const camel = versCamelCase(brut) as Record<string, unknown>
    return 'objets' in brut ? { ...camel, objets: brut['objets'] } : camel
  } catch {
    return {}
  }
}

/** Écrit un fichier du jeu : chemin dérivé par `sousRacine`, création exclusive, mode 0640. */
const ecrireFichier = async (base: string, chemin: string, contenu: Uint8Array): Promise<void> => {
  const complet = sousRacine(base, ...chemin.split('/'))
  if (complet === null) throw new Error('chemin_refuse')
  await mkdir(join(complet, '..'), { recursive: true, mode: MODE_DOSSIER })
  await writeFile(complet, contenu, { flag: 'wx', mode: MODE_FICHIER })
}

/** Fichiers réguliers d'un dossier (sans suivre aucun lien, sans fichier caché ni temporaire), chemins relatifs à `base`, profondeur bornée. */
const parcourir = async (base: string, relatif: string, profondeur: number): Promise<string[]> => {
  const dossier = sousRacine(base, ...relatif.split('/'))
  if (dossier === null || profondeur > 5) return []
  const entrees = await readdir(dossier, { withFileTypes: true }).catch(() => [])
  const fichiers: string[] = []
  for (const e of entrees) {
    if (e.isSymbolicLink() || e.name.startsWith('.') || e.name.endsWith('.tmp')) continue
    const chemin = `${relatif}/${e.name}`
    if (e.isFile()) fichiers.push(chemin)
    else if (e.isDirectory()) fichiers.push(...(await parcourir(base, chemin, profondeur + 1)))
  }
  return fichiers
}

/** Objets, clichés et paramétrage chargé d'un dossier de préparation, relus du disque (revalidation après migration). */
const lireJeuDisque = async (nouveau: string): Promise<FichierJeu[]> => {
  const dossiers = [...TYPES_OBJET.map((t) => DOSSIER_PAR_TYPE[t]), 'cliches']
  const fichiers: FichierJeu[] = []
  const candidats: string[] = [...PARAMETRAGE_CHARGE]
  for (const d of dossiers) candidats.push(...(await parcourir(nouveau, d, 1)))
  for (const chemin of candidats) {
    const complet = sousRacine(nouveau, ...chemin.split('/'))
    const info = complet === null ? undefined : await lstat(complet).catch(() => undefined)
    if (complet !== null && info?.isFile() === true) fichiers.push({ chemin, contenu: new Uint8Array(await readFile(complet)) })
  }
  return fichiers
}

type EtatEchange = { readonly de: string; readonly vers: string }

/**
 * Remplacement du référentiel par un jeu de fichiers (LLD chargement-jeu-donnees § 7.2). Préparation dans `<racine>/_chargements/<instant>/nouveau/`
 * (même système de fichiers : `rename` atomique) sans rien écrire dans le référentiel en service ; échange par `rename` des seuls dossiers de
 * `DOSSIERS_ARCHIVE` (jamais la racine, l'index, `_migrations/`, les conversations ni la zone de préparation), pile d'annulation défaite à l'envers.
 */
export class RemplacementReferentielFichiers implements RemplacementReferentiel {
  readonly #racine: string
  readonly #horloge: Horloge
  readonly #disque: OperationsRenommage
  readonly #prepares = new Map<JeuPrepare, JeuFichiers>()

  constructor(racine: string, horloge: Horloge, disque: Partial<OperationsRenommage> = {}) {
    this.#racine = racine
    this.#horloge = horloge
    this.#disque = { rename, ...disque }
  }

  /** Effectifs actuels : parcours des dossiers de type et de `cliches/`, sans lire aucun contenu. */
  async inventaire(): Promise<Readonly<Record<CategorieExport, number>>> {
    const chemins: string[] = []
    for (const d of [...TYPES_OBJET.map((t) => DOSSIER_PAR_TYPE[t]), 'cliches']) {
      const dossier = sousRacine(this.#racine, d)
      if (dossier === null) continue
      for (const e of await readdir(dossier, { withFileTypes: true }).catch(() => [])) if (e.isFile() && !e.name.startsWith('.')) chemins.push(`${d}/${e.name}`)
    }
    return compterObjets(chemins)
  }

  async preparer(fichiers: readonly FichierArchive[], compatibilite: 'identique' | 'a_migrer'): Promise<Result<Preparation, { readonly code: 'migration_impossible' }>> {
    const manifeste = fichiers.find((f) => f.chemin === NOM_MANIFESTE)
    const lu = manifeste === undefined ? null : lireManifeste(manifeste.contenu)
    const retenus: FichierJeu[] = fichiers.filter((f) => classerCheminJeu(f.chemin) !== 'ignore').map((f) => ({ chemin: f.chemin, contenu: f.contenu }))
    let controle = controler(retenus)
    const instant = this.#horloge.maintenant()
    // Un seul rejet bloque tout : rien n'est écrit, pas même le dossier de préparation.
    if (total(controle.rejets) > 0) return this.#rendre({ dossier: null, instant }, lu, controle, 'aucune')

    const dossier = await this.#creerDossier(instant)
    try {
      const nouveau = this.#sous(dossier, 'nouveau')
      await mkdir(nouveau, { recursive: false, mode: MODE_DOSSIER })
      // Tous les dossiers de la liste blanche existent dans `nouveau/` : un dossier absent du jeu devient vide, et la reprise reste sans ambiguïté.
      for (const d of DOSSIERS_ARCHIVE) await mkdir(this.#sous(nouveau, d), { recursive: true, mode: MODE_DOSSIER })
      for (const f of retenus) if (classerCheminJeu(f.chemin) !== 'refuse') await ecrireFichier(nouveau, f.chemin, f.contenu)
      await this.#copierParametrageConserve(nouveau)
      if (compatibilite === 'a_migrer') {
        const rapport = await migrer(nouveau, this.#horloge, { auteur: 'chargement' })
        if (rapport.resume.erreur > 0) {
          await rm(dossier, { recursive: true, force: true })
          return err({ code: 'migration_impossible' })
        }
        // Les objets migrés sont revalidés tels qu'ils sont désormais sur disque.
        controle = controler(await lireJeuDisque(nouveau))
      }
    } catch (e) {
      await rm(dossier, { recursive: true, force: true }).catch(() => undefined)
      throw e
    }
    return this.#rendre({ dossier, instant }, lu, controle, compatibilite === 'a_migrer' ? 'faite' : 'aucune')
  }

  async echanger(jeu: JeuPrepare, meta: { readonly instant: Instant; readonly utilisateur: string }): Promise<Result<Echange, { readonly code: 'echec_remplacement' }>> {
    const prepare = this.#prepares.get(jeu)
    this.#prepares.delete(jeu)
    if (prepare?.dossier == null) return err({ code: 'echec_remplacement' })
    const dossier = prepare.dossier
    const pile: EtatEchange[] = []
    try {
      await ecrireEtat(dossier, 'echange', meta.instant)
      await mkdir(this.#sous(dossier, 'ancien'), { recursive: true, mode: MODE_DOSSIER })
      for (const d of DOSSIERS_ARCHIVE) {
        const enService = this.#sous(this.#racine, d)
        const ancien = this.#sous(dossier, 'ancien', d)
        const nouveau = this.#sous(dossier, 'nouveau', d)
        if (await existe(enService)) {
          await this.#disque.rename(enService, ancien)
          pile.push({ de: enService, vers: ancien })
        }
        if (await existe(nouveau)) {
          await this.#disque.rename(nouveau, enService)
          pile.push({ de: nouveau, vers: enService })
        }
      }
    } catch {
      try {
        await this.#defaire(pile)
        await ecrireEtat(dossier, 'annule', meta.instant)
      } catch {
        // Retour arrière impossible : l'état reste `echange`, la reprise au démarrage rétablira l'ancien référentiel d'après le disque.
      }
      return err({ code: 'echec_remplacement' })
    }
    return ok({
      confirmer: async () => {
        await ecrireEtat(dossier, 'confirme', meta.instant)
        await this.#purgerPrecedents(dossier)
      },
      annuler: async () => {
        await this.#defaire(pile)
        await ecrireEtat(dossier, 'annule', meta.instant)
      },
    })
  }

  async abandonner(jeu: JeuPrepare): Promise<void> {
    const prepare = this.#prepares.get(jeu)
    this.#prepares.delete(jeu)
    if (prepare?.dossier != null) await rm(prepare.dossier, { recursive: true, force: true })
  }

  /** Défait la pile d'annulation à l'envers (dernier `rename` fait, premier défait). */
  async #defaire(pile: EtatEchange[]): Promise<void> {
    for (let i = pile.length - 1; i >= 0; i--) {
      const e = pile[i]
      if (e === undefined) continue
      await this.#disque.rename(e.vers, e.de)
      pile.pop()
    }
  }

  /** Garde **le dernier** référentiel remplacé : les autres chargements terminés (`confirme`, `annule`) sont supprimés ; une préparation en cours n'est pas touchée. */
  async #purgerPrecedents(courant: string): Promise<void> {
    const base = this.#sous(this.#racine, DOSSIER_CHARGEMENTS)
    for (const e of await readdir(base, { withFileTypes: true }).catch(() => [])) {
      const autre = this.#sous(base, e.name)
      if (!e.isDirectory() || autre === courant) continue
      const etat = await lireEtat(autre)
      if (etat === 'confirme' || etat === 'annule') await rm(autre, { recursive: true, force: true }).catch(() => undefined)
    }
  }

  /** Copie les fichiers de `parametrage/` du serveur qui ne sont pas du paramétrage métier chargé (déploiement, personnes). Liens symboliques jamais suivis. */
  async #copierParametrageConserve(nouveau: string): Promise<void> {
    const charges = new Set<string>(PARAMETRAGE_CHARGE)
    for (const chemin of await parcourir(this.#racine, 'parametrage', 1)) {
      if (charges.has(chemin)) continue
      const source = sousRacine(this.#racine, ...chemin.split('/'))
      if (source === null) continue
      const contenu = await readFile(source).catch(() => undefined)
      if (contenu !== undefined) await ecrireFichier(nouveau, chemin, new Uint8Array(contenu))
    }
  }

  /** Crée `_chargements/<instant>/` (exclusif ; suffixe si l'instant est déjà pris) et y inscrit l'état `prepare`. */
  async #creerDossier(instant: string): Promise<string> {
    const base = this.#sous(this.#racine, DOSSIER_CHARGEMENTS)
    await mkdir(base, { recursive: true, mode: MODE_DOSSIER })
    const nom = instant.replaceAll(/[^0-9A-Za-z-]/g, '-')
    for (let n = 0; ; n++) {
      const dossier = this.#sous(base, n === 0 ? nom : `${nom}-${String(n)}`)
      try {
        await mkdir(dossier, { mode: MODE_DOSSIER })
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'EEXIST') continue
        throw e
      }
      await ecrireEtat(dossier, 'prepare', instant)
      return dossier
    }
  }

  #sous(base: string, ...segments: string[]): string {
    const chemin = sousRacine(base, ...segments)
    if (chemin === null) throw new Error('chemin_refuse')
    return chemin
  }

  #rendre(base: { dossier: string | null; instant: string }, manifeste: unknown, c: Controle, migration: 'aucune' | 'faite'): Result<Preparation, never> {
    const jeu: JeuFichiers = { __marque: 'JeuPrepare', ...base }
    this.#prepares.set(jeu, jeu)
    return ok({ jeu, manifeste, apres: c.apres, rejets: c.rejets, liensSansCible: c.liensSansCible, migration })
  }
}
