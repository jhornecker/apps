import {
  appliquerAvisAccepte, appliquerIssuePorte, attendusDerives, rattacherAvis, AvisArchitecture, CodePorte, DateIso, err, IssuePorte, issuePermise, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, refusFranchissement, scoreAttendus,
  TypeInstance, verifierLivraison, type CodeParametre, type Decision, type IniId, type Initiative, type ParametrageValidation, type Result, type AttenduPorte, type StatutAttendu,
  type PorteInitiative, type ValidationInitiative,
} from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import type { Action } from '../securite/permissions.ts'
import type { LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import { actif, appeler, enErreurCommande, ouvreDegrade, type DepsAssistant } from './appel-assistant.ts'
import { charger, creerAvecId, ecrireObjet, prochainId, enEcriture, inscriptionProchaineSeance, preparer, refuserSiFinal, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { evenementDecision } from './trace-decision.ts'
import { roleSurObjet } from './modifier-objet.ts'
import { typeInstancePermis } from '../extensions.ts'

export type DepsValidation = DepsAssistant & { portefeuilles?: LecteurParametragePortefeuilles | undefined }

/** Paramétrage du cycle de validation : le fichier, le dernier valide, ou le défaut (jamais d'échec). */
export const parametrageValidation = async (deps: { portefeuilles?: LecteurParametragePortefeuilles | undefined }): Promise<ParametrageValidation> => {
  const p = deps.portefeuilles === undefined ? PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT : (await deps.portefeuilles.lire()).parametrage
  return { complexites: p.complexites, portes: p.portes, revues: p.revues }
}

const FINALS: readonly Initiative['statut'][] = ['cloturee', 'abandonnee']

/**
 * Garde commune : rôle de la matrice, puis rôle sur l'initiative (architecte, ou porteur de ses initiatives en état modifiable),
 * initiative non finale ; le tout exclusif (verrou). `transformer` rend l'initiative modifiée ; rien ne bloque au-delà (alerte, jamais refus).
 */
const modifierInitiative = async (
  deps: DepsValidation,
  action: Action,
  id: IniId,
  transformer: (initiative: Initiative, parametrage: ParametrageValidation) => Result<Initiative, ErreurCommande>,
  options: { final?: boolean } = {},
): Promise<Result<Initiative, ErreurCommande>> => {
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return acces
  const utilisateur = acces.valeur
  return enEcriture(async () => {
    const lue = await charger(deps.depot, id, 'initiative')
    if (!lue.ok) return lue
    if (!roleSurObjet(lue.valeur, utilisateur)) {
      deps.journal.refus({ utilisateur: utilisateur.id, usecase: action, raison: 'role_insuffisant', objet: id })
      return err({ code: 'non_autorise', usecase: action })
    }
    if (options.final !== false) {
      const final = refuserSiFinal(lue.valeur, FINALS)
      if (!final.ok) return final
    }
    const modifiee = transformer(lue.valeur, await parametrageValidation(deps))
    if (!modifiee.ok) return modifiee
    const prepare = await preparer(deps, modifiee.valeur, utilisateur.id)
    if (!prepare.ok) return prepare
    const ecrit = await ecrireObjet(deps, prepare.valeur, utilisateur.id)
    return ecrit.ok ? ok(ecrit.valeur as Initiative) : ecrit
  })
}

const entreePorte = z.strictObject({ porte: CodePorte })

// --- Planifier une porte : date prévue et instance ---

export type EntreePlanifierPorte = { id: IniId; porte: CodePorte; prevue?: string | null | undefined; instance?: TypeInstance | null | undefined }

/** Date prévue (séance) et instance d'une porte ; `null` les efface. Une porte déjà tranchée ne se replanifie pas. Jamais bloquant. */
export const planifierPorte =
  (deps: DepsValidation) =>
  async (entree: EntreePlanifierPorte): Promise<Result<Initiative, ErreurCommande>> => {
    const porte = entreePorte.safeParse({ porte: entree.porte })
    if (!porte.success) return err(validation('porte', 'porte_inconnue'))
    const prevue = entree.prevue === undefined || entree.prevue === null ? entree.prevue : DateIso.safeParse(entree.prevue)
    if (prevue !== undefined && prevue !== null && !prevue.success) return err(validation('prevue', 'date_invalide'))
    const instance = entree.instance === undefined || entree.instance === null ? entree.instance : TypeInstance.safeParse(entree.instance)
    if (instance !== undefined && instance !== null && !instance.success) return err(validation('instance', 'instance_inconnue'))
    if (instance?.success) {
      const permis = typeInstancePermis(deps, instance.data)
      if (!permis.ok) return permis
    }
    return modifierInitiative(deps, 'planifierPorte', entree.id, (ini) => {
      const courante = ini.portes[porte.data.porte]
      if (courante.issue !== null) return err({ code: 'etat_incompatible', id: ini.id, statut: courante.issue })
      const maj: PorteInitiative = {
        ...courante,
        ...(prevue === undefined ? {} : { prevue: prevue?.success ? prevue.data : null }),
        ...(instance === undefined ? {} : { instance: instance?.success ? instance.data : null }),
      }
      return ok({ ...ini, portes: { ...ini.portes, [porte.data.porte]: maj } })
    })
  }

// --- Attendus déclarés ---

export type EntreeRenseignerAttendu = { id: IniId; porte: CodePorte; code: string; statut: StatutAttendu; note?: string | null | undefined }

/**
 * Déclare l'état d'un attendu d'une porte (fourni, partiel, non démarré, avec une note). Les attendus que le code sait **déduire** des
 * données de l'initiative (valeur, complexité, portefeuille et origine, lots) ne se déclarent pas : ils sont calculés. Un code qui n'est
 * pas un attendu du paramétrage est refusé (il ne pourrait pas compter dans le score). Indicatif : rien ne bloque.
 */
export const renseignerAttendu =
  (deps: DepsValidation) =>
  async (entree: EntreeRenseignerAttendu): Promise<Result<Initiative, ErreurCommande>> => {
    const porte = CodePorte.safeParse(entree.porte)
    if (!porte.success) return err(validation('porte', 'porte_inconnue'))
    const note = (entree.note ?? '').trim()
    if (note.length > 500) return err(validation('note', 'trop_long'))
    return modifierInitiative(deps, 'renseignerAttendu', entree.id, (ini, param) => {
      if (!param.portes[porte.data].attendus.includes(entree.code)) return err(validation('code', 'attendu_inconnu'))
      if (entree.code in attendusDerives(ini)) return err(validation('code', 'attendu_calcule'))
      const courante = ini.portes[porte.data]
      const autres = courante.attendus.filter((a) => a.code !== entree.code)
      const nouveau: AttenduPorte = { code: entree.code, statut: entree.statut, note: note === '' ? null : note }
      const attendus = entree.statut === 'non_demarre' && note === '' ? autres : [...autres, nouveau]
      return ok({ ...ini, portes: { ...ini.portes, [porte.data]: { ...courante, attendus } } })
    })
  }

// --- Complexité : proposée par l'assistant, validée par un humain (RG-TRV-04) ---

export type EntreeValiderComplexite = { id: IniId; complexite: string }

/**
 * Valide la complexité : elle n'est prise en compte qu'après cette validation humaine, avec l'auteur. Un code absent de la liste
 * paramétrée est accepté (rien ne bloque) : l'écart est affiché, pas refusé.
 */
export const validerComplexite =
  (deps: DepsValidation) =>
  async (entree: EntreeValiderComplexite): Promise<Result<Initiative, ErreurCommande>> => {
    const code = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/).safeParse(entree.complexite)
    if (!code.success) return err(validation('complexite', 'complexite_invalide'))
    const acces = autoriser(deps, 'validerComplexite', entree.id)
    if (!acces.ok) return acces
    return modifierInitiative(deps, 'validerComplexite', entree.id, (ini) => ok({ ...ini, complexite: code.data, complexiteValidePar: acces.valeur.id }))
  }

const SortieComplexite = z.object({ complexite: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/), justification: z.string().trim().min(1).max(1000) })

export type ResultatProposerComplexite = {
  /** Code proposé (brouillon, à valider) ; `null` : assistant absent, en échec ou valeur hors liste. */
  propose: CodeParametre | null
  justification: string | null
  mode: 'propose' | 'indisponible'
}

/**
 * L'assistant propose la complexité à partir des réponses de qualification **validées**, des lots et des applications touchées. La
 * proposition est un **brouillon** (`complexiteProposee`) : elle n'est prise en compte qu'après `validerComplexite`. Une valeur hors
 * de la liste paramétrée est rejetée (jamais « réparée »). Sans assistant : mode dégradé, rien n'est écrit.
 */
export const proposerComplexite =
  (deps: DepsValidation) =>
  async (entree: { id: IniId }): Promise<Result<ResultatProposerComplexite, ErreurCommande>> => {
    const acces = autoriser(deps, 'proposerComplexite', entree.id)
    if (!acces.ok) return acces
    const lue = await charger(deps.depot, entree.id, 'initiative')
    if (!lue.ok) return lue
    if (!roleSurObjet(lue.valeur, acces.valeur)) {
      deps.journal.refus({ utilisateur: acces.valeur.id, usecase: 'proposerComplexite', raison: 'role_insuffisant', objet: entree.id })
      return err({ code: 'non_autorise', usecase: 'proposerComplexite' })
    }
    const dispo = { propose: null, justification: null, mode: 'indisponible' } as const
    if (!actif(deps)) return ok(dispo)
    const param = await parametrageValidation(deps)
    const ini = lue.valeur
    const reponses = Object.entries(ini.qualification)
      .filter(([, r]) => r.valide && r.reponse !== null)
      .map(([q, r]) => `${q} : ${r.reponse ?? ''}`)
    const faits = [
      `Complexités possibles : ${param.complexites.join(', ')}`,
      `Initiative ${ini.id} : ${ini.titre}`,
      `Lots : ${String(ini.lots.length)}`,
      `Applications touchées : ${String(ini.liens.filter((l) => l.type === 'touche').length)}`,
    ]
    const r = await appeler(
      deps, acces.valeur.id,
      { usage: 'complexite', objet: ini.id, donnees: [{ nom: 'faits', contenu: faits.join('\n') }, { nom: 'qualification', contenu: reponses.join('\n') }] },
      SortieComplexite,
    )
    if (!r.ok) return ouvreDegrade(r.erreur) ? ok(dispo) : err(enErreurCommande(r.erreur))
    // Une valeur hors liste est une sortie invalide : rejetée, rien n'est écrit.
    if (!param.complexites.includes(r.valeur.sortie.complexite)) return err(validation('sortie', 'sortie_assistant_invalide'))
    const code = r.valeur.sortie.complexite
    const ecrit = await modifierInitiative(deps, 'proposerComplexite', entree.id, (i) => ok({ ...i, complexiteProposee: code }))
    return ecrit.ok ? ok({ propose: code, justification: r.valeur.sortie.justification, mode: 'propose' }) : ecrit
  }

// --- Livrer ---

/** Fin de cycle : `en_realisation` → `livree` (les autres issues passent par une décision de porte). */
export const marquerInitiativeLivree =
  (deps: DepsValidation) =>
  async (entree: { id: IniId }): Promise<Result<Initiative, ErreurCommande>> =>
    modifierInitiative(deps, 'marquerInitiativeLivree', entree.id, (ini) => {
      const v = verifierLivraison(ini)
      return v.ok ? ok({ ...ini, validation: v.valeur satisfies ValidationInitiative }) : v
    }, { final: false })

// --- Décisions de porte et avis d'architecture ---

const libellePorte = (porte: CodePorte, param: ParametrageValidation): string => `Porte ${porte.toUpperCase()} · ${param.portes[porte].libelle}`

const corpsPorte = (ini: Initiative, porte: CodePorte, param: ParametrageValidation, issue: IssuePorte | null): string => {
  const p = param.portes[porte]
  const score = scoreAttendus(p.attendus, ini.portes[porte].attendus, attendusDerives(ini))
  return [
    `## ${libellePorte(porte, param)}`,
    '',
    `- Initiative : ${ini.id} · ${ini.titre}`,
    `- Issue proposée : ${issue ?? 'à fixer par l\'instance'}`,
    `- Attendus fournis : ${String(score.fournis)} / ${String(score.total)} (${String(score.pourcent)} %, indicatif)`,
    ini.portes[porte].prevue === null ? '- Séance : à planifier' : `- Séance prévue : ${ini.portes[porte].prevue ?? ''}`,
    '',
    '## Décision demandée',
    '',
    `Trancher la ${libellePorte(porte, param).toLowerCase()} de l'initiative ${ini.id}. Le score des attendus est indicatif : la décision reste celle de l'instance.`,
    '',
  ].join('\n')
}

export type EntreeProposerPorte = { id: IniId; porte: CodePorte; issue?: IssuePorte | null | undefined; decideur?: string | undefined }

/**
 * Propose de trancher une porte : crée une décision `porte` en **brouillon**, reliée à l'initiative (lien `franchit`, porte et issue
 * proposée), instance du paramétrage, corps de faits calculés par le code. Rien n'avance : le cycle de validation change quand le
 * décideur **accepte** la décision (`deciderAdr`). Une issue hors des issues paramétrées de la porte est refusée, de même qu'une porte B
 * franchie (go, go avec réserves) sans valeur déclarée (`valeur_non_declaree`, RG-VPB-06) ; une proposition
 * encore ouverte pour la même porte n'est pas doublée. L'ordre des portes n'est jamais imposé (alerte à la lecture).
 */
export const proposerPorte =
  (deps: DepsValidation) =>
  async (entree: EntreeProposerPorte): Promise<Result<Decision, ErreurCommande>> => {
    const acces = autoriser(deps, 'proposerPorte', entree.id)
    if (!acces.ok) return acces
    const porte = CodePorte.safeParse(entree.porte)
    if (!porte.success) return err(validation('porte', 'porte_inconnue'))
    const issue = entree.issue === undefined || entree.issue === null ? null : IssuePorte.safeParse(entree.issue)
    if (issue !== null && !issue.success) return err(validation('issue', 'issue_inconnue'))
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const lue = await charger(deps.depot, entree.id, 'initiative')
      if (!lue.ok) return lue
      const param = await parametrageValidation(deps)
      if (issue?.success && !issuePermise(param, porte.data, issue.data)) return err(validation('issue', 'issue_non_prevue'))
      // RG-VPB-06 : la porte B ne se franchit pas sans valeur déclarée (une issue à fixer par l'instance reste possible : contrôlée à l'acceptation).
      const refus = issue?.success ? refusFranchissement(lue.valeur, porte.data, issue.data) : null
      if (refus !== null) return err(validation('issue', refus))
      const decisions = (await deps.depot.lister('decision')).filter((o): o is Decision => o.type === 'decision')
      const ouverte = decisions.some((d) => d.typeDecision === 'porte' && (d.statut === 'brouillon' || d.statut === 'soumise') && d.liens.some((l) => l.type === 'franchit' && l.cible === entree.id && l.porte === porte.data))
      if (ouverte) return err(validation('porte', 'porte_deja_proposee'))
      const proposee = issue?.success ? issue.data : null
      const idDecision = await prochainId(deps.depot, 'decision')
      const ecrit = await creerAvecId(
        deps, idDecision,
        {
          id: idDecision,
          type: 'decision', typeDecision: 'porte', statut: 'brouillon', titre: `${libellePorte(porte.data, param)} · ${lue.valeur.id}`,
          decideur: entree.decideur?.trim() || param.portes[porte.data].instance, typeInstance: param.portes[porte.data].instance,
          portefeuille: lue.valeur.portefeuille, corps: corpsPorte(lue.valeur, porte.data, param, proposee),
          liens: [{ type: 'franchit', cible: entree.id, porte: porte.data, issue: proposee }], creeLe: deps.horloge.aujourdhui(), creePar: auteur,
        },
        auteur,
      )
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }

export type EntreeDemanderAvis = { id: IniId; decideur?: string | undefined }

/**
 * « Demander un avis DA » : crée une décision `avis_architecture`, la soumet et l'inscrit à la **prochaine séance** de l'instance
 * d'architecture (revue d'architecture avec l'extension Architecture ; sinon le comité DSI, qui trace ainsi l'avis). Sans séance
 * prévue, la demande existe quand même (alerte `aucune_seance_prevue` à la lecture). Une demande encore ouverte n'est pas doublée.
 * L'avis (favorable, avec réserves, défavorable) est posé par le décideur à l'acceptation.
 */
export const demanderAvisArchitecture =
  (deps: DepsValidation) =>
  async (entree: EntreeDemanderAvis): Promise<Result<Decision, ErreurCommande>> => {
    const acces = autoriser(deps, 'demanderAvisArchitecture', entree.id)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const lue = await charger(deps.depot, entree.id, 'initiative')
      if (!lue.ok) return lue
      if (!roleSurObjet(lue.valeur, acces.valeur)) {
        deps.journal.refus({ utilisateur: auteur, usecase: 'demanderAvisArchitecture', raison: 'role_insuffisant', objet: entree.id })
        return err({ code: 'non_autorise', usecase: 'demanderAvisArchitecture' })
      }
      const decisions = (await deps.depot.lister('decision')).filter((o): o is Decision => o.type === 'decision')
      if (decisions.some((d) => d.typeDecision === 'avis_architecture' && (d.statut === 'brouillon' || d.statut === 'soumise') && d.liens.some((l) => l.type === 'avis_sur' && l.cible === entree.id))) {
        return err(validation('avis', 'avis_deja_demande'))
      }
      const typeInstance: TypeInstance = typeInstancePermis(deps, 'revue_architecture').ok ? 'revue_architecture' : 'comite_dsi'
      const aujourdhui = deps.horloge.aujourdhui()
      const ini = lue.valeur
      const brouillon = {
        typeDecision: 'avis_architecture' as const, typeInstance, portefeuille: ini.portefeuille, statut: 'soumise' as const,
        liens: [{ type: 'avis_sur' as const, cible: ini.id, avis: null }],
      }
      const inscription = await inscriptionProchaineSeance(deps, brouillon)
      const idAvis = await prochainId(deps.depot, 'decision')
      const ecrit = await creerAvecId(
        deps, idAvis,
        {
          id: idAvis,
          type: 'decision', ...brouillon, titre: `Avis d'architecture · ${ini.id} · ${ini.titre}`.slice(0, 200),
          decideur: entree.decideur?.trim() || typeInstance, liens: [...brouillon.liens, ...inscription],
          corps: `## Avis demandé\n\n- Initiative : ${ini.id} · ${ini.titre}\n- Instance : ${typeInstance}\n\nAvis attendu de la design authority (favorable, avec réserves, défavorable) avant la porte B.\n`,
          trace: [evenementDecision({ statut: 'brouillon' }, { date: aujourdhui, auteur }, { nature: 'transition', vers: 'soumise', motif: 'Avis demandé' })],
          creeLe: aujourdhui, creePar: auteur,
        },
        auteur,
      )
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }

// --- Effets de l'acceptation (appelés par `deciderAdr`) ---

type EffetValidation = { initiative: Initiative; lien: Decision['liens'][number] }
type ChoixEffet = { issuePorte?: IssuePorte | undefined; avis?: AvisArchitecture | undefined }

const effetPorte = async (deps: DepsEcriture, decision: Decision, choix: ChoixEffet): Promise<Result<EffetValidation | null, ErreurCommande>> => {
  const lien = decision.liens.find((l) => l.type === 'franchit')
  // Un lien `franchit` d'une revue d'engagement (UX-E21) n'a pas de porte : il est traité par l'effet des revues, à la bascule.
  if (lien?.type !== 'franchit' || lien.porte === undefined) return ok(null)
  const porte = lien.porte
  const demandee = choix.issuePorte ?? lien.issue
  if (demandee === null) return err(validation('issuePorte', 'issue_porte_requise'))
  const lue = IssuePorte.safeParse(demandee)
  if (!lue.success) return err(validation('issuePorte', 'issue_inconnue'))
  const issue = lue.data
  const cible = await charger(deps.depot, lien.cible, 'initiative')
  if (!cible.ok) return ok(null)
  // RG-VPB-06 : la valeur est relue au moment de la validation ; sans elle, la porte B n'est pas franchie et la décision reste non validée.
  const refus = refusFranchissement(cible.valeur, porte, issue)
  if (refus !== null) return err(validation('issuePorte', refus))
  const effet = appliquerIssuePorte(cible.valeur, porte, { decision: decision.id, issue, date: deps.horloge.aujourdhui() })
  return ok({ initiative: effet, lien: { ...lien, issue } })
}

const effetAvis = async (deps: DepsEcriture, decision: Decision, choix: ChoixEffet): Promise<Result<EffetValidation | null, ErreurCommande>> => {
  const lien = decision.liens.find((l) => l.type === 'avis_sur')
  if (lien?.type !== 'avis_sur') return ok(null)
  const avis = choix.avis ?? lien.avis
  if (avis === null) return err(validation('avis', 'avis_requis'))
  if (!AvisArchitecture.safeParse(avis).success) return err(validation('avis', 'avis_inconnu'))
  const cible = await charger(deps.depot, lien.cible, 'initiative')
  if (!cible.ok) return ok(null)
  // Avis d'une revue d'engagement (UX-E21) : il se rattache à **cette** revue, même tranchée, sans toucher à son instantané (RG-REV-04) ; une revue disparue n'empêche pas l'avis.
  if (lien.revue !== undefined) {
    const visee = cible.valeur.revues.find((r) => r.id === lien.revue)
    if (visee === undefined) return ok(null)
    return ok({ initiative: { ...cible.valeur, revues: cible.valeur.revues.map((r) => (r.id === visee.id ? rattacherAvis(r, { decision: decision.id, avis }) : r)) }, lien: { ...lien, avis } })
  }
  return ok({ initiative: appliquerAvisAccepte(cible.valeur, { decision: decision.id, avis }), lien: { ...lien, avis } })
}

/**
 * Effet d'une décision `porte` ou `avis_architecture` acceptée : initiative modifiée (cycle de validation ou avis de la porte B),
 * `null` si la décision n'a pas d'effet de ce type. Lit le lien et valide **avant** toute écriture (rien n'est écrit si une erreur est rendue).
 * Une cible disparue ou une issue non fixée n'empêche pas la décision d'exister : c'est l'alerte `*_sans_effet` qui le dit, sauf issue
 * manquante, qui est une erreur de saisie (`issue_porte_requise`, `avis_requis`), et porte B franchie sans valeur déclarée (`valeur_non_declaree`,
 * RG-VPB-06 : la décision reste non validée).
 */
export const effetValidation = async (
  deps: DepsEcriture,
  decision: Decision,
  choix: { issuePorte?: IssuePorte | undefined; avis?: AvisArchitecture | undefined },
): Promise<Result<{ initiative: Initiative; lien: Decision['liens'][number] } | null, ErreurCommande>> => {
  if (decision.typeDecision === 'porte') return effetPorte(deps, decision, choix)
  if (decision.typeDecision === 'avis_architecture') return effetAvis(deps, decision, choix)
  return ok(null)
}
