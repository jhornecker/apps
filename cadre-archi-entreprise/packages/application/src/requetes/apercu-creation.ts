import {
  buildDeInitiative, etapesCreation, err, initiativesProchesDuCandidat, medianeBasse, motsDe, niveauValeur, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, QUESTIONS_QUALIFICATION,
  qualificationDuBrouillon, quadrantCoutValeur, TAILLES_TSHIRT, tjmInterne, Trimestre, trimestresProposes, type BrouillonCreation, type EtapeCreation, type EtapeCreationVue, type Initiative,
  type QuadrantCoutValeur, type Result, type Wsjf,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { budgetActif } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tousVisibles } from './commun.ts'
import { exerciceParDefaut } from './exercice.ts'
import { exerciceCalculDepuis } from './tjm-exercice.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'
import type { ParametrageDirections } from '../ports/parametrage-directions.ts'

// Aperçu de la création d'une opportunité (UX-E40, LLD wizards § 4.8) : tout ce que le wizard affichait par simulation (étapes complètes, « n sur 10 », titre voisin,
// applications proposées, « où il se place », trimestres proposés, directions) est calculé ici, sur le brouillon. N'écrit rien.

export const DUREE_MAX_WIZARD = 8

export const SchemaApercuCreation = z.strictObject({
  titre: z.string().max(200).default(''),
  description: z.string().max(20_000).optional(),
  portefeuille: z.string().max(60).nullable().default(null),
  sponsor: z.string().max(200).nullable().default(null),
  nature: z.enum(['nouveau_produit', 'evolution', 'remplacement', 'tactique']).nullable().default(null),
  applications: z.array(z.string().max(20)).max(20).default([]),
  enjeux: z.array(z.string().max(20)).max(3).default([]),
  taille: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(5), z.literal(8)]).nullable().default(null),
  notes: z.strictObject({ valeurMetier: z.number().int().min(1).max(5).optional(), urgence: z.number().int().min(1).max(5).optional(), reductionRisque: z.number().int().min(1).max(5).optional(), effetLevier: z.number().int().min(1).max(5).optional() }).default({}),
  reponses: z.partialRecord(z.enum(QUESTIONS_QUALIFICATION), z.string().max(2000)).default({}),
  demarrage: Trimestre.nullable().default(null),
  duree: z.number().int().min(1).max(DUREE_MAX_WIZARD).nullable().default(null),
  /** Reprise d'une initiative existante (« Compléter la demande d'opportunité ») : le brouillon est lu depuis elle, ce que la saisie porte l'emporte. */
  reprise: z.string().regex(/^INI-\d{3,}$/).optional(),
})
export type EntreeApercuCreation = z.input<typeof SchemaApercuCreation>

export type PlacementCreation = {
  readonly niveau: number | null
  /** Ordre de grandeur en euros : jours de la taille × TJM interne du portefeuille (jamais un chiffrage ni une ligne de budget). */
  readonly cout: number | null
  readonly quadrant: QuadrantCoutValeur | null
  readonly points: readonly { readonly cout: number; readonly valeur: number }[]
}

export type ApercuCreation = {
  readonly etapes: readonly EtapeCreationVue[]
  readonly qualification: { readonly repondues: number; readonly total: number; readonly manquantes: readonly { readonly question: string; readonly origine: string }[] }
  readonly voisines: readonly { readonly id: string; readonly titre: string; readonly statut: string; readonly proximite: 'tres' | 'peu' }[]
  readonly applications: readonly { readonly id: string; readonly titre: string }[]
  readonly placement: PlacementCreation
  readonly trimestresProposes: readonly Trimestre[]
  readonly dureeMax: number
  readonly directions: readonly { readonly code: string; readonly libelle: string }[]
  readonly titreReprise: { readonly id: string; readonly titre: string } | null
  readonly etapeReprise: EtapeCreation | null
}

type DepsCreation = DepsPortefeuilles & { directions?: ParametrageDirections | undefined }

const brouillonDeInitiative = (i: Initiative): BrouillonCreation => {
  const n = niveauValeur(i.wsjf)
  return {
    titre: i.titre, sponsor: i.sponsor, categorie: i.categorie,
    enjeux: i.liens.filter((l) => l.type === 'sert' && String(l.cible).startsWith('ENJ-')).length,
    applications: i.liens.filter((l) => l.type === 'touche').length,
    notes: n.comptees, taille: i.wsjf?.taille ?? null, demarrage: i.demarrage ?? i.dateSouhaitee, duree: i.dureeTrimestres,
    reponses: Object.fromEntries(QUESTIONS_QUALIFICATION.map((q) => [q, i.qualification[q].valide ? (i.qualification[q].reponse ?? '') : ''])),
  }
}

export const previsualiserCreation =
  (deps: DepsCreation) =>
  async (entree: EntreeApercuCreation): Promise<Result<ApercuCreation, ErreurCommande>> => {
    const acces = autoriser(deps, 'previsualiserCreation')
    if (!acces.ok) return acces
    const lu = SchemaApercuCreation.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const e = lu.data
    const initiatives = await tousVisibles(deps, 'initiative')
    const reprise = e.reprise === undefined ? undefined : initiatives.find((i) => i.id === e.reprise)
    if (e.reprise !== undefined && reprise === undefined) return err({ code: 'objet_introuvable', id: e.reprise })

    const brouillon: BrouillonCreation = {
      titre: e.titre, sponsor: e.sponsor, categorie: e.nature, enjeux: e.enjeux.length, applications: e.applications.length,
      notes: Object.keys(e.notes).length, taille: e.taille, demarrage: e.demarrage, duree: e.duree, reponses: e.reponses,
    }
    const qualification = qualificationDuBrouillon(brouillon)

    // Titre voisin : même score et même seuil que les doublons (applications, enjeux, portefeuille, sponsor, mots) ; la reprise ne se propose pas elle-même.
    const candidates = initiatives.filter((i) => i.id !== e.reprise).map((i) => ({ id: i.id, titre: i.titre, statut: i.statut, portefeuille: i.portefeuille ?? null, sponsor: i.sponsor ?? null, liens: i.liens, lots: [] as { statut: string; liens: { type: string; cible: string }[] }[] }))
    const liens = [...e.enjeux.map((cible) => ({ type: 'sert', cible, attributs: {} })), ...e.applications.map((cible) => ({ type: 'touche', cible, attributs: {} }))]
    const voisines = e.titre.trim() === '' ? [] : initiativesProchesDuCandidat({ titre: e.titre, portefeuille: e.portefeuille, sponsor: e.sponsor, liens, lots: [] } as never, candidates as never)
      .flatMap((p) => { const x = initiatives.find((i) => i.id === p.id); return x === undefined ? [] : [{ id: x.id, titre: x.titre, statut: x.statut, proximite: p.proximite }] })

    // Applications proposées : mots du titre et de la description en commun avec le titre d'une application visible, pas déjà choisie (3 au plus).
    const mots = new Set(motsDe(`${e.titre} ${e.description ?? ''}`))
    const applications = mots.size === 0 ? [] : (await tousVisibles(deps, 'application'))
      .filter((a) => !e.applications.includes(a.id) && motsDe(a.titre).some((m) => mots.has(m))).slice(0, 3).map((a) => ({ id: a.id, titre: a.titre }))

    const parametrage = (await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))).parametrage
    const exercices = budgetActif(deps) ? await tousVisibles(deps, 'exercice') : []
    const choisi = exerciceParDefaut(exercices)
    const exercice = choisi === undefined ? undefined : exerciceCalculDepuis(choisi, parametrage)
    const niveau = niveauValeur({ valeurMetier: e.notes.valeurMetier ?? null, urgence: e.notes.urgence ?? null, reductionRisque: e.notes.reductionRisque ?? null, effetLevier: e.notes.effetLevier ?? null, taille: null } as Wsjf).valeur
    const jours = e.taille === null ? null : parametrage.parametresCaf.taillesJh[TAILLES_TSHIRT[e.taille]]
    const tjm = tjmInterne(exercice?.tjm ?? { global: { interne: 700, externe: null }, portefeuilles: {}, equipes: {} } as never, { portefeuille: e.portefeuille }).valeur
    const cout = jours === null || jours === undefined ? null : jours * tjm
    const points = initiatives
      .filter((i) => e.portefeuille === null || i.portefeuille === e.portefeuille)
      .flatMap((i) => { const c = buildDeInitiative(i).montant; const v = niveauValeur(i.wsjf).valeur; return c !== null && c > 0 && v !== null ? [{ cout: c, valeur: v }] : [] })
    const mediane = medianeBasse(points.map((p) => p.cout))
    const quadrant = cout === null || niveau === null || mediane === null ? null : quadrantCoutValeur(niveau, cout, mediane)

    const directions = ((await deps.directions?.lire())?.parametrage.directions ?? []).filter((d) => d.active).map((d) => ({ code: d.code, libelle: d.libelle }))
    const etapeReprise = reprise === undefined ? null : (etapesCreation(brouillonDeInitiative(reprise)).find((x) => x.code !== 'recapitulatif' && !x.complete)?.code ?? 'recapitulatif')
    return ok({
      etapes: etapesCreation(brouillon),
      qualification: { repondues: qualification.repondues, total: qualification.total, manquantes: qualification.manquantes },
      voisines, applications, placement: { niveau, cout, quadrant, points },
      trimestresProposes: trimestresProposes(deps.horloge.aujourdhui()), dureeMax: DUREE_MAX_WIZARD, directions,
      titreReprise: reprise === undefined ? null : { id: reprise.id, titre: reprise.titre }, etapeReprise,
    })
  }
