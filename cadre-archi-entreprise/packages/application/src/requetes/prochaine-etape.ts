import { err, etatQualification, IniId, ok, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tousVisibles } from './commun.ts'
import { revuesDe } from './revues-vue.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

// « Prochaine étape » de la fiche (UX-E40, LLD wizards § 4.10) : une seule entrée, calculée par le serveur. N'écrit rien.

export const EntreeProchaineEtape = z.strictObject({ id: IniId })

export type ProchaineEtapeVue = {
  readonly genre: 'completer_opportunite' | 'preparer' | 'reprendre' | 'inscrire' | 'aucune'
  readonly porte: 'a' | 'b' | null
  readonly etape: string | null
  readonly comite: { readonly seance: string; readonly date: string } | null
  readonly jauge: { readonly fournis: number; readonly total: number } | null
  /** Codes des attendus encore à fournir (le front les libelle) : la ligne « Manque : … » du bandeau. */
  readonly manque: readonly string[]
  /** Paramètres de la page de l'initiative : `?preparer=a|b|prochaine&etape=<attendu>` ; vide sans prochaine étape. */
  readonly lien: string
}

export const lireProchaineEtape =
  (deps: DepsPortefeuilles) =>
  async (entree: z.infer<typeof EntreeProchaineEtape>): Promise<Result<ProchaineEtapeVue, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireProchaineEtape', entree.id)
    if (!acces.ok) return acces
    const i = (await tousVisibles(deps, 'initiative')).find((x) => x.id === entree.id)
    if (i === undefined) return err({ code: 'objet_introuvable', id: entree.id })
    const vues = await revuesDe(deps, i, acces.valeur)
    const aucune: ProchaineEtapeVue = { genre: 'aucune', porte: null, etape: null, comite: null, jauge: null, manque: [], lien: '' }
    const enPreparation = [...vues.revues].reverse().find((r) => r.trancheeLe === null && (r.type === 'a' || r.type === 'b'))
    if (enPreparation !== undefined) {
      const manquants = enPreparation.attendus.filter((a) => a.statut !== 'fourni')
      const porte = enPreparation.type as 'a' | 'b'
      return ok({
        genre: manquants.length === 0 ? 'inscrire' : 'reprendre', porte, etape: manquants[0]?.code ?? null,
        comite: enPreparation.seance === null ? null : { seance: enPreparation.seance.id, date: enPreparation.seance.date },
        jauge: { fournis: enPreparation.attendus.length - manquants.length, total: enPreparation.attendus.length },
        manque: manquants.map((a) => a.code),
        lien: `?preparer=${porte}${manquants[0] === undefined ? '' : `&etape=${manquants[0].code}`}`,
      })
    }
    const q = etatQualification(i)
    if (q.manquantes.length > 0 && i.validation === 'idee') return ok({ ...aucune, genre: 'completer_opportunite', jauge: { fournis: q.repondues, total: q.total }, lien: '?completer=1' })
    const porte = i.validation === 'idee' ? 'a' : i.validation === 'avant_projet' ? 'b' : null
    return porte === null ? ok(aucune) : ok({ ...aucune, genre: 'preparer', porte, lien: `?preparer=${porte}` })
  }
