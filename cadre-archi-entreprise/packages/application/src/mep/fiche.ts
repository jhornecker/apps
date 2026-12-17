import {
  estPersonneDesignee, ficheDePassage, LigneChecklist, MODELE_CADRE, objetVisible,
  type ChecklistFigee, type CompteursChecklist, type ContexteFiche, type Initiative, type Instance, type IniId, type ModeleChecklistMep, type Nc, type PersonneDesignee,
  type PointChecklist, type QuiRemplit, type Release, type Passage, type DateIso, type RelIniId,
} from '@cadre/domaine'
import { z } from 'zod'
import { extensionsActives, type DepsExtensions } from '../extensions.ts'
import type { Index } from '../ports/index-objets.ts'
import type { ParametrageChecklistMep } from '../ports/parametrage-checklist-mep.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { tous } from '../requetes/commun.ts'
import { PERMISSIONS } from '../securite/permissions.ts'

// Fiche de passage d'une version devant le comité de mise en production (UX-E37, LLD `docs/lld/seance-mep.md`) : le serveur lit le modèle du client, le contexte
// (NC ouvertes, autres versions du même soir), calcule les lignes par `ficheDePassage` (domaine) et sert les gestes avec la même fonction que le contrôle des commandes.

export type DepsModeleMep = { readonly parametrageChecklistMep?: ParametrageChecklistMep | undefined }

/** Modèle en vigueur : le fichier valide, sinon le dernier valide, sinon le modèle Cadre. Ne lève jamais. */
export const modeleMep = async (deps: DepsModeleMep): Promise<ModeleChecklistMep> => (deps.parametrageChecklistMep === undefined ? MODELE_CADRE : (await deps.parametrageChecklistMep.lire()).modele)

/** Ce qui est lu une fois pour toutes les fiches d'une réponse : modèle, initiatives (les lisibles par l'utilisateur) et NC. */
export type ReferenceFiche = {
  readonly modele: ModeleChecklistMep
  readonly initiatives: readonly Initiative[]
  readonly lisibles: ReadonlySet<IniId>
  readonly ncs: readonly Nc[]
}

export const chargerReferenceFiche = async (deps: DepsModeleMep & DepsExtensions & { readonly index: Index }): Promise<ReferenceFiche> => {
  const extensions = extensionsActives(deps)
  const initiatives = (await tous(deps.index, 'initiative')).filter((i) => i.releases.length > 0)
  return {
    modele: await modeleMep(deps),
    initiatives,
    lisibles: new Set(initiatives.filter((i) => objetVisible(i as { type: string }, extensions)).map((i) => i.id)),
    ncs: await tous(deps.index, 'nc'),
  }
}

/** Contexte de la fiche d'une release (Q3 : toutes les NC non levées qui concernent l'initiative ; autres versions du même soir, nommées si lisibles). */
export const contexteFiche = (ref: ReferenceFiche, ini: Pick<Initiative, 'id'>, release: Pick<Release, 'id' | 'prevue'>): ContexteFiche => {
  const ncOuvertes = ref.ncs.filter((n) => n.statut !== 'levee' && n.liens.some((l) => l.type === 'concerne' && l.cible === ini.id)).map((n) => n.id).sort()
  const autresVersions: { initiative: IniId; version: string }[] = []
  let nonLisibles = 0
  if (release.prevue !== null) {
    for (const i of ref.initiatives) {
      for (const r of i.releases) {
        if (r.id === release.id || r.prevue !== release.prevue) continue
        if (ref.lisibles.has(i.id)) autresVersions.push({ initiative: i.id, version: r.version })
        else nonLisibles += 1
      }
    }
  }
  return { ncOuvertes, autresVersions, nonLisibles }
}

/** Calcule la fiche d'un passage telle qu'elle serait sans figeage (utilisée au verdict, pour figer). */
export const ficheCalculee = (ref: ReferenceFiche, ini: Initiative, release: Release, passage: Pick<Passage, 'reponses' | 'ajouts'>): ReturnType<typeof ficheDePassage> =>
  ficheDePassage(ref.modele, ini, release, { reponses: passage.reponses, ajouts: passage.ajouts, figee: null }, contexteFiche(ref, ini, release))

// --- Droits (LLD § 3, Q2) ---

/** Rôle de l'utilisateur dans la séance : l'animateur est celui qu'elle désigne, sinon celui qui l'a planifiée. */
const estAnimateur = (s: Pick<Instance, 'animateur' | 'creePar'>, u: Utilisateur): boolean => estPersonneDesignee((s.animateur ?? s.creePar) as PersonneDesignee, u.id, u.idAnnuaire)

const estPorteurDe = (i: Pick<Initiative, 'porteur' | 'creePar'>, u: Utilisateur): boolean => u.roles.includes('porteur') && (estPersonneDesignee(i.porteur, u.id, u.idAnnuaire) || i.creePar === u.id)

/**
 * Qui marque un point ou ajoute une entrée. `qui` : celui qui remplit le point (`null` : une entrée ajoutée, `'cadre'` : un point que Cadre coche seul).
 * Séance close : personne. En séance (`tenue`) : architecte, responsable de la production et animateur. Avant la séance : architecte et responsable de la production
 * partout ; le porteur de l'initiative pour ses points `porteur` et ses entrées.
 */
export const peutMarquer = (u: Utilisateur, ini: Pick<Initiative, 'porteur' | 'creePar'>, seance: Pick<Instance, 'statut' | 'animateur' | 'creePar'>, qui: QuiRemplit | 'cadre' | null): boolean => {
  // Le rôle de la matrice (les trois commandes de la fiche partagent les mêmes rôles) : un animateur sans l'un de ces rôles n'a pas le geste, comme `autoriser` le refuse.
  if (!u.roles.some((r) => (PERMISSIONS.marquerPointPassage as readonly string[]).includes(r))) return false
  if (seance.statut === 'close') return false
  if (u.roles.includes('architecte') || u.roles.includes('responsable_production')) return true
  if (seance.statut === 'tenue') return estAnimateur(seance, u)
  return estPorteurDe(ini, u) && (qui === 'porteur' || qui === null)
}

/**
 * Le verdict rendu fige la fiche : on la modifie encore tant que la séance est en cours (le verdict se refait), plus avant. Une initiative clôturée ou abandonnée
 * ne se modifie plus (même règle que `refuserSiFinal` dans les commandes).
 */
export const fichemodifiable = (ini: Pick<Initiative, 'statut'>, passage: Pick<Passage, 'figee'>, seance: Pick<Instance, 'statut'>): boolean =>
  ini.statut !== 'cloturee' && ini.statut !== 'abandonnee' && seance.statut !== 'close' && (passage.figee === null || seance.statut === 'tenue')

/** Qui remplit la ligne, d'après le modèle (`cle` : id du point, `<id>.<document>`, ou `aj_N`). */
const quiDeLigne = (modele: ModeleChecklistMep, l: Pick<LigneChecklist, 'cle' | 'source'>): QuiRemplit | 'cadre' | null => {
  if (l.source === 'ajout') return null
  const p = modele.points.find((x) => x.id === l.cle.split('.')[0])
  if (p === undefined) return 'cadre'
  return p.remplissage.par === 'manuel' ? p.remplissage.qui : 'cadre'
}

// --- Vue servie ---

export const LigneVue = LigneChecklist.extend({ marquable: z.boolean() })
export type LigneVue = z.infer<typeof LigneVue>

export type ReserveVue = { readonly libelle: string; readonly responsable: PersonneDesignee; readonly echeance: DateIso; readonly statut: 'a_faire' | 'fait' }

export type FicheVue = {
  readonly lignes: readonly LigneVue[]
  readonly compteurs: CompteursChecklist
  readonly versionModele: number
  /** Vrai : lignes lues dans la fiche figée au verdict. */
  readonly figee: boolean
  /** Vrai : passage jugé avant UX-E37, sans fiche figée (affichée avec le modèle courant). */
  readonly anterieure: boolean
  readonly reserves: readonly ReserveVue[]
  readonly gestes: { readonly marquer: boolean; readonly ajouterEntree: boolean }
}

export const reservesDe = (seance: Pick<Instance, 'actions'> | undefined, release: RelIniId): readonly ReserveVue[] =>
  (seance?.actions ?? []).flatMap((a) => (a.release === release && a.statut !== 'abandonne' ? [{ libelle: a.libelle, responsable: a.responsable, echeance: a.echeance, statut: a.statut }] : []))

/** La fiche d'un passage, pour l'utilisateur : lignes calculées (ou figées), compteurs, réserves de la séance, gestes permis. */
export const ficheVue = (ref: ReferenceFiche, u: Utilisateur, ini: Initiative, release: Release, passage: Passage, seance: Instance | undefined): FicheVue => {
  const fiche = ficheDePassage(ref.modele, ini, release, passage, contexteFiche(ref, ini, release))
  const droit = seance !== undefined && fichemodifiable(ini, passage, seance)
  const lignes = fiche.lignes.map((l) => ({ ...l, marquable: droit && peutMarquer(u, ini, seance, quiDeLigne(ref.modele, l)) }))
  return {
    lignes, compteurs: fiche.compteurs, versionModele: fiche.versionModele, figee: fiche.figee, anterieure: !fiche.figee && passage.decision !== null,
    reserves: reservesDe(seance, release.id),
    gestes: { marquer: lignes.some((l) => l.marquable), ajouterEntree: droit && peutMarquer(u, ini, seance, null) },
  }
}

export type PointDuModele = PointChecklist
export type FigeeDeFiche = ChecklistFigee
