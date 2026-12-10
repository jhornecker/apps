import { err, ok, IniId, type Enjeu, type Initiative, type Gap, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tousVisibles, type DepsRequete } from './commun.ts'

// Enjeux servis d'une initiative (LLD initiative-enjeu-tags § 2.3, RG-IEJ-06) : liens directs (`initiative sert enjeu`) et enjeux servis via un gap
// (`initiative vise gap`, `gap sert enjeu`), chaque enjeu une seule fois (le lien direct l'emporte). Calculé à la lecture, jamais stocké.

export const LIENS_ENJEU_SERVI = ['direct', 'via_gap'] as const
export type LienEnjeuServi = (typeof LIENS_ENJEU_SERVI)[number]

/** `code` : `S1`, `O1.2` comme dans l'arbre (RG-ENJ-08) ; nul pour un enjeu hors de l'arbre (abandonné, ou opérationnel non rattaché). */
export type LigneEnjeuServi = {
  readonly id: string
  readonly code: string | null
  readonly titre: string
  readonly niveau: string
  readonly statut: string
  readonly lien: LienEnjeuServi
}

const parId = <T extends { id: string }>(a: T, b: T): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/**
 * Codes d'affichage des enjeux, calculés comme `lireArbreEnjeux` : les stratégiques actifs triés par ID sont `S1`, `S2`… ; les opérationnels actifs
 * rattachés (`repond_a` vers un stratégique actif) sont `O<i>.<j>` dans l'ordre des ID. Les autres n'ont pas de code.
 */
export const codesDesEnjeux = (enjeux: readonly Enjeu[]): ReadonlyMap<string, string> => {
  const actifs = enjeux.filter((e) => e.statut !== 'abandonne')
  const strategiques = actifs.filter((e) => e.niveau === 'strategique').toSorted(parId)
  const ids = new Set<string>(strategiques.map((s) => s.id))
  const operationnels = actifs.filter((e) => e.niveau === 'operationnel').toSorted(parId)
  const parent = (e: Enjeu): string | null => e.liens.find((l) => l.type === 'repond_a' && ids.has(l.cible as string))?.cible ?? null
  const codes = new Map<string, string>()
  strategiques.forEach((s, i) => {
    codes.set(s.id, `S${String(i + 1)}`)
    operationnels.filter((o) => parent(o) === s.id).forEach((o, j) => codes.set(o.id, `O${String(i + 1)}.${String(j + 1)}`))
  })
  return codes
}

/** Enjeux servis par une initiative : ID de l'enjeu et nature du lien (direct, sinon via un gap). Pure ; `gaps` : tous les gaps connus. */
export const enjeuxServisPar = (initiative: Pick<Initiative, 'liens'>, gaps: ReadonlyMap<string, Pick<Gap, 'liens' | 'statut'>>): ReadonlyMap<string, LienEnjeuServi> => {
  const servis = new Map<string, LienEnjeuServi>()
  for (const l of initiative.liens) if (l.type === 'sert') servis.set(l.cible, 'direct')
  for (const v of initiative.liens) {
    if (v.type !== 'vise') continue
    const gap = gaps.get(v.cible)
    // Comme l'arbre : un gap abandonné ne sert plus d'enjeu.
    if (gap === undefined || gap.statut === 'abandonne') continue
    for (const l of gap.liens) if (l.type === 'sert' && !servis.has(l.cible)) servis.set(l.cible, 'via_gap')
  }
  return servis
}

const Entree = z.strictObject({ initiative: IniId })

/** Enjeux servis d'une initiative visible : un enjeu une fois, direct avant via un gap, triés par ID. Tout rôle reconnu. */
export const enjeuxServis =
  (deps: DepsRequete) =>
  async (entree: { initiative: string }): Promise<Result<{ lignes: readonly LigneEnjeuServi[] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'enjeuxServis', typeof entree.initiative === 'string' ? entree.initiative : undefined)
    if (!acces.ok) return acces
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation('initiative', 'id_invalide'))
    const objet = await deps.index.lire(lu.data.initiative)
    if (objet?.type !== 'initiative') return err({ code: 'objet_introuvable', id: lu.data.initiative })
    const [enjeux, gaps] = await Promise.all([tousVisibles(deps, 'enjeu'), tousVisibles(deps, 'gap')])
    const parEnjeu = new Map<string, Enjeu>(enjeux.map((e) => [e.id, e]))
    const codes = codesDesEnjeux(enjeux)
    const servis = enjeuxServisPar(objet, new Map(gaps.map((g) => [g.id, g])))
    const lignes: LigneEnjeuServi[] = []
    // Un enjeu hors du périmètre de lecture (ou disparu) n'apparaît pas.
    for (const [id, lien] of servis) {
      const e = parEnjeu.get(id)
      if (e !== undefined) lignes.push({ id: e.id, code: codes.get(e.id) ?? null, titre: e.titre, niveau: e.niveau, statut: e.statut, lien })
    }
    return ok({ lignes: lignes.toSorted(parId) })
  }
