import { err, fusionnerWsjf, IniId, NiveauValeur, niveauValeur, NoteTaille, ok, scoreWsjf, statutValeurDeclaree, StatutAttendu, type Result, type SaisieWsjf } from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import { PERMISSIONS, type Action } from '../securite/permissions.ts'
import { roleSurObjet } from '../commandes/modifier-objet.ts'
import type { Utilisateur } from '../ports/identite.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import { lireSaisieValeur } from '../commandes/valeur.ts'
import type { DepsRequete } from './commun.ts'

/** Aperçu de l'onglet Valeur (UX-E08-F01, RG-VAL-07) : tout est calculé ici, l'écran n'additionne rien. */
export const ApercuValeur = z.strictObject({
  niveau: NiveauValeur,
  coutDuRetard: z.number().int().nullable(),
  score: z.number().nullable(),
  /** Statut de l'attendu `valeur_declaree` de la porte B (UX-E08-F02) avec ces notes. */
  valeurDeclaree: StatutAttendu,
  /** L'utilisateur peut-il enregistrer (`noterValeur`) : même garde que la commande (rôle, initiative non finale) ; le front n'affiche que ça (UX-E08-F03, RG-OVA-06). */
  modifiable: z.boolean(),
})
export type ApercuValeur = z.infer<typeof ApercuValeur>

const FINALS: readonly string[] = ['cloturee', 'abandonnee']
const permis = (u: Utilisateur, action: Action): boolean => u.roles.some((role) => PERMISSIONS[action].includes(role))

/** Notes non enregistrées : une clé absente vaut la note de l'initiative, `null` l'efface. La taille se lit sur 1, 2, 3, 5, 8. */
export type EntreeApercuValeur = {
  id: string
  valeurMetier?: number | null | undefined
  urgence?: number | null | undefined
  reductionRisque?: number | null | undefined
  effetLevier?: number | null | undefined
  taille?: number | null | undefined
}

/** Aperçu sans écriture : valeur (moyenne au dixième), coût du retard et score WSJF, statut de la valeur déclarée. Tout rôle reconnu. */
export const apercuValeur =
  (deps: DepsRequete) =>
  async (entree: EntreeApercuValeur): Promise<Result<ApercuValeur, ErreurCommande>> => {
    const acces = autoriser(deps, 'apercuValeur', entree.id)
    if (!acces.ok) return acces
    const id = IniId.safeParse(entree.id)
    if (!id.success) return err({ code: 'validation', chemin: 'id', detail: 'id_invalide' })
    const saisie = lireSaisieValeur(entree)
    if (!saisie.ok) return saisie
    let notes: SaisieWsjf = saisie.valeur.notes
    if (entree.taille !== undefined) {
      const taille = entree.taille === null ? { success: true as const, data: null } : NoteTaille.safeParse(entree.taille)
      if (!taille.success) return err({ code: 'validation', chemin: 'taille', detail: 'valeur_invalide' })
      notes = { ...notes, taille: taille.data }
    }
    const ini = await deps.index.lire(id.data)
    if (ini?.type !== 'initiative') return err({ code: 'objet_introuvable', id: entree.id })
    const wsjf = fusionnerWsjf(ini.wsjf, notes)
    const modifiable = permis(acces.valeur, 'noterValeur') && roleSurObjet(ini, acces.valeur) && !FINALS.includes(ini.statut)
    return ok({ niveau: niveauValeur(wsjf), ...scoreWsjf(wsjf), valeurDeclaree: statutValeurDeclaree({ valeur: ini.valeur, wsjf }), modifiable })
  }
