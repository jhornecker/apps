import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import {
  err,
  fusionnerSeuils,
  MAX_MODIFICATIONS_SEUILS,
  ok,
  ParametrageNotation,
  SEUILS_NOTATION_PAR_DEFAUT,
  type EtatSeuilsNotation,
  type ErreurMetier,
  type ModificationSeuils,
  type Result,
  type SeuilsNotation,
} from '@cadre/domaine'
import type { ParametrageNotationPort } from '@cadre/application'
import { parse, stringify, YAMLParseError } from 'yaml'
import { versCamelCase, versSnakeCase } from './casse.ts'
import { sousRacine } from './chemins.ts'

const NOM = 'notation.yaml'
/** Quelques seuils et 50 modifications au plus : au-delà, le fichier est refusé sans être lu. */
const TAILLE_MAX = 256 * 1024

const defaut = (erreur: string | null): EtatSeuilsNotation => ({ seuils: SEUILS_NOTATION_PAR_DEFAUT, source: 'defaut', erreur, modifications: [] })

/**
 * `parametrage/notation.yaml` (UX-E10, EPIC Q12) : seuils de la priorité de refonte, délai de revue, horizon de fin de support, et la
 * trace des modifications. Le chemin dérive de la racine, jamais d'une saisie. Fichier absent ou seuil manquant : défaut. Fichier invalide :
 * défauts et `erreur` (code et chemin, jamais le contenu), jamais d'exception ; il n'est jamais écrasé (`yaml_invalide`). Écriture atomique (temporaire puis `rename`), sérialisée.
 */
export class ParametrageNotationFichiers implements ParametrageNotationPort {
  readonly #racine: string
  #file: Promise<unknown> = Promise.resolve()

  constructor(racine: string) {
    this.#racine = racine
  }

  #chemin(): string {
    const c = sousRacine(this.#racine, 'parametrage', NOM)
    if (c === null) throw new Error('chemin_refuse')
    return c
  }

  async lire(): Promise<EtatSeuilsNotation> {
    let texte: string
    try {
      const chemin = this.#chemin()
      if ((await stat(chemin)).size > TAILLE_MAX) return defaut('fichier_trop_gros')
      texte = await readFile(chemin, 'utf8')
    } catch (e) {
      // Fichier absent : défauts sans erreur. Toute autre panne de lecture (droits, dossier, chemin refusé) : défauts, jamais d'exception.
      return defaut((e as NodeJS.ErrnoException).code === 'ENOENT' ? null : 'fichier_illisible')
    }
    let brut: unknown
    try {
      brut = parse(texte, { schema: 'core' })
    } catch (e) {
      return defaut(e instanceof YAMLParseError ? `yaml_invalide:${String(e.linePos?.[0]?.line ?? 0)}` : 'yaml_invalide')
    }
    const lu = ParametrageNotation.safeParse(brut === null || brut === undefined ? {} : versCamelCase(brut))
    if (!lu.success) {
      const probleme = lu.error.issues[0]
      return defaut(`${probleme?.path.join('.') ?? ''} : ${probleme?.message ?? 'invalide'}`)
    }
    return { seuils: lu.data.seuils, source: 'fichier', erreur: null, modifications: lu.data.modifications }
  }

  ecrire(saisie: unknown, trace: Omit<ModificationSeuils, 'seuils'>): Promise<Result<SeuilsNotation, ErreurMetier>> {
    const tache = this.#file.then(async (): Promise<Result<SeuilsNotation, ErreurMetier>> => {
      // Lecture et fusion dans la file : deux modifications concurrentes s'appliquent l'une après l'autre, aucune ne se perd.
      const courant = await this.lire()
      // Un fichier existant invalide (ou illisible) n'est jamais écrasé : l'architecte le corrige d'abord.
      if (courant.erreur !== null) return err({ code: 'validation', chemin: '', detail: 'yaml_invalide' })
      const seuils = fusionnerSeuils(courant.seuils, saisie)
      if (!seuils.ok) return seuils
      const dossier = sousRacine(this.#racine, 'parametrage')
      if (dossier === null) throw new Error('chemin_refuse')
      await mkdir(dossier, { recursive: true })
      const chemin = this.#chemin()
      const modifications = [{ ...trace, seuils: seuils.valeur }, ...courant.modifications].slice(0, MAX_MODIFICATIONS_SEUILS)
      const contenu = ParametrageNotation.parse({ ...seuils.valeur, modifications })
      const texte = stringify(versSnakeCase({ ...contenu.seuils, modifications: contenu.modifications }), { schema: 'core', lineWidth: 0 })
      const temporaire = `${chemin}.${randomUUID()}.tmp`
      await writeFile(temporaire, texte, { encoding: 'utf8', flag: 'wx' })
      await rename(temporaire, chemin)
      return ok(contenu.seuils)
    })
    this.#file = tache.catch(() => undefined)
    return tache
  }
}
