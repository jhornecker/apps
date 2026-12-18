import {
  AppId, avecCompletude, CategorieInitiative, compacterWsjf, fusionnerWsjf, DateSouhaitee, DureeTrimestres, EnjId, err, IniId, ok, PersonneDesignee, QUESTIONS_QUALIFICATION, Valeur,
  type Initiative, type Lien, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { invalide, modifierInitiative, SIENNES } from './budget-initiative.ts'
import { lireSaisieValeur } from './valeur.ts'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

// Création et reprise de la demande d'opportunité par le wizard (UX-E40, LLD wizards-porteur-serveur § 4.9, W3) : les mêmes blocs, une seule écriture, tout ou rien.
// Enjeux servis (0 à 3, liens directs `sert`, RG-IEJ-03 : un enjeu abandonné est refusé), applications touchées (0 à 20, lien `touche`) et réponses de
// la Qualification saisies par la personne. Rien n'est écrit si l'un des blocs est refusé.

export const BLOCS_BORNES = { enjeux: 3, applications: 20 } as const

export const ReponseQualificationSaisie = z.strictObject({ question: z.enum(QUESTIONS_QUALIFICATION), reponse: z.string().trim().min(1).max(2000) })

export const BlocsOpportunite = {
  enjeux: z.array(EnjId).max(BLOCS_BORNES.enjeux).optional(),
  applications: z.array(AppId).max(BLOCS_BORNES.applications).optional(),
  qualification: z.array(ReponseQualificationSaisie).max(QUESTIONS_QUALIFICATION.length).optional(),
  /** Valeur déclarée à la création : notes (1 à 5) des quatre axes, taille (1, 2, 3, 5, 8) et valeur attendue, comme `noterValeur`. */
  valeurDeclaree: z.strictObject({
    valeurMetier: z.number().nullable().optional(), urgence: z.number().nullable().optional(), reductionRisque: z.number().nullable().optional(), effetLevier: z.number().nullable().optional(),
    taille: z.number().nullable().optional(), valeurAttendue: z.string().max(2000).nullable().optional(),
  }).optional(),
  /** Trimestre souhaité de démarrage (`dateSouhaitee`) ; la date ferme se pose ensuite à la porte B. */
  demarrage: DateSouhaitee.optional(),
  dureeTrimestres: DureeTrimestres.optional(),
} as const

export type BlocsOpportunite = {
  enjeux?: readonly EnjId[] | undefined
  applications?: readonly AppId[] | undefined
  qualification?: readonly { question: (typeof QUESTIONS_QUALIFICATION)[number]; reponse: string }[] | undefined
  valeurDeclaree?: { valeurMetier?: number | null | undefined; urgence?: number | null | undefined; reductionRisque?: number | null | undefined; effetLevier?: number | null | undefined; taille?: number | null | undefined; valeurAttendue?: string | null | undefined } | undefined
}

const sansDoublon = <T>(l: readonly T[]): boolean => new Set(l).size === l.length

/** Les cibles existent ; un enjeu abandonné est refusé (RG-IEJ-03), une application inconnue aussi. */
export const verifierBlocs = async (deps: DepsEcriture, blocs: BlocsOpportunite): Promise<Result<null, ErreurCommande>> => {
  if (blocs.enjeux !== undefined) {
    if (!sansDoublon(blocs.enjeux)) return err(validation('enjeux', 'doublon'))
    for (const id of blocs.enjeux) {
      const e = await deps.depot.lire(id)
      if (!e.ok) return err({ code: 'objet_introuvable', id })
      if (e.valeur.type === 'enjeu' && e.valeur.statut === 'abandonne') return err(validation('enjeux', 'enjeu_abandonne'))
    }
  }
  if (blocs.applications !== undefined) {
    if (!sansDoublon(blocs.applications)) return err(validation('applications', 'doublon'))
    for (const id of blocs.applications) if (!(await deps.depot.lire(id)).ok) return err({ code: 'objet_introuvable', id })
  }
  if (blocs.valeurDeclaree !== undefined) {
    const v = lireSaisieValeur(blocs.valeurDeclaree)
    if (!v.ok) return v
  }
  if (blocs.qualification !== undefined && !sansDoublon(blocs.qualification.map((q) => q.question))) return err(validation('qualification', 'doublon'))
  return ok(null)
}

/** Les liens après le bloc : le bloc donné remplace les liens directs de son type, les autres liens restent. */
export const liensApresBlocs = (liens: readonly Lien[], blocs: BlocsOpportunite): readonly Lien[] => {
  let apres = liens
  if (blocs.enjeux !== undefined) {
    const voulus = new Set<string>(blocs.enjeux)
    const gardes = apres.filter((l) => l.type !== 'sert' || !String(l.cible).startsWith('ENJ-') || voulus.has(l.cible))
    const presents = new Set(gardes.filter((l) => l.type === 'sert').map((l) => l.cible))
    apres = [...gardes, ...blocs.enjeux.filter((e) => !presents.has(e)).map((cible) => ({ type: 'sert' as const, cible, couverture: null }))]
  }
  if (blocs.applications !== undefined) {
    const voulues = new Set<string>(blocs.applications)
    const gardes = apres.filter((l) => l.type !== 'touche' || voulues.has(l.cible))
    const presentes = new Set(gardes.filter((l) => l.type === 'touche').map((l) => l.cible))
    apres = [...gardes, ...blocs.applications.filter((a) => !presentes.has(a)).map((cible) => ({ type: 'touche' as const, cible, nature: 'modifie' as const }))]
  }
  return apres
}

/** Les réponses saisies par la personne sont validées avec leur trace (origine « personne »). */
export const qualificationApresBlocs = (actuelle: Initiative['qualification'], blocs: BlocsOpportunite, par: string, le: string): Initiative['qualification'] => {
  if (blocs.qualification === undefined) return actuelle
  const maj = { ...actuelle }
  for (const q of blocs.qualification) maj[q.question] = { ...maj[q.question], reponse: q.reponse, valide: true, trace: { par, le, origine: 'personne' }, citation: null }
  return maj
}

/** Notes, taille et valeur attendue du bloc `valeurDeclaree`, appliquées comme `noterValeur` (une seule règle de lecture). */
export const valeurApresBlocs = (i: Pick<Initiative, 'wsjf' | 'valeur'>, blocs: BlocsOpportunite): Pick<Initiative, 'wsjf' | 'valeur'> => {
  if (blocs.valeurDeclaree === undefined) return i
  const lue = lireSaisieValeur(blocs.valeurDeclaree)
  if (!lue.ok) return i
  const { notes, valeurAttendue } = lue.valeur
  return { wsjf: compacterWsjf(fusionnerWsjf(i.wsjf, notes)), valeur: { ...i.valeur, ...(valeurAttendue === undefined ? {} : { valeurAttendue }) } }
}

export const EntreeCompleterOpportunite = z.strictObject({
  id: IniId,
  empreinte: z.string().min(1).max(64),
  titre: z.string().trim().min(1).max(200).optional(),
  corps: z.string().max(20_000).optional(),
  categorie: CategorieInitiative.optional(),
  sponsor: z.string().max(200).nullable().optional(),
  porteur: PersonneDesignee.optional(),
  portefeuille: z.string().max(60).nullable().optional(),
  valeur: Valeur.omit({ cout: true }).partial().optional(),
  ...BlocsOpportunite,
})
export type EntreeCompleterOpportunite = Omit<z.input<typeof EntreeCompleterOpportunite>, 'id'> & { id: IniId }

/** Reprise de la demande d'opportunité (« Compléter la demande ») : mêmes blocs que la création, une écriture, une ligne d'historique. */
export const completerOpportunite =
  (deps: DepsEcriture) =>
  async (entree: EntreeCompleterOpportunite): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeCompleterOpportunite.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const s = lu.data
    const verifies = await verifierBlocs(deps, s)
    if (!verifies.ok) return verifies
    return modifierInitiative(deps, 'completerOpportunite', s.id, s.empreinte, { ...SIENNES, sansBudget: true }, (i) => {
      const jour = deps.horloge.aujourdhui()
      const par = deps.identite.utilisateur()?.id ?? 'inconnu'
      const base = valeurApresBlocs(i, s)
      const valeur = s.valeur === undefined ? base.valeur : { ...base.valeur, ...Object.fromEntries(Object.entries(s.valeur).filter(([, v]) => v !== undefined)) }
      const apres: Initiative = {
        ...i,
        ...(s.titre === undefined ? {} : { titre: s.titre }),
        ...(s.corps === undefined ? {} : { corps: s.corps }),
        ...(s.categorie === undefined ? {} : { categorie: s.categorie }),
        ...(s.sponsor === undefined ? {} : { sponsor: s.sponsor }),
        ...(s.porteur === undefined ? {} : { porteur: s.porteur }),
        ...(s.portefeuille === undefined ? {} : { portefeuille: s.portefeuille }),
        ...(s.demarrage === undefined || i.demarrage !== null ? {} : { dateSouhaitee: s.demarrage }),
        ...(s.dureeTrimestres === undefined ? {} : { dureeTrimestres: s.dureeTrimestres }),
        valeur: valeur as Valeur,
        wsjf: base.wsjf,
        liens: [...liensApresBlocs(i.liens, s)],
        qualification: qualificationApresBlocs(i.qualification, s, par, jour),
      }
      return ok(avecCompletude(apres))
    }, 'Demande d\'opportunité complétée')
  }
