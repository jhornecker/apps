import { compareDatesIso, etatsPlafond, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, QUESTIONS_QUALIFICATION, type EtatPlafond, type Decision, type DecisionId, type DateIso, type GapId, type IniId, type Initiative, type QuestionQualification, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { dateProposition } from '../historique/proposition.ts'
import { autoriser } from '../securite/autoriser.ts'
import { budgetActif } from '../extensions.ts'
import { joursEntre, tous, tousVisibles } from './commun.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

export const SEUIL_ATTENTE_JOURS = 30

export type Flash = {
  indicateurs: {
    initiativesEnInstruction: number
    decisionsAArbitrer: { total: number; plusDe30Jours: number }
    /** Écarts acceptés (ADR) dont la date de revue est passée et dont la NC n'est pas levée. */
    revuesEcartsEchues: number
    ncOuvertes: { total: number; majeures: number }
    /** Gaps ouverts ou couverts réduits par au moins une initiative active, sur l'ensemble de ces gaps. */
    couvertureGaps: { couverts: number; total: number }
  }
  /** ADR proposés, les plus anciens d'abord. */
  aArbitrer: readonly {
    adr: DecisionId
    titre: string
    attenteJours: number
    initiative: IniId | null
    bloquant: boolean
    requisAvant: string | null
    reports: number
  }[]
  initiativesIncompletes: readonly { id: IniId; titre: string; completude: number; questionsManquantes: readonly QuestionQualification[] }[]
  /** Dette d'architecture, en NC : assumée (acceptées par ADR), subie (ouvertes), en résorption (rattachées à un gap couvert ou résorbé). */
  dette: { assumee: number; subie: number; enResorption: number }
  /** ADR reportés au moins deux fois, avec le nombre de séances passées sans décision. */
  sujetsReportes: readonly { adr: DecisionId; titre: string; reports: number }[]
  /** Portefeuilles dont le nombre de P1 dépasse le plafond : alerte permanente, jamais bloquante ; vide sans l'extension Budget (UX-E12-L4). */
  plafondsP1: readonly EtatPlafond[]
}

const FINALES: ReadonlySet<string> = new Set(['cloturee', 'abandonnee'])
/** Une initiative clôturée a réalisé sa couverture : seule l'abandon la retire du calcul (comme dans la matrice). */
const ABANDONNEE = 'abandonnee'

type DecisionAArbitrer = Flash['aArbitrer'][number]

/** Décisions soumises, de la plus ancienne attente à la plus récente (puis par identifiant). */
const decisionsAArbitrer = async (deps: DepsPortefeuilles, adrs: readonly Decision[], jour: DateIso): Promise<DecisionAArbitrer[]> => {
  const aArbitrer: DecisionAArbitrer[] = []
  for (const adr of adrs.filter((a) => a.statut === 'soumise')) {
    const decide = adr.liens.find((l) => l.type === 'decide_pour')
    aArbitrer.push({
      adr: adr.id,
      titre: adr.titre,
      attenteJours: joursEntre(await dateProposition(deps.depot, adr), jour),
      initiative: decide?.type === 'decide_pour' ? (decide.cible as IniId) : null,
      bloquant: decide?.type === 'decide_pour' ? decide.bloquant : false,
      requisAvant: decide?.type === 'decide_pour' ? decide.requisAvant : null,
      reports: adr.liens.filter((l) => l.type === 'inscrit_a' && l.issue === 'reporte').length,
    })
  }
  return aArbitrer.sort((a, b) => b.attenteJours - a.attenteJours || a.adr.localeCompare(b.adr))
}

/** Gaps visés au niveau « réduit » par une initiative non abandonnée. */
const gapsReduits = (initiatives: readonly Initiative[]): Set<GapId> => {
  const actives = new Set(initiatives.filter((i) => i.statut !== ABANDONNEE).map((i) => i.id as string))
  const reduits = new Set<GapId>()
  for (const i of initiatives) {
    if (!actives.has(i.id)) continue
    for (const l of i.liens) if (l.type === 'vise' && l.niveau === 'reduit') reduits.add(l.cible as GapId)
  }
  return reduits
}

/** Accueil : ce qui attend une action avant la prochaine design authority. Lecture seule, depuis l'index. */
export const flash =
  (deps: DepsPortefeuilles) =>
  async (): Promise<Result<Flash, ErreurCommande>> => {
    const acces = autoriser(deps, 'flash')
    if (!acces.ok) return acces
    const jour: DateIso = deps.horloge.aujourdhui()
    const [initiatives, adrs, ncs, gaps] = await Promise.all([tous(deps.index, 'initiative'), tousVisibles(deps, 'decision'), tous(deps.index, 'nc'), tous(deps.index, 'gap')])
    const parametrage = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
    const statutNc = new Map(ncs.map((n) => [n.id as string, n.statut]))
    const statutGap = new Map(gaps.map((g) => [g.id as string, g.statut]))

    const aArbitrer = await decisionsAArbitrer(deps, adrs, jour)

    const ecartsAcceptes = adrs.filter((a) => a.statut === 'acceptee' && a.liens.some((l) => l.type === 'accepte'))
    const echues = ecartsAcceptes.filter((a) => a.liens.some((l) => l.type === 'accepte' && compareDatesIso(l.dateRevue, jour) < 0 && statutNc.get(l.cible) !== 'levee'))
    const ouvertes = ncs.filter((n) => n.statut === 'ouverte')

    const reduits = gapsReduits(initiatives)
    const suivis = gaps.filter((g) => g.statut === 'ouvert' || g.statut === 'couvert')

    return ok({
      indicateurs: {
        initiativesEnInstruction: initiatives.filter((i) => i.statut === 'en_instruction').length,
        decisionsAArbitrer: { total: aArbitrer.length, plusDe30Jours: aArbitrer.filter((a) => a.attenteJours > SEUIL_ATTENTE_JOURS).length },
        revuesEcartsEchues: echues.length,
        ncOuvertes: { total: ouvertes.length, majeures: ouvertes.filter((n) => n.gravite === 'majeure').length },
        couvertureGaps: { couverts: suivis.filter((g) => reduits.has(g.id)).length, total: suivis.length },
      },
      aArbitrer,
      initiativesIncompletes: initiatives
        .filter((i) => !FINALES.has(i.statut) && i.completude < QUESTIONS_QUALIFICATION.length)
        .map((i) => ({
          id: i.id,
          titre: i.titre,
          completude: i.completude,
          questionsManquantes: QUESTIONS_QUALIFICATION.filter((q) => !(i.qualification[q].valide && i.qualification[q].reponse !== null)),
        })),
      dette: {
        assumee: ncs.filter((n) => n.statut === 'acceptee').length,
        subie: ouvertes.length,
        enResorption: ncs.filter((n) => n.statut === 'en_remediation' && n.liens.some((l) => l.type === 'remediee_par' && (statutGap.get(l.cible) === 'couvert' || statutGap.get(l.cible) === 'resorbe'))).length,
      },
      sujetsReportes: aArbitrer.filter((a) => a.reports >= 2).map((a) => ({ adr: a.adr, titre: a.titre, reports: a.reports })),
      // UX-E12-L4 (A4) : sans l'extension Budget, aucune alerte P1 (« on le voit sur la Roadmap ») ; avec, inchangé.
      plafondsP1: budgetActif(deps) ? etatsPlafond(initiatives, parametrage.parametrage).filter((e) => e.depasse) : [],
    })
  }

