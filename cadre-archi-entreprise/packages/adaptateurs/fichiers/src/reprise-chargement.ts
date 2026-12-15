import { randomUUID } from 'node:crypto'
import { lstat, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { DOSSIERS_ARCHIVE } from '@cadre/domaine'
import { sousRacine } from './chemins.ts'

/** Dossier, sous la racine du référentiel, qui porte les préparations et le dernier référentiel remplacé (hors `DOSSIERS_ARCHIVE` : ni exporté, ni indexé, ni observé). */
export const DOSSIER_CHARGEMENTS = '_chargements'
export const NOM_ETAT = 'etat.json'
export const MODE_FICHIER = 0o640
export const MODE_DOSSIER = 0o750

/** Journal d'intention d'un chargement : `prepare` puis `echange`, puis `confirme` ou `annule`. */
export const ETATS_CHARGEMENT = ['prepare', 'echange', 'confirme', 'annule'] as const
export type EtatChargement = (typeof ETATS_CHARGEMENT)[number]
const estEtat = (v: unknown): v is EtatChargement => (ETATS_CHARGEMENT as readonly unknown[]).includes(v)

/** Opérations disque remplaçables en test (simulation de panne). */
export type OperationsRenommage = { rename: typeof rename }

export const existe = async (chemin: string): Promise<boolean> => lstat(chemin).then(() => true, () => false)

/** Écrit `etat.json` de façon atomique (fichier temporaire créé en exclusivité, puis `rename`). */
export const ecrireEtat = async (dossier: string, etat: EtatChargement, instant: string): Promise<void> => {
  const chemin = join(dossier, NOM_ETAT)
  const temporaire = `${chemin}.${randomUUID()}.tmp`
  await writeFile(temporaire, `${JSON.stringify({ version: 1, etat, instant })}\n`, { encoding: 'utf8', flag: 'wx', mode: MODE_FICHIER })
  await rename(temporaire, chemin)
}

/** État inscrit au journal d'un dossier de chargement : `null` s'il est absent, `'illisible'` s'il est invalide. */
export const lireEtat = async (dossier: string): Promise<EtatChargement | null | 'illisible'> => {
  let texte: string
  try {
    texte = await readFile(join(dossier, NOM_ETAT), 'utf8')
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'ENOENT' ? null : 'illisible'
  }
  try {
    const brut: unknown = JSON.parse(texte)
    if (brut === null || typeof brut !== 'object' || Array.isArray(brut)) return 'illisible'
    const { version, etat } = brut as Record<string, unknown>
    return version === 1 && estEtat(etat) ? etat : 'illisible'
  } catch {
    return 'illisible'
  }
}

/**
 * Retour à l'ancien référentiel d'un échange interrompu, d'après l'état du disque (la pile en mémoire a disparu). Pour chaque dossier de la liste
 * blanche, **à l'envers** : si le nouveau dossier n'est plus dans `nouveau/`, il a été mis en service, on le ramène ; puis l'ancien, s'il est dans
 * `ancien/`, retourne à sa place. Tous les dossiers de la liste blanche existent dans `nouveau/` (créés à la préparation), ce qui rend le
 * diagnostic sans ambiguïté. Seuls ces dossiers bougent, jamais la racine.
 */
export const retablirAncien = async (racine: string, dossierChargement: string, disque: OperationsRenommage = { rename }): Promise<void> => {
  for (const d of [...DOSSIERS_ARCHIVE].reverse()) {
    const enService = sousRacine(racine, d)
    const ancien = sousRacine(dossierChargement, 'ancien', d)
    const nouveau = sousRacine(dossierChargement, 'nouveau', d)
    if (enService === null || ancien === null || nouveau === null) throw new Error('chemin_refuse')
    if (!(await existe(nouveau)) && (await existe(enService))) await disque.rename(enService, nouveau)
    if ((await existe(ancien)) && !(await existe(enService))) await disque.rename(ancien, enService)
  }
}

export type EvenementReprise = { readonly code: 'chargement_repris'; readonly action: 'preparation_supprimee' | 'echange_defait' | 'journal_illisible' }
export type BilanReprise = { readonly supprimes: number; readonly retablis: number; readonly illisibles: number }

/**
 * Reprise au démarrage, **avant** la reconstruction de l'index (LLD § 7.2). `prepare` : la préparation est supprimée. `echange` (arrêt brutal
 * pendant l'échange) : retour à l'ancien référentiel, état `annule`. `confirme` et `annule` : rien à faire. Un journal illisible est laissé
 * tel quel et signalé. Aucun contenu ni chemin n'est journalisé : `surEvenement` ne reçoit que des codes.
 */
export const reprendreChargements = async (racine: string, surEvenement?: (e: EvenementReprise) => void): Promise<BilanReprise> => {
  const base = sousRacine(racine, DOSSIER_CHARGEMENTS)
  if (base === null) throw new Error('chemin_refuse')
  const noms = await readdir(base, { withFileTypes: true }).catch(() => [])
  let supprimes = 0
  let retablis = 0
  let illisibles = 0
  for (const entree of noms) {
    if (!entree.isDirectory()) continue
    const dossier = sousRacine(base, entree.name)
    if (dossier === null) continue
    const etat = await lireEtat(dossier)
    if (etat === 'illisible') {
      illisibles += 1
      surEvenement?.({ code: 'chargement_repris', action: 'journal_illisible' })
    } else if (etat === 'prepare' || etat === null) {
      // Une préparation jamais échangée (ou dont le journal n'a pas été écrit) ne touche pas au référentiel en service.
      await rm(dossier, { recursive: true, force: true })
      supprimes += 1
      surEvenement?.({ code: 'chargement_repris', action: 'preparation_supprimee' })
    } else if (etat === 'echange') {
      await retablirAncien(racine, dossier)
      await ecrireEtat(dossier, 'annule', new Date().toISOString())
      retablis += 1
      surEvenement?.({ code: 'chargement_repris', action: 'echange_defait' })
    }
  }
  return { supprimes, retablis, illisibles }
}
