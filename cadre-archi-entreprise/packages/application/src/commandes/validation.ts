import {
  err, ok, rattacherAvis, verifierLivraison, AvisArchitecture, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT,
  type CodeParametre, type Decision, type IniId, type Initiative, type ParametrageValidation, type Result, type ValidationInitiative,
} from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import type { Action } from '../securite/permissions.ts'
import type { LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import { actif, appeler, enErreurCommande, ouvreDegrade, type DepsAssistant } from './appel-assistant.ts'
import { charger, ecrireObjet, enEcriture, preparer, refuserSiFinal, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { roleSurObjet } from './modifier-objet.ts'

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

/** Fin de cycle : `en_realisation` → `livree` (les autres issues passent par la décision d'une revue). */
export const marquerInitiativeLivree =
  (deps: DepsValidation) =>
  async (entree: { id: IniId }): Promise<Result<Initiative, ErreurCommande>> =>
    modifierInitiative(deps, 'marquerInitiativeLivree', entree.id, (ini) => {
      const v = verifierLivraison(ini)
      return v.ok ? ok({ ...ini, validation: v.valeur satisfies ValidationInitiative }) : v
    }, { final: false })

// --- Effets de l'acceptation (appelés par `deciderAdr`) ---

type EffetValidation = { initiative: Initiative; lien: Decision['liens'][number] }
type ChoixEffet = { avis?: AvisArchitecture | undefined }

const effetAvis = async (deps: DepsEcriture, decision: Decision, choix: ChoixEffet): Promise<Result<EffetValidation | null, ErreurCommande>> => {
  const lien = decision.liens.find((l) => l.type === 'avis_sur')
  if (lien?.type !== 'avis_sur') return ok(null)
  const avis = choix.avis ?? lien.avis
  if (avis === null) return err(validation('avis', 'avis_requis'))
  if (!AvisArchitecture.safeParse(avis).success) return err(validation('avis', 'avis_inconnu'))
  const cible = await charger(deps.depot, lien.cible, 'initiative')
  if (!cible.ok) return ok(null)
  // L'avis se rattache à **cette** revue, même tranchée, sans toucher à son instantané (RG-REV-04) ; une revue disparue n'empêche pas l'avis.
  const visee = cible.valeur.revues.find((r) => r.id === lien.revue)
  if (visee === undefined) return ok(null)
  return ok({ initiative: { ...cible.valeur, revues: cible.valeur.revues.map((r) => (r.id === visee.id ? rattacherAvis(r, { decision: decision.id, avis }) : r)) }, lien: { ...lien, avis } })
}

/**
 * Effet d'une décision `avis_architecture` acceptée : l'avis se rattache à la revue visée. `null` si la décision n'a pas d'effet de ce type.
 * Les décisions de revue (`franchit`) ont leur propre effet (`rendreDecisionRevue`). Lit le lien et valide **avant** toute écriture ;
 * un avis manquant est une erreur de saisie (`avis_requis`), une cible ou une revue disparue n'empêche pas la décision d'exister.
 */
export const effetValidation = async (
  deps: DepsEcriture,
  decision: Decision,
  choix: { avis?: AvisArchitecture | undefined },
): Promise<Result<{ initiative: Initiative; lien: Decision['liens'][number] } | null, ErreurCommande>> =>
  decision.typeDecision === 'avis_architecture' ? effetAvis(deps, decision, choix) : ok(null)
