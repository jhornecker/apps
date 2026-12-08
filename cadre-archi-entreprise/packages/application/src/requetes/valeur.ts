import { err, fusionnerWsjf, QUESTIONS_QUALIFICATION, IniId, NiveauValeur, niveauValeur, ok, scoreWsjf, statutValeurDeclaree, StatutAttendu, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import { peutModifierPriorisation } from '../commandes/priorite.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import { lireSaisieValeur } from '../commandes/valeur.ts'
import { Geste } from './notation-ecrans-sorties.ts'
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
  /** « Remplir avec l'assistant » (UX-E13-F07) : permis si l'assistant est actif, `modifiable` et au moins une réponse de Qualification non vide ; sinon sa raison. */
  remplirAssistant: Geste,
})
export type ApercuValeur = z.infer<typeof ApercuValeur>

/** Notes non enregistrées : une clé absente vaut la note de l'initiative, `null` l'efface. La taille se lit sur 1, 2, 3, 5, 8. */
export type EntreeApercuValeur = {
  id: string
  valeurMetier?: number | null | undefined
  urgence?: number | null | undefined
  reductionRisque?: number | null | undefined
  effetLevier?: number | null | undefined
  taille?: number | null | undefined
}

type DepsApercuValeur = DepsRequete & { assistant?: { readonly actif: boolean } | undefined }

/** « Remplir avec l'assistant » : l'assistant actif d'abord, puis le droit d'enregistrer, puis au moins une réponse de Qualification non vide. */
const gesteRemplir = (actif: boolean, modifiable: boolean, aDesReponses: boolean): Geste =>
  !actif ? { permis: false, raison: 'assistant_inactif' }
    : !modifiable ? { permis: false, raison: 'role' }
      : !aDesReponses ? { permis: false, raison: 'qualification_vide' }
        : { permis: true, raison: null }

/** Aperçu sans écriture : valeur (moyenne au dixième), coût du retard et score WSJF, statut de la valeur déclarée. Tout rôle reconnu. */
export const apercuValeur =
  (deps: DepsApercuValeur) =>
  async (entree: EntreeApercuValeur): Promise<Result<ApercuValeur, ErreurCommande>> => {
    const acces = autoriser(deps, 'apercuValeur', entree.id)
    if (!acces.ok) return acces
    const id = IniId.safeParse(entree.id)
    if (!id.success) return err({ code: 'validation', chemin: 'id', detail: 'id_invalide' })
    const saisie = lireSaisieValeur(entree)
    if (!saisie.ok) return saisie
    const ini = await deps.index.lire(id.data)
    if (ini?.type !== 'initiative') return err({ code: 'objet_introuvable', id: entree.id })
    const wsjf = fusionnerWsjf(ini.wsjf, saisie.valeur.notes)
    const modifiable = peutModifierPriorisation(ini, acces.valeur, 'noterValeur')
    return ok({ niveau: niveauValeur(wsjf), ...scoreWsjf(wsjf), valeurDeclaree: statutValeurDeclaree({ wsjf }), modifiable, remplirAssistant: gesteRemplir(deps.assistant?.actif === true, modifiable, QUESTIONS_QUALIFICATION.some((q) => (ini.qualification[q].reponse?.trim() ?? '') !== '')) })
  }
