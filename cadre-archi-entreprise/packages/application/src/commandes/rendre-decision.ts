import {
  appliquerOption,
  CLES_AUTOMATIQUES,
  aDependanceVers,
  automatiquesDe,
  cibleUneDesInitiatives,
  effetsOptions,
  err,
  estPersonneDesignee,
  initiativesDeLaDecision,
  ok,
  verifierTransition,
  DecisionId,
  InstanceId,
  OptionId,
  type Decision,
  type DateIso,
  type IniId,
  type InitiativeDuGeste,
  type Initiative,
  type Lien,
  type Objet,
  type PersonneDesignee,
  type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { evenementDecision, motifValide, MOTIF_MAX, tachesDeDecision, type NouvelleTache } from './trace-decision.ts'
import { calendrierApres } from './budget-initiative.ts'
import { charger, ecrireObjet, enEcriture, estDecidable, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { autoriser } from '../securite/autoriser.ts'

type LienInscription = Extract<Lien, { type: 'inscrit_a' }>

export const EntreeRendreDecision = z.strictObject({
  id: DecisionId,
  /** Séance dans laquelle la décision est rendue ; absent : rendue hors séance par le décideur. */
  revue: InstanceId.optional(),
  optionRetenue: z.union([OptionId, z.literal('aucune')]),
  motif: z.string().max(MOTIF_MAX).optional(),
  /** Lignes automatiques décochées : elles deviennent des tâches. */
  retirees: z.array(z.enum(CLES_AUTOMATIQUES)).max(20).optional(),
})
export type EntreeRendreDecision = z.input<typeof EntreeRendreDecision>

const DELAI_TACHE_JOURS = 30

const ajouterJours = (date: DateIso, jours: number): DateIso => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + jours)
  return d.toISOString().slice(0, 10) as DateIso
}

const versGeste = (i: Initiative): InitiativeDuGeste => ({
  id: i.id, titre: i.titre, statut: i.statut, portefeuille: i.portefeuille, debut: i.demarrage, duree: i.dureeTrimestres ?? 1,
  lots: i.lots.map((l) => ({ id: l.id, statut: l.statut })),
})

/** Marque assumées les dépendances de `i` vers l'une des `autres` initiatives (initiative et lots). */
const assumerDependances = (i: Initiative, autres: ReadonlySet<string>, decision: Decision['id'], le: DateIso): Initiative => {
  const marque = <L extends { readonly type: string }>(liens: readonly L[]): L[] =>
    liens.map((l) => (l.type === 'depend_de' && 'cible' in l && typeof l.cible === 'string' && 'assumee' in l && l.assumee === null && cibleUneDesInitiatives(l.cible, autres) ? { ...l, assumee: { decision, le } } : l))
  return { ...i, liens: marque(i.liens), lots: i.lots.map((l) => ({ ...l, liens: marque(l.liens ?? []) })) }
}

/**
 * Rend une décision : écrit en une fois la décision acceptée (option retenue, ce que le code a vraiment appliqué, trace), les tâches nées des lignes décochées,
 * puis les initiatives touchées (décalage, abandon, dépendance assumée). Le décideur rend ; l'animateur de la séance peut rendre « au nom du décideur », en séance
 * seulement, et la trace le dit. Tout est préparé et validé avant la première écriture ; un conflit de version refuse tout.
 */
export const rendreDecision =
  (deps: DepsEcriture) =>
  async (entree: EntreeRendreDecision): Promise<Result<Decision, ErreurCommande>> => {
    const lu = EntreeRendreDecision.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const e = lu.data
    const acces = autoriser(deps, 'rendreDecision', e.id)
    if (!acces.ok) return acces
    const utilisateur = acces.valeur
    const auteur = utilisateur.id
    return enEcriture(async () => {
      const lue = await charger(deps.depot, e.id, 'decision')
      if (!lue.ok) return lue
      const decision = lue.valeur
      if (decision.typeDecision === 'porte') return err(validation('id', 'utiliser_rendre_decision_revue'))
      if (decision.liens.some((l) => l.type === 'franchit' && l.revue !== undefined)) return err(validation('id', 'utiliser_rendre_decision_revue'))
      if (decision.statut !== 'soumise' || !estDecidable(decision)) return err({ code: 'etat_incompatible', id: decision.id, statut: decision.statut })

      // Séance : ordre du jour validé ou séance tenue, point sans issue. L'animateur rend au nom du décideur, en séance seulement.
      let inscription: LienInscription | undefined
      let pour: PersonneDesignee | null = null
      const roles = utilisateur.roles
      if (e.revue !== undefined) {
        const revue = await charger(deps.depot, e.revue, 'instance')
        if (!revue.ok) return revue
        if (revue.valeur.statut !== 'ordre_du_jour_valide' && revue.valeur.statut !== 'tenue') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
        inscription = decision.liens.find((l): l is LienInscription => l.type === 'inscrit_a' && l.cible === e.revue)
        if (inscription === undefined) return err({ code: 'objet_introuvable', id: e.revue })
        if (inscription.issue !== null) return err({ code: 'etat_incompatible', id: decision.id, statut: inscription.issue })
        if (!roles.includes('decideur')) {
          const animateur = revue.valeur.animateur ?? revue.valeur.creePar
          if (!estPersonneDesignee(animateur, utilisateur.id, utilisateur.idAnnuaire)) return err({ code: 'non_autorise', usecase: 'rendreDecision' })
          pour = decision.decideur
        }
      } else if (!roles.includes('decideur')) return err({ code: 'non_autorise', usecase: 'rendreDecision' })

      const vers = e.optionRetenue === 'aucune' ? 'rejetee' : 'acceptee'
      const passage = verifierTransition('decision', decision.statut, vers)
      if (!passage.ok) return passage
      const option = e.optionRetenue === 'aucune' ? null : decision.options.find((o) => o.id === e.optionRetenue)
      if (option === undefined) return err(validation('optionRetenue', 'option_inconnue'))
      const motif = (e.motif ?? '').trim()
      const demande = e.optionRetenue === 'aucune' || option?.effet?.code === 'assumer' || option?.effet?.code === 'abandonner'
      if (demande) {
        const m = motifValide(motif)
        if (!m.ok) return m
      }

      // Initiatives de la décision, lues avant toute écriture.
      const liees = initiativesDeLaDecision(decision)
      const lesInitiatives = new Map<IniId, Initiative>()
      for (const id of liees) {
        const ini = await charger(deps.depot, id, 'initiative')
        if (ini.ok) lesInitiatives.set(id, ini.valeur)
      }
      if (option?.effet?.initiative != null && !lesInitiatives.has(option.effet.initiative)) {
        const ini = await charger(deps.depot, option.effet.initiative, 'initiative')
        if (!ini.ok) return ini
        lesInitiatives.set(option.effet.initiative, ini.valeur)
      }
      const geste = new Map([...lesInitiatives].map(([id, i]) => [id, versGeste(i)] as const))
      const calcul = effetsOptions(decision, { initiatives: geste, budget: null, charge: null })
      const effetsOption = option === null || option === undefined ? undefined : calcul.options.find((o) => o.id === option.id)
      const automatiques = effetsOption?.ignore != null ? [] : automatiquesDe(option?.effet ?? null, { budget: false, dependanceTenue: (effetsOption?.automatiques ?? []).includes('dependance_tenue') })
      const retirees = new Set(e.retirees ?? [])
      // Lignes budget : annoncées à la lecture (extension Budget), informatives ici (le report suit le calendrier) ; décochées, elles ne bloquent pas.
      const LIGNES_BUDGET: readonly string[] = ['reporte_budget', 'libere_budget']
      for (const cle of retirees) if (!automatiques.includes(cle) && !LIGNES_BUDGET.includes(cle)) return err(validation('retirees', 'ligne_inconnue'))
      const application = option === null || option === undefined
        ? { ecritures: [], lignes: [], taches: [], signaux: [] }
        : appliquerOption(option, geste, automatiques, retirees, decision.id)

      const aujourdhui = deps.horloge.aujourdhui()

      // Initiatives modifiées, préparées (schéma, cohérence, calendrier) avant la première écriture.
      const aEcrire: Objet[] = []
      const lignes = [...application.lignes]
      for (const ecriture of application.ecritures) {
        const ini = lesInitiatives.get(ecriture.initiative)
        if (ini === undefined) continue
        let suivante: Initiative = ini
        if (ecriture.demarrage !== undefined) {
          const calendrier = await calendrierApres(deps, ini, ecriture.demarrage, undefined, undefined)
          if (!calendrier.ok) return calendrier
          // Q3 : seuls les lots non commencés glissent ; un lot en cours ou livré garde sa date.
          suivante = {
            ...calendrier.valeur,
            lots: calendrier.valeur.lots.map((l) => {
              const avant = ini.lots.find((x) => x.id === l.id)
              return avant !== undefined && (avant.statut === 'en_cours' || avant.statut === 'livre') ? { ...l, demarrage: avant.demarrage } : l
            }),
          }
        }
        if (ecriture.abandon === true) {
          const passageIni = verifierTransition('initiative', ini.statut, 'abandonnee')
          if (!passageIni.ok) return passageIni
          suivante = {
            ...ini, statut: 'abandonnee', motifAbandon: `Abandonnée par la décision ${decision.id}`, dateAbandon: aujourdhui,
            statutAvantAbandon: ini.statut as Exclude<Initiative['statut'], 'abandonnee' | 'cloturee'>,
          }
        }
        if (ecriture.assumer === true) {
          const autres = new Set(liees.filter((i) => i !== ini.id))
          suivante = assumerDependances(ini, autres, decision.id, aujourdhui)
          if (!aDependanceVers(ini, autres)) continue
        }
        const prete = await preparer(deps, suivante, auteur)
        if (!prete.ok) return prete
        aEcrire.push(prete.valeur)
      }

      // Tâches : lignes décochées, responsable = décideur, échéance + 30 jours ; libellé posé par le code.
      const responsable: PersonneDesignee = decision.decideur ?? auteur
      const nouvelles: NouvelleTache[] = application.taches.map((t) => ({ libelle: t.libelle, responsable, echeance: ajouterJours(aujourdhui, DELAI_TACHE_JOURS) }))
      const contexte = { date: aujourdhui, auteur }
      const liens = decision.liens.map((l) => (inscription !== undefined && l === inscription ? { ...inscription, issue: (vers === 'acceptee' ? 'accepte' : 'refuse') as 'accepte' | 'refuse' } : l))
      const rendue = await preparer(deps, {
        ...decision,
        statut: vers,
        liens,
        optionRetenue: e.optionRetenue,
        application: { le: aujourdhui, lignes: lignes.map((l) => ({ cle: l.cle, objet: l.objet, avant: l.avant, apres: l.apres })), retirees: [...retirees] },
        trace: [...decision.trace, evenementDecision(decision, contexte, {
          nature: 'issue', vers, issue: vers === 'acceptee' ? 'accepte' : 'refuse', revue: e.revue ?? null, motif: motif === '' ? `Option ${e.optionRetenue}` : motif, pour,
        })],
        taches: tachesDeDecision(decision.taches, nouvelles, { ...contexte, revue: e.revue ?? null, issue: vers === 'acceptee' ? 'accepte' : 'refuse' }),
        dateDecision: aujourdhui,
        validePar: pour === null ? auteur : (typeof decision.decideur === 'string' ? decision.decideur : (decision.decideur?.annuaire ?? auteur)),
      }, auteur)
      if (!rendue.ok) return rendue
      const ecrite = await ecrireObjet(deps, rendue.valeur, auteur)
      if (!ecrite.ok) return ecrite
      for (const objet of aEcrire) {
        const suite = await ecrireObjet(deps, objet, auteur)
        if (!suite.ok) return suite
      }
      return ok(ecrite.valeur as Decision)
    })
  }
