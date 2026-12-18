import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { err, erreursPointsChecklist, MODELE_CADRE, ModeleChecklistMep, ok, type ErreurMetier, type Result } from '@cadre/domaine'
import type { CacheReferentiel, EtatParametrageChecklistMep, ParametrageChecklistMep } from '@cadre/application'
import { parse, stringify, YAMLParseError } from 'yaml'
import { versCamelCase, versSnakeCase } from './casse.ts'
import { sousRacine } from './chemins.ts'

const NOM = 'checklist-mep.yaml'
/** 40 points au plus : au-delà, le fichier est refusé sans être lu. */
const TAILLE_MAX = 64 * 1024

/**
 * `parametrage/checklist-mep.yaml` (`version`, `points`), LLD seance-mep § 2.1. Le chemin dérive de la racine, jamais d'une saisie. Relu à chaque lecture. Fichier
 * absent : le modèle Cadre. Fichier invalide : le dernier valide reste servi (sinon le modèle Cadre), `erreur` décrit le problème (code, jamais le contenu) et le
 * fichier n'est jamais écrasé. Écriture atomique (temporaire puis `rename`), sérialisée dans le processus.
 */
export class ParametrageChecklistMepFichiers implements ParametrageChecklistMep, CacheReferentiel {
  readonly #racine: string
  #dernierValide: ModeleChecklistMep | null = null
  #file: Promise<unknown> = Promise.resolve()

  constructor(racine: string) {
    this.#racine = racine
  }

  #chemin(): string {
    const c = sousRacine(this.#racine, 'parametrage', NOM)
    if (c === null) throw new Error('chemin_refuse')
    return c
  }

  /** Vide le « dernier paramétrage valide » : après un chargement, il vient de l'ancien référentiel (port `CacheReferentiel`). */
  vider(): void {
    this.#dernierValide = null
  }

  async lire(): Promise<EtatParametrageChecklistMep> {
    let texte: string
    try {
      const chemin = this.#chemin()
      if ((await stat(chemin)).size > TAILLE_MAX) return this.#echec('fichier_trop_gros')
      texte = await readFile(chemin, 'utf8')
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
        this.#dernierValide = null
        return { modele: MODELE_CADRE, erreur: null, source: 'defaut' }
      }
      return this.#echec('fichier_illisible')
    }
    let brut: unknown
    try {
      brut = parse(texte, { schema: 'core' })
    } catch (e) {
      return this.#echec(e instanceof YAMLParseError ? `yaml_invalide:${String(e.linePos?.[0]?.line ?? 0)}` : 'yaml_invalide')
    }
    const lu = ModeleChecklistMep.safeParse(versCamelCase(brut))
    if (!lu.success) {
      const probleme = lu.error.issues[0]
      return this.#echec(`${probleme?.path.join('.') ?? ''} : ${probleme?.message ?? 'invalide'}`)
    }
    const regle = erreursPointsChecklist(lu.data.points)[0]
    if (regle !== undefined) return this.#echec(regle.code === 'validation' ? `${regle.chemin} : ${regle.detail}` : 'regle_violee')
    this.#dernierValide = lu.data
    return { modele: lu.data, erreur: null, source: 'fichier' }
  }

  ecrire(modele: ModeleChecklistMep): Promise<Result<ModeleChecklistMep, ErreurMetier>> {
    const tache = this.#file.then(async (): Promise<Result<ModeleChecklistMep, ErreurMetier>> => {
      const courant = await this.lire()
      if (courant.erreur !== null) return err({ code: 'validation', chemin: '', detail: 'yaml_invalide' })
      const suivant = ModeleChecklistMep.safeParse(modele)
      if (!suivant.success) return err({ code: 'validation', chemin: suivant.error.issues[0]?.path.join('.') ?? '', detail: suivant.error.issues[0]?.message ?? 'invalide' })
      const regle = erreursPointsChecklist(suivant.data.points)[0]
      if (regle !== undefined) return err(regle)
      const dossier = sousRacine(this.#racine, 'parametrage')
      if (dossier === null) throw new Error('chemin_refuse')
      await mkdir(dossier, { recursive: true })
      const chemin = this.#chemin()
      const temporaire = `${chemin}.${randomUUID()}.tmp`
      await writeFile(temporaire, stringify(versSnakeCase(suivant.data), { schema: 'core', lineWidth: 0 }), { encoding: 'utf8', flag: 'wx' })
      await rename(temporaire, chemin)
      this.#dernierValide = suivant.data
      return ok(suivant.data)
    })
    this.#file = tache.catch(() => undefined)
    return tache
  }

  #echec(erreur: string): EtatParametrageChecklistMep {
    return this.#dernierValide === null ? { modele: MODELE_CADRE, erreur, source: 'defaut' } : { modele: this.#dernierValide, erreur, source: 'fichier' }
  }
}
