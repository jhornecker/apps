import { buildDeInitiative, EnjId as EnjIdSchema, err, IniId, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, tjmInterne, type EnjId, type Initiative, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { exerciceModifiable, invalide, modifierInitiative, SIENNES } from './budget-initiative.ts'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { tousVisibles } from '../requetes/commun.ts'
import { exerciceParDefaut } from '../requetes/exercice.ts'
import { exerciceCalculDepuis } from '../requetes/tjm-exercice.ts'
import { verifierBlocs } from './opportunite-wizard.ts'

// Note de cadrage (porte B, C4) et charge transverse en un total (UX-E40, LLD wizards § 4.6 et 4.7). Une garde, une empreinte, une écriture.

export const EntreeRedigerNoteCadrage = z.strictObject({
  id: IniId,
  empreinte: z.string().min(1).max(64),
  perimetre: z.string().trim().min(1).max(2000),
  horsPerimetre: z.string().trim().max(1000).default(''),
  /** Enjeux visés : liens directs `sert` ajoutés ou retirés dans la même écriture. */
  enjeux: z.strictObject({ ajouter: z.array(EnjIdSchema).max(3).default([]), retirer: z.array(EnjIdSchema).max(20).default([]) }).optional(),
  origine: z.enum(['personne', 'assistant']).default('personne'),
})
export type EntreeRedigerNoteCadrage = Omit<z.input<typeof EntreeRedigerNoteCadrage>, 'id'> & { id: IniId }

const enjeuxDirects = (i: Pick<Initiative, 'liens'>): readonly EnjId[] => i.liens.flatMap((l) => (l.type === 'sert' && String(l.cible).startsWith('ENJ-') ? [l.cible as EnjId] : []))

export const redigerNoteCadrage =
  (deps: DepsEcriture) =>
  async (entree: EntreeRedigerNoteCadrage): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeRedigerNoteCadrage.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const s = lu.data
    return modifierInitiative(deps, 'redigerNoteCadrage', s.id, s.empreinte, { ...SIENNES, sansBudget: true }, async (i) => {
      const retires = new Set<string>(s.enjeux?.retirer ?? [])
      const voulus = [...new Set([...enjeuxDirects(i).filter((e) => !retires.has(e)), ...(s.enjeux?.ajouter ?? [])])]
      if (voulus.length > 3) return err(validation('enjeux', 'trop_d_enjeux'))
      const verifies = await verifierBlocs(deps, { enjeux: voulus })
      if (!verifies.ok) return verifies
      const gardes = i.liens.filter((l) => l.type !== 'sert' || !String(l.cible).startsWith('ENJ-') || voulus.includes(l.cible as EnjId))
      const presents = new Set(gardes.filter((l) => l.type === 'sert').map((l) => l.cible))
      const liens = [...gardes, ...voulus.filter((e) => !presents.has(e)).map((cible) => ({ type: 'sert' as const, cible, couverture: null }))]
      const par = deps.identite.utilisateur()?.id ?? 'inconnu'
      return ok({ ...i, liens, noteCadrage: { perimetre: s.perimetre, horsPerimetre: s.horsPerimetre, origine: s.origine, par, le: deps.horloge.aujourdhui() } })
    }, 'Note de cadrage rédigée')
  }

export const EntreeDefinirChargeTransverse = z.strictObject({
  id: IniId,
  empreinte: z.string().min(1).max(64),
  /** Charge transverse totale, en pourcentage du coût (0 à 100) ; répartie au prorata des fonctions de l'exercice. */
  pourcentage: z.number().int().min(0).max(100).optional(),
  /** Ou en jours-homme : converti en pourcentage du build au TJ interne du portefeuille (le serveur calcule). Exactement l'un des deux. */
  jours: z.number().positive().max(100_000).optional(),
}).refine((e) => (e.pourcentage === undefined) !== (e.jours === undefined), { message: 'pourcentage_ou_jours' })
export type EntreeDefinirChargeTransverse = Omit<z.input<typeof EntreeDefinirChargeTransverse>, 'id'> & { id: IniId }

/** Répartit un total entier au prorata des pourcentages de l'exercice ; le reste d'arrondi va à la plus grosse fonction. */
export const repartirTotalTransverse = (total: number, fonctions: readonly { readonly code: string; readonly pourcentage: number }[]): Readonly<Record<string, number>> => {
  const somme = fonctions.reduce((s, f) => s + f.pourcentage, 0)
  if (fonctions.length === 0) return {}
  const parts = fonctions.map((f) => ({ code: f.code, part: somme === 0 ? Math.floor(total / fonctions.length) : Math.floor((total * f.pourcentage) / somme), poids: f.pourcentage }))
  const reste = total - parts.reduce((s, p) => s + p.part, 0)
  const plus = [...parts].sort((a, b) => b.poids - a.poids)[0]
  return Object.fromEntries(parts.map((p) => [p.code, p.part + (p === plus ? reste : 0)]))
}

export const definirChargeTransverse =
  (deps: DepsEcriture) =>
  async (entree: EntreeDefinirChargeTransverse): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeDefinirChargeTransverse.safeParse(entree)
    return modifierInitiative(deps, 'definirChargeTransverse', entree.id, lu.success ? lu.data.empreinte : undefined, SIENNES, async (i) => {
      if (!lu.success) return err(invalide(lu.error))
      const ouvert = await exerciceModifiable(deps, undefined)
      if (!ouvert.ok) return ouvert
      const exercice = exerciceParDefaut(await tousVisibles(deps, 'exercice'))
      if (exercice === undefined) return err(validation('exercice', 'exercice_introuvable'))
      let pourcentage = lu.data.pourcentage ?? 0
      if (lu.data.jours !== undefined) {
        const build = buildDeInitiative(i).montant
        if (build === null || build <= 0) return err(validation('jours', 'build_requis'))
        const parametrage = (await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))).parametrage
        const tj = tjmInterne(exerciceCalculDepuis(exercice, parametrage).tjm, { portefeuille: i.portefeuille ?? null }).valeur
        pourcentage = Math.min(100, Math.round((lu.data.jours * tj * 100) / build))
      }
      return ok({ ...i, transversesPct: { ...repartirTotalTransverse(pourcentage, exercice.transverses) } })
    }, 'Charge transverse')
  }
