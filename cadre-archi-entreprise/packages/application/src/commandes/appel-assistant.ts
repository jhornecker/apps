import { err, ok, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { Assistant, DemandeAssistant, ErreurAssistant, JournalIa, ReponseAssistant, StatutAppelIa } from '../ports/assistant.ts'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type DepsAssistant = DepsEcriture & { assistant?: Assistant | undefined; traces?: JournalIa | undefined }

const maintenant = (): number => Date.now()

/**
 * Un appel tracé : mesure la durée, appelle le port, trace le résultat (ok ou non), valide la sortie par schéma.
 * Une sortie qui n'est pas du JSON conforme est rejetée (jamais « réparée »).
 */
export const appeler = async <S extends z.ZodType>(
  deps: DepsAssistant,
  utilisateur: string,
  demande: Omit<DemandeAssistant, 'schemaSortie'>,
  schema: S,
): Promise<Result<{ sortie: z.infer<S>; reponse: ReponseAssistant }, ErreurAssistant | ErreurCommande>> => {
  const debut = maintenant()
  const assistant = deps.assistant as Assistant
  let r: Result<ReponseAssistant, ErreurAssistant>
  try {
    r = await assistant.completer({ ...demande, schemaSortie: z.toJSONSchema(schema) as Record<string, unknown> })
  } catch {
    // Un adaptateur qui lève (hors Result) est une indisponibilité : mode dégradé, appel tracé.
    r = err({ code: 'assistant_indisponible' })
  }
  const duree = maintenant() - debut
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
    await tracer(r.erreur.code === 'assistant_indisponible' ? 'indisponible' : r.erreur.code === 'quota_atteint' ? 'quota' : 'erreur')
    return r
  }
  let brut: unknown
  try {
    brut = JSON.parse(r.valeur.contenu)
  } catch {
    await tracer('sortie_invalide', r.valeur)
    return err(validation('sortie', 'sortie_assistant_invalide'))
  }
  const lu = schema.safeParse(brut)
  if (!lu.success) {
    await tracer('sortie_invalide', r.valeur)
    return err(validation('sortie', 'sortie_assistant_invalide'))
  }
  await tracer('ok', r.valeur)
  return ok({ sortie: lu.data, reponse: r.valeur })
}

export const actif = (deps: DepsAssistant): boolean => deps.assistant?.actif === true

/** Indisponibilité et quota ouvrent le mode dégradé ; tout autre échec du fournisseur est remonté (sans détail). */
export const ouvreDegrade = (e: ErreurAssistant | ErreurCommande): boolean => e.code === 'assistant_indisponible' || e.code === 'quota_atteint'
export const enErreurCommande = (e: ErreurAssistant | ErreurCommande): ErreurCommande =>
  e.code === 'assistant_erreur' ? validation('assistant', 'assistant_erreur') : (e as ErreurCommande)

