import {
  appliquerOption,
  CLES_AUTOMATIQUES,
  aDependanceVers,
  automatiquesDe,
  cibleUneDesInitiatives,
  effetsOptions,
  err,
  initiativesDeLaDecision,
  objetVisible,
  optionsInsuffisantes,
  ok,
  verifierTransition,
  DecisionId,
  InstanceId,
  OptionId,
  type AccordDemande,
  type Decision,
  DateIso,
  type IniId,
  type InitiativeDuGeste,
  type Initiative,
  type Lien,
  type Objet,
  PersonneDesignee,
  type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { empreinteObjet } from './empreinte.ts'
import { evenementDecision, motifValide, MOTIF_MAX, tachesDeDecision, type NouvelleTache } from './trace-decision.ts'
import { calendrierApres } from './budget-initiative.ts'
import { appliquerDemande } from './rallonge.ts'
import { charger, ecrireObjet, noteAction, enEcriture, estDecidable, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { extensionsActives } from '../extensions.ts'

type LienInscription = Extract<Lien, { type: 'inscrit_a' }>

export const EntreeRendreDecision = z.strictObject({
  id: DecisionId,
  /** Séance dans laquelle la décision est rendue ; absent : rendue hors séance par le décideur. */
  revue: InstanceId.optional(),
  optionRetenue: z.union([OptionId, z.literal('aucune')]),
  motif: z.string().max(MOTIF_MAX).optional(),
  /** Lignes automatiques décochées : elles deviennent des tâches. */
  retirees: z.array(z.enum(CLES_AUTOMATIQUES)).max(20).optional(),
  /** Suites gardées ou ajoutées : écrites avec la décision (responsable : le décideur et échéance : + 30 jours si absents). */
  taches: z.array(z.strictObject({ libelle: z.string().trim().min(1).max(200), responsable: PersonneDesignee.nullable().optional(), echeance: DateIso.nullable().optional() })).max(10).optional(),
  /** Demande budgétaire accordée partiellement (UX-E39) : parts CAPEX et OPEX accordées, **exigées** pour l'effet `accorder_partiel` et refusées sinon. */
  accorde: z.strictObject({ capex: z.number().int().min(0).max(1_000_000_000_000), opex: z.number().int().min(0).max(1_000_000_000_000) }).optional(),
  /** Empreintes lues avec le geste (la décision et chaque initiative écrite) : si l'une a changé, `conflit_modification` (409) et rien n'est écrit. */
  empreintes: z.record(z.string(), z.string().max(64)),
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
      // Une décision d'une extension inactive (ADR sans Architecture) n'existe pas pour l'utilisateur : rien n'est divulgué.
      if (!objetVisible({ type: decision.type, typeDecision: decision.typeDecision }, extensionsActives(deps))) return err({ code: 'objet_introuvable', id: decision.id })
      if (decision.typeDecision === 'porte') return err(validation('id', 'utiliser_rendre_decision_revue'))
      if (decision.liens.some((l) => l.type === 'franchit' && l.revue !== undefined)) return err(validation('id', 'utiliser_rendre_decision_revue'))
      if (decision.statut !== 'soumise' || !estDecidable(decision)) return err({ code: 'etat_incompatible', id: decision.id, statut: decision.statut })
      if (decision.demandeBudgetaire === null && optionsInsuffisantes(decision)) return err(validation('options', 'options_insuffisantes'))

      if (e.empreintes[decision.id] !== empreinteObjet(decision)) return err({ code: 'conflit_modification', id: decision.id })

      // Séance : ordre du jour validé ou séance tenue, point sans issue. L'animateur rend au nom du décideur, en séance seulement.
      let inscription: LienInscription | undefined
      let pour: PersonneDesignee | null = null
      const roles = utilisateur.roles
      if (e.revue !== undefined) {
        const revue = await charger(deps.depot, e.revue, 'instance')
        if (!revue.ok) return revue
        if (!objetVisible(revue.valeur, extensionsActives(deps))) return err({ code: 'objet_introuvable', id: e.revue })
        if (revue.valeur.statut !== 'ordre_du_jour_valide' && revue.valeur.statut !== 'tenue') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
        inscription = decision.liens.find((l): l is LienInscription => l.type === 'inscrit_a' && l.cible === e.revue)
        if (inscription === undefined) return err({ code: 'objet_introuvable', id: e.revue })
        if (inscription.issue !== null) return err({ code: 'etat_incompatible', id: decision.id, statut: inscription.issue })
        if (!roles.includes('decideur')) {
          // Droits à revoir feature par feature : tout architecte peut rendre au nom du décideur (tracé « rendue par X pour Y »).
          if (!roles.includes('architecte')) return err({ code: 'non_autorise', usecase: 'rendreDecision' })
          pour = decision.decideur
        }
      } else if (!roles.includes('decideur')) {
        if (!roles.includes('architecte')) return err({ code: 'non_autorise', usecase: 'rendreDecision' })
        pour = decision.decideur
      }

      const vers = e.optionRetenue === 'aucune' ? 'rejetee' : 'acceptee'
      const passage = verifierTransition('decision', decision.statut, vers)
      if (!passage.ok) return passage
      const option = e.optionRetenue === 'aucune' ? null : decision.options.find((o) => o.id === e.optionRetenue)
      if (option === undefined) return err(validation('optionRetenue', 'option_inconnue'))
      // Demande budgétaire (UX-E39) : le montant accordé est posé et revalidé ici, jamais lu du front sans contrôle.
      const dem = decision.demandeBudgetaire
      const effetCode = option?.effet?.code
      const partiel = effetCode === 'accorder_partiel'
      if (e.accorde !== undefined && !partiel) return err(validation('accorde', 'accorde_non_attendu'))
      let accord: AccordDemande | null = null
      if (dem !== null && effetCode === 'accorder') accord = { montant: dem.montant, capex: dem.capex, opex: dem.opex }
      if (partiel) {
        if (dem === null) return err(validation('optionRetenue', 'effet_sans_demande'))
        if (e.accorde === undefined) return err(validation('accorde', 'accorde_requis'))
        const montant = e.accorde.capex + e.accorde.opex
        if (montant <= 0 || montant >= dem.montant || e.accorde.capex > dem.capex || e.accorde.opex > dem.opex) return err(validation('accorde', 'accorde_hors_demande'))
        accord = { montant, capex: e.accorde.capex, opex: e.accorde.opex }
      }
      if (accord !== null && dem !== null && dem.sens === 'baisse') {
        const cible = await charger(deps.depot, dem.initiative, 'initiative')
        if (cible.ok && (cible.valeur.coutTotalAlloue === null || accord.montant > cible.valeur.coutTotalAlloue)) return err(validation('montant', 'baisse_hors_budget'))
      }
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
        : appliquerOption(option, geste, automatiques, retirees, decision.id, accord === null || dem === null ? null : { sens: dem.sens, ...accord })

      const aujourdhui = deps.horloge.aujourdhui()

      // Initiatives modifiées, préparées (schéma, cohérence, calendrier) avant la première écriture.
      const aEcrire: Objet[] = []
      const lignes = [...application.lignes]
      for (const ecriture of application.ecritures) {
        const ini = lesInitiatives.get(ecriture.initiative)
        if (ini === undefined) continue
        if (e.empreintes[ini.id] !== empreinteObjet(ini)) return err({ code: 'conflit_modification', id: ini.id })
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
        // Le budget ne bouge que pour une vraie demande budgétaire, du montant accordé calculé ci-dessus (jamais celui lu sur l'option) : hausse ou baisse, rien d'autre.
        if (ecriture.demande !== undefined && dem !== null) {
          const changee = await appliquerDemande(deps, suivante, ecriture.demande, decision.id)
          if (!changee.ok) return changee
          suivante = changee.valeur
        }
        const prete = await preparer(deps, suivante, auteur)
        if (!prete.ok) return prete
        aEcrire.push(prete.valeur)
      }

      // Tâches : lignes décochées, responsable = décideur, échéance + 30 jours ; libellé posé par le code.
      const responsable: PersonneDesignee = decision.decideur ?? auteur
      const nouvelles: NouvelleTache[] = [
        ...application.taches.map((t) => ({ libelle: t.libelle, responsable, echeance: ajouterJours(aujourdhui, DELAI_TACHE_JOURS) })),
        ...(e.taches ?? []).map((t) => ({ libelle: t.libelle, responsable: t.responsable ?? responsable, echeance: t.echeance ?? ajouterJours(aujourdhui, DELAI_TACHE_JOURS) })),
      ]
      const contexte = { date: aujourdhui, auteur }
      const liens = decision.liens.map((l) => (inscription !== undefined && l === inscription ? { ...inscription, issue: (vers === 'acceptee' ? 'accepte' : 'refuse') as 'accepte' | 'refuse' } : l))
      const rendue = await preparer(deps, {
        ...decision,
        statut: vers,
        liens,
        optionRetenue: e.optionRetenue,
        ...(dem === null ? {} : { demandeBudgetaire: { ...dem, accorde: accord } }),
        application: { le: aujourdhui, lignes: lignes.map((l) => ({ cle: l.cle, objet: l.objet, avant: l.avant, apres: l.apres })), retirees: [...retirees] },
        trace: [...decision.trace, evenementDecision(decision, contexte, {
          nature: 'issue', vers, issue: vers === 'acceptee' ? 'accepte' : 'refuse', revue: e.revue ?? null, motif: motif === '' ? `Option ${e.optionRetenue}` : motif, pour,
        })],
        taches: tachesDeDecision(decision.taches, nouvelles, { ...contexte, revue: e.revue ?? null, issue: vers === 'acceptee' ? 'accepte' : 'refuse' }),
        dateDecision: aujourdhui,
        validePar: pour === null ? auteur : (typeof decision.decideur === 'string' ? decision.decideur : (decision.decideur?.annuaire ?? auteur)),
      }, auteur)
      if (!rendue.ok) return rendue
      // Réouverture (UX-E36 § 4.11) : la décision remplacée, en vigueur jusqu'ici, passe `remplacee` quand la nouvelle est rendue acceptée ; écrite en dernier.
      const lienRemplace = decision.liens.find((l): l is Extract<Lien, { type: 'remplace' }> => l.type === 'remplace')
      if (vers === 'acceptee' && lienRemplace !== undefined) {
        const ancienne = await charger(deps.depot, lienRemplace.cible, 'decision')
        if (ancienne.ok && ancienne.valeur.statut === 'acceptee') {
          const preparee = await preparer(deps, {
            ...ancienne.valeur, statut: 'remplacee',
            trace: [...ancienne.valeur.trace, evenementDecision(ancienne.valeur, { date: aujourdhui, auteur }, { nature: 'transition', vers: 'remplacee', motif: `Remplacée par ${decision.id}` })],
          }, auteur)
          if (!preparee.ok) return preparee
          aEcrire.push(preparee.valeur)
        }
      }
      // Écriture : la décision (avec ses tâches) puis les initiatives. Un échec (ou une exception) en cours de route remet les objets touchés dans leur
      // état d'avant, du dernier au premier : pas d'état partiel. Chaque version écrite reste dans `_historique/` (le retour arrière s'y ajoute).
      const touches: Objet[] = []
      const defaire = async (): Promise<void> => {
        for (const ancien of [...touches].reverse()) {
          // Réécrit seulement si l'objet a changé sur disque : une écriture qui a échoué sans rien écrire ne laisse pas de version en trop.
          const relu = await deps.depot.lire(ancien.id).catch(() => null)
          if (relu !== null && relu.ok && empreinteObjet(relu.valeur) === empreinteObjet(ancien)) continue
          const retabli = await essayer(ancien.id, () => ecrireObjet(deps, ancien, auteur))
          if (!retabli.ok) deps.journalTechnique?.ecrire('erreur', 'rendre_decision_retour_arriere_echec', { decision: decision.id, objet: ancien.id })
        }
      }
      const avantDe = new Map<string, Objet>([[decision.id, decision], ...[...lesInitiatives.values()].map((i) => [i.id as string, i as Objet] as const)])
      let ecrite: Objet | null = null
      for (const objet of [rendue.valeur, ...aEcrire]) {
        const ancien = avantDe.get(objet.id)
        if (ancien !== undefined) touches.push(ancien)
        const fait = await essayer(objet.id, () => ecrireObjet(deps, objet, auteur, noteAction('rendreDecision', motif === '' ? {} : { motif })))
        if (!fait.ok) {
          await defaire()
          return fait
        }
        ecrite ??= fait.valeur
      }
      return ecrite === null ? err({ code: 'objet_introuvable', id: decision.id }) : ok(ecrite as Decision)
    })
  }

/** Une écriture qui lève devient une erreur retournée : le retour arrière s'applique comme pour tout autre échec. */
const essayer = async (id: string, ecrire: () => Promise<Result<Objet, ErreurCommande>>): Promise<Result<Objet, ErreurCommande>> => {
  try {
    return await ecrire()
  } catch {
    return err({ code: 'fichier_invalide', id, detail: 'exception_ecriture' })
  }
}
