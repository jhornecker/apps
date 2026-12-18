import {
  buildDeInitiative, coherenceCharge, controleSousEnveloppes, DELAI_INSCRIPTION_JOURS_DEFAUT, err, etatQualification, inscriptionsCloses, IniId, limiteInscriptionSeance, lotsActifs,
  ok, placementsDeInitiative, porteNonPassee, proposerPrevisions, trimestresProposes, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, type Initiative, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import { capaciteActive, budgetActif } from '../extensions.ts'
import { PERMISSIONS } from '../securite/permissions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tousVisibles } from './commun.ts'
import { previsualiserChargeEquipes } from './apercu-charge-equipes.ts'
import { revuesDe, type RevueVue, type SeancePossibleVue } from './revues-vue.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

// Lecture de la préparation d'une porte (UX-E40, LLD wizards § 4.1) : tout ce que les wizards des portes A et B affichent, calculé par le serveur. N'écrit rien.

export const EntreePreparationPorte = z.strictObject({ id: IniId, porte: z.enum(['a', 'b']) })
export type EntreePreparationPorte = z.infer<typeof EntreePreparationPorte>

const GROUPES = {
  porte_a: ['qualification', 'valeur', 'objectifs', 'complexite', 'macro_chiffrage'],
  planifier: ['lots', 'portefeuille_origine'],
  chiffrer: ['valeur_declaree', 'charge_transverse'],
  documenter: ['cadrage', 'hld', 'analyse_secu', 'conformite'],
  architecture: ['archi_simple', 'archi_complete', 'avis_archi'],
} as const
export type GroupeEtape = keyof typeof GROUPES | 'inscription'
const groupeDe = (code: string): GroupeEtape => (Object.entries(GROUPES).find(([, codes]) => (codes as readonly string[]).includes(code))?.[0] as GroupeEtape | undefined) ?? 'inscription'

const DOCUMENTS = [{ code: 'hld', champ: 'hld' }, { code: 'analyse_secu', champ: 'securite' }, { code: 'conformite', champ: 'conformite' }] as const

export type SeanceInscription = SeancePossibleVue & { readonly limiteInscription: string; readonly inscriptionsCloses: boolean }

export const lirePreparationPorte =
  (deps: DepsPortefeuilles) =>
  async (entree: EntreePreparationPorte): Promise<Result<Record<string, unknown>, ErreurCommande>> => {
    const acces = autoriser(deps, 'lirePreparationPorte', entree.id)
    if (!acces.ok) return acces
    const visibles = await tousVisibles(deps, 'initiative')
    const i: Initiative | undefined = visibles.find((x) => x.id === entree.id)
    if (i === undefined) return err({ code: 'objet_introuvable', id: entree.id })
    const aujourdhui = deps.horloge.aujourdhui()
    const vues = await revuesDe(deps, i, acces.valeur)
    const revue: RevueVue | null = [...vues.revues].reverse().find((r) => r.type === entree.porte && r.trancheeLe === null) ?? null
    const parametrage = (await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))).parametrage

    const porteANonPassee = entree.porte === 'b' && porteNonPassee(i, 'a')
    const etapes = (revue?.attendus ?? []).map((a) => ({ code: a.code, statut: a.statut, groupe: groupeDe(a.code), complete: a.statut === 'fourni' }))
    const placements = placementsDeInitiative({ id: i.id, statut: i.statut, demarrage: i.demarrage ?? null, dureeTrimestres: i.dureeTrimestres ?? null, lots: i.lots })
    const lots = lotsActifs(i.lots).map((l) => ({
      id: l.id, titre: l.titre ?? '', debut: l.demarrage ?? null, duree: placements[l.id]?.duree ?? l.dureeTrimestres ?? 1, equipe: l.equipe ?? null, budget: l.budget ?? null, ...(capaciteActive(deps) ? { chargeJh: l.chargeJh ?? null } : {}),
      placement: placements[l.id] ?? null,
    }))
    const peutCharge = acces.valeur.roles.some((r) => (PERMISSIONS.previsualiserChargeEquipes as readonly string[]).includes(r))
    const charge = !peutCharge ? null : await previsualiserChargeEquipes(deps)({ id: i.id, avecLots: lots.length > 0, demarrage: i.demarrage ?? null, dureeTrimestres: i.dureeTrimestres ?? null, equipe: i.equipe ?? null,
      lots: lots.map((l) => ({ id: l.id, titre: l.titre === '' ? 'Lot' : l.titre, debut: l.debut ?? 'a_la_suite', dureeTrimestres: l.duree as never, equipe: l.equipe, budget: l.budget })) })
    const delai = DELAI_INSCRIPTION_JOURS_DEFAUT
    const avecLimite = (s: SeancePossibleVue): SeanceInscription => { const limite = limiteInscriptionSeance({ date: s.date }, delai); return { ...s, limiteInscription: limite, inscriptionsCloses: inscriptionsCloses(aujourdhui, limite) } }
    const dernierA = [...vues.revues].reverse().find((r) => r.type === 'a' && r.etat === 'franchie')
    return ok({
      porte: entree.porte, revue: revue?.id ?? null, porteANonPassee, etapes,
      qualification: etatQualification(i),
      calendrier: { demarrage: i.demarrage ?? null, duree: i.dureeTrimestres ?? null, trimestresProposes: trimestresProposes(aujourdhui, 8), dureeMax: 8 },
      lots: { avecLots: lots.length > 0, lots, build: buildDeInitiative(i), equipesProposees: parametrage.equipes.filter((q) => q.active).map((q) => ({ code: q.code, libelle: q.libelle, portefeuille: q.portefeuille ?? null })) },
      charge: charge !== null && charge.ok ? charge.valeur : null,
      chiffrage: !budgetActif(deps) ? null : {
        reference: { genre: dernierA === undefined ? 'estimation_initiale' : 'porte_a', build: buildDeInitiative(i).montant, taille: i.wsjf?.taille ?? null },
        build: buildDeInitiative(i), previsions: proposerPrevisions(i), sousEnveloppes: i.sousEnveloppes, controleSousEnveloppes: controleSousEnveloppes(i),
      },
      documents: DOCUMENTS.map((d) => ({ code: d.code, fourni: i.documentsGouvernance[d.champ] !== null, lien: i.documentsGouvernance[d.champ]?.url ?? null })),
      documentsFournis: DOCUMENTS.filter((d) => i.documentsGouvernance[d.champ] !== null).length,
      complexite: { proposee: i.complexiteProposee, validee: i.complexite },
      seances: { porte: (revue?.seancesPossibles ?? []).map(avecLimite), avis: (revue?.avisPrealable.seancesPossibles ?? []).map(avecLimite) },
      inscription: { geste: revue?.gestes.modifier ?? null, mode: 'directe' },
      coherence: coherenceCharge(i),
    })
  }
