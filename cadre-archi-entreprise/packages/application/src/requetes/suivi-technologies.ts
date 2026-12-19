import {
  DateIso, ProduitEndoflife, type EtatSynchronisation, type GesteATraiter, type EntreeATraiter, type Technologie,
} from '@cadre/domaine'
import { z } from 'zod'
import type { Utilisateur } from '../ports/identite.ts'
import { Geste } from './notation-ecrans-sorties.ts'
import { geste } from './notation-parc.ts'

// Suivi automatique des technologies (UX-E43) : ce que l'écran et le panneau servent, calculé ici pour que le front n'en recalcule rien.

/** Suivi d'une technologie (UX-E43 §2) : `endoflife` (produit lu par la source), `manuel` (dates saisies), `non_rattachee`. */
export const SuiviTechnologie = z.strictObject({
  mode: z.enum(['endoflife', 'manuel', 'non_rattachee']),
  produit: ProduitEndoflife.nullable(),
  /** Date du dernier passage abouti qui a lu ce produit, sinon la plus récente synchronisation d'une de ses versions, sinon nulle. */
  aJourLe: DateIso.nullable(),
})
export type SuiviTechnologie = z.infer<typeof SuiviTechnologie>

export const suiviTechnologie = (t: Pick<Technologie, 'produitEndoflife' | 'suiviEndoflife' | 'versions'>, synchro: Pick<EtatSynchronisation, 'derniere'>): SuiviTechnologie => {
  if (t.produitEndoflife === null) return { mode: t.suiviEndoflife === 'manuel' ? 'manuel' : 'non_rattachee', produit: null, aJourLe: null }
  const lu = synchro.derniere?.produits.some((p) => p.produit === t.produitEndoflife && p.statut === 'lu') === true
  const recente = t.versions.reduce<string | null>((d, v) => (v.synchroniseeLe !== null && (d === null || v.synchroniseeLe > d) ? v.synchroniseeLe : d), null)
  const date = lu && synchro.derniere !== null ? synchro.derniere.le.slice(0, 10) : recente
  return { mode: 'endoflife', produit: t.produitEndoflife, aJourLe: date === null ? null : DateIso.parse(date) }
}

/** Produits en erreur au dernier passage : `produit_inconnu` et `reponse_invalide` un à un ; `indisponible` seulement si tous les produits le sont (source injoignable). */
export const erreursProduits = (synchro: Pick<EtatSynchronisation, 'derniere'>): Map<string, string> => {
  const produits = synchro.derniere?.produits ?? []
  const toutEnErreur = produits.length > 0 && produits.every((p) => p.statut === 'erreur')
  const sortie = new Map<string, string>()
  for (const p of produits) {
    if (p.statut !== 'erreur' || p.code === null || p.code === 'desactive') continue
    if (p.code === 'indisponible' && !toutEnErreur) continue
    sortie.set(p.produit, p.code)
  }
  return sortie
}

/** Gestes d'une entrée de « À traiter » : chacun annoncé permis ou refusé (`role`) pour l'utilisateur ; le use case revalide. */
export const GestesEntree = z.record(z.string(), Geste)

const ACTIONS: Record<GesteATraiter, Parameters<typeof geste>[1]> = {
  choisirProduit: 'rattacherTechnologie', pasSuivi: 'rattacherTechnologie', revenirALaSource: 'enregistrerVersion', garderCorrection: 'garderCorrection',
  positionner: 'positionnerVersion', marquerRelue: 'marquerRelue', ouvrir: 'lireTechnologie',
}

export const gestesDeEntree = (u: Utilisateur, e: Pick<EntreeATraiter, 'gestes'>): z.infer<typeof GestesEntree> =>
  Object.fromEntries(e.gestes.map((g) => [g, geste(u, ACTIONS[g])]))
