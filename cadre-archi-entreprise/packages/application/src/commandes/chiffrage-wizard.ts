import {
  buildDeInitiative, DureeTrimestres, err, IniId, modulerLesTrimestres, MontantEuros, ok, RunInitiative, SousEnveloppe, trimestreDeDate, Trimestre,
  type Initiative, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { alloueApresRechiffrage, exerciceModifiable, invalide, modifierInitiative, SIENNES } from './budget-initiative.ts'
import { resoudreSurInitiative } from './calendrier-initiative.ts'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { buildSansLots } from './lots-wizard.ts'

// Chiffrage d'une porte en une écriture (UX-E40, LLD wizards-porteur-serveur § 4.5, W3). Une garde, une empreinte, une écriture : « Chiffrage ».
// Porte A : build, run, calendrier (1 à 8 trimestres). Porte B : le build et le calendrier viennent de l'étape Planning ; ici, prévisions et sous-enveloppes.

export const EntreeChiffrerInitiative = z.strictObject({
  id: IniId,
  /** Obligatoire : le wizard sait toujours ce qu'il a lu. */
  empreinte: z.string().min(1).max(64),
  porte: z.enum(['a', 'b']),
  build: MontantEuros.optional(),
  run: RunInitiative.nullable().optional(),
  demarrage: Trimestre.optional(),
  dureeTrimestres: DureeTrimestres.max(8).optional(),
  previsions: z.array(z.strictObject({ trimestre: Trimestre, montant: MontantEuros })).min(1).max(40).optional(),
  sousEnveloppes: z.array(SousEnveloppe).max(20).optional(),
})
export type EntreeChiffrerInitiative = Omit<z.input<typeof EntreeChiffrerInitiative>, 'id'> & { id: IniId }

const refus = (champ: string, detail: string): Result<never, ErreurCommande> => err(validation(champ, detail))

export const chiffrerInitiative =
  (deps: DepsEcriture) =>
  async (entree: EntreeChiffrerInitiative): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeChiffrerInitiative.safeParse(entree)
    return modifierInitiative(deps, 'chiffrerInitiative', entree.id, lu.success ? lu.data.empreinte : undefined, SIENNES, async (i) => {
      if (!lu.success) return err(invalide(lu.error))
      const s = lu.data
      const porteB = s.porte === 'b'
      if (porteB && s.build !== undefined) return refus('build', 'build_etape_planning')
      if (porteB && (s.demarrage !== undefined || s.dureeTrimestres !== undefined)) return refus('demarrage', 'calendrier_etape_planning')
      if (!porteB && (s.previsions !== undefined || s.sousEnveloppes !== undefined)) return refus('previsions', 'porte_b_seulement')
      const aEcrireBudget = s.build !== undefined || s.run !== undefined || s.sousEnveloppes !== undefined
      if (aEcrireBudget) {
        const ouvert = await exerciceModifiable(deps, undefined)
        if (!ouvert.ok) return ouvert
      }
      let apres: Initiative = i
      if (s.build !== undefined) {
        if (buildDeInitiative(i).origine === 'lots') return refus('build', 'build_depuis_lots')
        const b = buildSansLots(i.sousEnveloppes, s.build)
        if (!b.ok) return b
        apres = { ...apres, sousEnveloppes: [...b.valeur], coutTotalAlloue: await alloueApresRechiffrage(deps, i, [...b.valeur], undefined) }
      }
      if (s.sousEnveloppes !== undefined) {
        apres = { ...apres, sousEnveloppes: s.sousEnveloppes, coutTotalAlloue: await alloueApresRechiffrage(deps, i, s.sousEnveloppes, undefined) }
      }
      if (s.run !== undefined) apres = { ...apres, run: s.run }
      if (s.demarrage !== undefined || s.dureeTrimestres !== undefined) {
        const debut = s.demarrage ?? apres.demarrage ?? apres.dateSouhaitee
        const duree = s.dureeTrimestres ?? apres.dureeTrimestres
        if (debut === null || debut === undefined || duree === null || duree === undefined) return refus(debut === null || debut === undefined ? 'demarrage' : 'dureeTrimestres', 'calendrier_incomplet')
        const r = await resoudreSurInitiative(deps, apres, { mode: 'debut', debut, duree })
        if (!r.ok) return r
        apres = r.valeur.apres
      }
      if (s.previsions !== undefined) {
        const build = buildDeInitiative(apres).montant
        const releve = apres.consomme.reduce((somme, r) => somme + (r.euros ?? 0), 0)
        const total = s.previsions.reduce((somme, p) => somme + p.montant, 0)
        if (build === null || total + releve !== build) return refus('previsions', 'repartition_somme')
        const m = modulerLesTrimestres(apres, s.previsions, trimestreDeDate(deps.horloge.aujourdhui()))
        if (!m.ok) return refus('previsions', m.erreur)
        apres = m.valeur
      }
      return ok(apres)
    }, 'Chiffrage')
  }
