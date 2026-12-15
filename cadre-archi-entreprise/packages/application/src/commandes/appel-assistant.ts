import { err, ok, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { type Assistant, type DemandeAssistant, type ErreurAssistant, type JournalIa, type ReponseAssistant, type StatutAppelIa } from '../ports/assistant.ts'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

/** Ligne de diagnostic (journal d'exploitation) : des faits mesurés, jamais un contenu de prompt ou de réponse. */
export type Diagnostic = (evenement: Readonly<Record<string, string | number | boolean>>) => void

export type DepsAssistant = DepsEcriture & { assistant?: Assistant | undefined; traces?: JournalIa | undefined; diagnostic?: Diagnostic | undefined }

const maintenant = (): number => Date.now()

/**
 * Un appel tracé : mesure la durée, appelle le port, trace le résultat (ok ou non), valide la sortie par schéma.
 * Une sortie qui n'est pas du JSON conforme est rejetée (jamais « réparée »).
 */
export const appeler = async <S extends z.ZodType>(
  deps: Pick<DepsAssistant, 'assistant' | 'traces' | 'diagnostic' | 'horloge'>,
  utilisateur: string,
  demande: Omit<DemandeAssistant, 'schemaSortie'>,
  schema: S,
): Promise<Result<{ sortie: z.infer<S>; reponse: ReponseAssistant }, ErreurAssistant | ErreurCommande>> => {
  const debut = maintenant()
  const assistant = deps.assistant as Assistant
  let r: Result<ReponseAssistant, ErreurAssistant>
  try {
    r = await assistant.completer({ ...demande, schemaSortie: z.toJSONSchema(schema) })
  } catch {
    // Un adaptateur qui lève (hors Result) est une indisponibilité : mode dégradé, appel tracé.
    r = err({ code: 'assistant_indisponible' })
  }
  const duree = maintenant() - debut
  const dire = (statut: string, plus: Record<string, string | number | boolean> = {}): void => {
    try {
      const champsArret = r.ok && r.valeur.arret !== undefined ? { arret: r.valeur.arret } : {}
      deps.diagnostic?.({
        evenement: 'assistant_appel', usage: demande.usage, objet: demande.objet, statut, dureeMs: duree,
        caracteresEntree: demande.donnees.reduce((n, d) => n + d.contenu.length, 0),
        ...(demande.images === undefined ? {} : { images: demande.images.length }),
        ...(r.ok ? { modele: r.valeur.modele, jetonsEntree: r.valeur.jetonsEntree, jetonsSortie: r.valeur.jetonsSortie, caracteresReponse: r.valeur.contenu.length, ...champsArret } : {}),
        ...plus,
      })
    } catch {
      // Le diagnostic ne doit jamais couper un appel.
    }
  }
  const tracer = async (statut: StatutAppelIa, reponse?: ReponseAssistant): Promise<void> => {
    try {
      await deps.traces?.tracer({
        date: deps.horloge.aujourdhui(), utilisateur, usage: demande.usage, objet: demande.objet,
        modele: reponse?.modele ?? null, versionPrompt: reponse?.versionPrompt ?? null, dureeMs: duree,
        jetonsEntree: reponse?.jetonsEntree ?? 0, jetonsSortie: reponse?.jetonsSortie ?? 0, statut,
      })
    } catch {
      // La trace est un journal : son échec (disque plein) ne doit pas perdre un appel déjà payé ni couper le flux.
    }
  }
  if (!r.ok) {
    let statut: StatutAppelIa
    if (r.erreur.code === 'assistant_indisponible') statut = 'indisponible'
    else if (r.erreur.code === 'quota_atteint') statut = 'quota'
    else statut = 'erreur'
    await tracer(statut)
    dire(r.erreur.code)
    return r
  }
  let brut: unknown
  try {
    brut = JSON.parse(r.valeur.contenu)
  } catch {
    await tracer('sortie_invalide', r.valeur)
    const fin = r.valeur.contenu.trimEnd().slice(-1)
    dire('sortie_invalide', { raison: 'json_illisible', finitParAccolade: fin === '}', commenceParAccolade: r.valeur.contenu.trimStart().startsWith('{') })
    return err(validation('sortie', 'sortie_assistant_invalide'))
  }
  const lu = schema.safeParse(brut)
  if (!lu.success) {
    await tracer('sortie_invalide', r.valeur)
    const [p] = lu.error.issues
    dire('sortie_invalide', { raison: 'schema_non_conforme', chemin: (p?.path ?? []).join('.').slice(0, 120), regle: p?.code ?? '' })
    return err(validation('sortie', 'sortie_assistant_invalide'))
  }
  await tracer('ok', r.valeur)
  dire('ok')
  return ok({ sortie: lu.data, reponse: r.valeur })
}

export const actif = (deps: Pick<DepsAssistant, 'assistant'>): boolean => deps.assistant?.actif === true

/** Indisponibilité et quota ouvrent le mode dégradé ; tout autre échec du fournisseur est remonté (sans détail). */
export const ouvreDegrade = (e: ErreurAssistant | ErreurCommande): boolean => e.code === 'assistant_indisponible' || e.code === 'quota_atteint'
/** Suffixe `_http_<statut>` du code d'erreur du fournisseur, vide sans statut. */
export const suffixeHttp = (statut: number | undefined): string => (statut === undefined ? '' : `_http_${String(statut)}`)

/**
 * Détail visible de l'erreur du fournisseur : le statut HTTP et, seulement si c'est un code court (pas un texte libre du
 * fournisseur), la raison. `assistant_erreur_http_401`, `assistant_erreur_tronquee_sans_texte`. Le message complet reste au journal.
 */
const detailAssistant = (e: Extract<ErreurAssistant, { code: 'assistant_erreur' }>): string => {
  const http = suffixeHttp(e.statut)
  const raison = e.raison !== undefined && /^[a-z_0-9]{1,40}$/.test(e.raison) ? `_${e.raison}` : ''
  return `assistant_erreur${http}${raison}`
}

export const enErreurCommande = (e: ErreurAssistant | ErreurCommande): ErreurCommande =>
  e.code === 'assistant_erreur' ? validation('assistant', detailAssistant(e)) : (e as ErreurCommande)

