import {
  calendrierApresChangementDeLots, ChargeJh, DureeTrimestres, err, idLotSuivant, IniId, LotIniId, MontantEuros, ok, statutInitialLot, suppressionLotPermise, tailleApresChangementDeLots, Trimestre, verifierTransitionLot,
  type Initiative, type LotInitiative, type Result, type SousEnveloppe,
} from '@cadre/domaine'
import { z } from 'zod'
import { exigerBudget } from '../extensions.ts'
import { alloueApresRechiffrage, exerciceModifiable, invalide, modifierInitiative, SIENNES } from './budget-initiative.ts'
import { resoudreSurInitiative } from './calendrier-initiative.ts'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { lireDates, verifierSaisieLot } from './lots.ts'
import { verifierDureeLot } from '../requetes/planning.ts'

// Enregistrement atomique du planning et des lots d'une initiative (UX-E40, LLD wizards-porteur-serveur, W3 ; RG-PB-03, RG-PB-04).
// Une seule écriture : calendrier, lots (ajoutés, modifiés, retirés) et build. Le serveur calcule ; l'écran n'a rien à recalculer.

const LotSaisi = z.strictObject({
  id: LotIniId.optional(),
  titre: z.string().trim().min(1).max(200),
  livrables: z.string().max(2000).nullable().optional(),
  dureeTrimestres: DureeTrimestres.nullable().optional(),
  demarrage: Trimestre.nullable().optional(),
  equipe: z.string().max(200).nullable().optional(),
  chargeJh: ChargeJh.nullable().optional(),
  budget: MontantEuros.nullable().optional(),
})

export const EntreeEnregistrerLots = z.strictObject({
  id: IniId,
  empreinte: z.string().min(1).max(64).optional(),
  /** Faux : l'initiative est chiffrée en un seul build, sans lots (les lots à planifier sont retirés). */
  avecLots: z.boolean(),
  /** Calendrier du projet (début et durée) ; absent : inchangé. */
  calendrier: z.strictObject({ debut: Trimestre, duree: DureeTrimestres }).optional(),
  lots: z.array(LotSaisi).max(50),
  /** Build saisi, sans lots uniquement ; le détail passe par `definirSousEnveloppes`. */
  build: MontantEuros.nullable().optional(),
})
export type EntreeEnregistrerLots = Omit<z.input<typeof EntreeEnregistrerLots>, 'id'> & { id: IniId }

/** Le build saisi devient l'unique sous-enveloppe d'une initiative sans lots ; plusieurs sous-enveloppes : refus (`build_ambigu`). */
export const buildSansLots = (sous: readonly SousEnveloppe[], build: number): Result<readonly SousEnveloppe[], ErreurCommande> => {
  if (sous.length === 0) return ok(build === 0 ? sous : [{ libelle: null, montant: build, nature: 'capex', source: 'interne' }])
  const seule = sous[0]
  if (sous.length === 1 && seule !== undefined) return ok([{ ...seule, montant: build }])
  return err(validation('build', 'build_ambigu'))
}

type Saisie = z.output<typeof EntreeEnregistrerLots>
type LotEntree = Saisie['lots'][number]

const lotModifie = (l: LotInitiative, s: LotEntree): LotInitiative => ({
  ...l, titre: s.titre,
  ...(s.livrables === undefined ? {} : { livrables: s.livrables }),
  ...(s.dureeTrimestres === undefined ? {} : { dureeTrimestres: s.dureeTrimestres }),
  ...(s.demarrage === undefined ? {} : { demarrage: s.demarrage }),
  ...(s.equipe === undefined ? {} : { equipe: s.equipe === '' ? null : s.equipe }),
  ...(s.chargeJh === undefined ? {} : { chargeJh: s.chargeJh }),
  ...(s.budget === undefined ? {} : { budget: null }),
})

/** Les lots après saisie : modifiés, retirés (à planifier), abandonnés (commencés) ou refusés (livrés) ; puis les nouveaux, ID outillés. */
const lotsApres = (i: Initiative, saisie: Saisie): Result<{ lots: LotInitiative[]; compteur: number; budgets: Map<string, number | null> }, ErreurCommande> => {
  const budgets = new Map<string, number | null>()
  const connus = new Set(i.lots.map((l) => l.id))
  const demandes = saisie.lots.flatMap((l) => (l.id === undefined ? [] : [l.id]))
  for (const id of demandes) if (!connus.has(id)) return err({ code: 'objet_introuvable', id })
  if (new Set(demandes).size !== demandes.length) return err(validation('lots', 'lot_en_double'))
  const lots: LotInitiative[] = []
  for (const l of i.lots) {
    const s = saisie.lots.find((x) => x.id === l.id)
    if (s !== undefined) {
      lots.push(lotModifie(l, s))
      if (s.budget !== undefined) budgets.set(l.id, s.budget)
    }
    else if (!suppressionLotPermise(l)) {
      const t = verifierTransitionLot(l, 'abandonne')
      if (!t.ok) return err({ code: 'etat_incompatible', id: l.id, statut: l.statut })
      lots.push({ ...l, statut: t.valeur })
    }
  }
  let compteur = i.compteurLots
  for (const s of saisie.lots) {
    if (s.id !== undefined) continue
    const id = idLotSuivant({ ...i, compteurLots: compteur })
    compteur += 1
    if (s.budget !== undefined) budgets.set(id, s.budget)
    lots.push({
      id, titre: s.titre, statut: statutInitialLot(i), livrables: s.livrables ?? null, dureeTrimestres: s.dureeTrimestres ?? null, liens: [],
      taille: null, chargeJh: s.chargeJh ?? null, confiance: null, livreLe: null, demarrage: s.demarrage ?? null, equipe: s.equipe === '' ? null : (s.equipe ?? null), budget: null,
    })
  }
  return ok({ lots, compteur, budgets })
}

/**
 * Budget d'un lot saisi en un montant (RG-BUD-01) : il devient la ligne `capex, interne` rattachée au lot, qui remplace ses lignes d'avant. Quand au moins un lot est budgété,
 * le build n'est plus saisi à part : les lignes sans lot (hors rallonges accordées) disparaissent, la somme des lots les remplace. Les lignes d'un lot abandonné ou supprimé restent
 * (historique) tant que le lot existe ; celles d'un lot retiré de la saisie (à planifier) partent avec lui : le build suit ce que l'écran montre.
 */
const budgetsParLot = (sous: readonly SousEnveloppe[], lots: readonly LotInitiative[], budgets: ReadonlyMap<string, number | null>): readonly SousEnveloppe[] => {
  if (budgets.size === 0) return sous
  const ids = new Set(lots.map((l) => l.id as string))
  const gardees = sous
    .filter((s) => budgets.size === 0 || s.lot !== undefined || s.rallonge !== undefined)
    .filter((s) => s.lot === undefined || (ids.has(s.lot) && !budgets.has(s.lot)))
  const posees: SousEnveloppe[] = [...budgets].flatMap(([lot, montant]) => (montant === null || montant === 0 ? [] : [{ libelle: null, montant, nature: 'capex' as const, source: 'interne' as const, lot: lot as LotIniId }]))
  return [...gardees, ...posees]
}

export const enregistrerLots =
  (deps: DepsEcriture) =>
  async (entree: EntreeEnregistrerLots): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeEnregistrerLots.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const saisie = lu.data
    if (!saisie.avecLots && saisie.lots.length > 0) return err(validation('lots', 'lots_sans_objet'))
    if (saisie.build !== undefined || saisie.lots.some((l) => l.budget !== undefined && l.budget !== null)) {
      const actif = exigerBudget(deps)
      if (!actif.ok) return actif
    }
    for (const l of saisie.lots) {
      const dates = lireDates({ demarrage: l.demarrage, equipe: l.equipe, chargeJh: l.chargeJh })
      if (!dates.ok) return dates
      const verifiee = await verifierSaisieLot(deps, dates.valeur)
      if (!verifiee.ok) return verifiee
      const borne = await verifierDureeLot(deps, l.dureeTrimestres ?? null)
      if (!borne.ok) return borne
    }
    if (saisie.calendrier !== undefined) {
      const borne = await verifierDureeLot(deps, saisie.calendrier.duree)
      if (!borne.ok) return borne
    }
    return modifierInitiative(deps, 'enregistrerLots', saisie.id, saisie.empreinte, { ...SIENNES, sansBudget: true }, async (i) => {
      const nouveaux = lotsApres(i, saisie)
      if (!nouveaux.ok) return nouveaux
      let apres: Initiative = { ...i, lots: nouveaux.valeur.lots, compteurLots: nouveaux.valeur.compteur }
      if (!saisie.avecLots && apres.lots.some((l) => l.statut !== 'abandonne')) return err(validation('lots', 'lots_engages'))
      // Le build : somme des lots quand tous en ont un (RG-PB-03), sinon le build saisi sans lots.
      let sous: readonly SousEnveloppe[] = i.sousEnveloppes
      if (!saisie.avecLots) {
        if (saisie.build !== undefined && saisie.build !== null) {
          const b = buildSansLots(sous, saisie.build)
          if (!b.ok) return b
          sous = b.valeur
        }
      } else sous = budgetsParLot(i.sousEnveloppes, apres.lots, nouveaux.valeur.budgets)
      if (JSON.stringify(sous) !== JSON.stringify(i.sousEnveloppes)) {
        const ouvert = await exerciceModifiable(deps, undefined)
        if (!ouvert.ok) return ouvert
        apres = { ...apres, sousEnveloppes: [...sous], coutTotalAlloue: await alloueApresRechiffrage(deps, i, [...sous], undefined) }
      }
      if (saisie.calendrier !== undefined) {
        const r = await resoudreSurInitiative(deps, apres, { mode: 'debut', debut: saisie.calendrier.debut, duree: saisie.calendrier.duree })
        if (!r.ok) return r
        return ok(r.valeur.apres)
      }
      // Sans calendrier fourni, la durée ne descend pas sous la somme des lots.
      const taille = tailleApresChangementDeLots(i, apres)
      const base = taille === null ? apres : { ...apres, dureeTrimestres: taille }
      // Un lot qui démarre avant le chantier avance son démarrage (même écriture) ; la fin suit l'étendue des lots.
      const avance = calendrierApresChangementDeLots(base)
      return ok(avance === null ? base : { ...base, demarrage: avance.demarrage, dureeTrimestres: avance.dureeTrimestres })
    }, 'Planning et lots')
  }
