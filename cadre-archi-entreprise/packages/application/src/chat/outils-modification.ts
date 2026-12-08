import { CibleSaisie } from '@cadre/domaine'
import { z } from 'zod'
import { LIMITES_CHAT } from './limites.ts'
import type { OutilChat } from './outils-chat.ts'

/** Sous-enveloppe telle que l'utilisateur l'a dite (textes ou nombres : le code normalise les codes et les montants). */
const SousEnveloppeSaisie = z.strictObject({
  montant: z.union([z.string().max(60), z.number()]),
  nature: z.string().max(40).optional(),
  source: z.string().max(40).optional(),
  libelle: z.string().max(120).nullable().optional(),
})
const RunSaisie = z.strictObject({ annuel: z.union([z.string().max(60), z.number()]), nature: z.string().max(40).optional(), debut: z.string().max(40).optional() })

/** Valeur dite par l'utilisateur : texte, nombre, booléen, nul, liste de textes, sous-enveloppes ou run (codes et montants en texte ou nombre). */
export const ValeurSaisie = z.union([
  z.string().max(20_000), z.number(), z.boolean(), z.null(),
  z.array(z.string().max(2000)).max(30),
  z.array(SousEnveloppeSaisie).max(20),
  RunSaisie,
])
export type ValeurSaisie = z.infer<typeof ValeurSaisie>

/** Entrée de `proposer_modification` : l'objet et les changements **tels que l'utilisateur les a dits** ; le code traduit, vérifie et refuse. */
export const EntreeProposerModification = z.strictObject({
  objet: CibleSaisie,
  changements: z.array(z.strictObject({ champ: z.string().max(60), valeur: ValeurSaisie })).min(1).max(LIMITES_CHAT.changementsSaisie),
  mode: z.enum(['ajouter', 'remplacer']).optional(),
})
export type EntreeProposerModification = z.infer<typeof EntreeProposerModification>

/**
 * **BOUCHON du contrat (dev-back : corps de `executer`).** `proposer_modification` n'écrit rien : il valide, normalise, vérifie les droits,
 * calcule les lignes et alertes, range une proposition (`PRO-n`) et arrête le tour. Offert aux rôles de l'action `proposerModification`.
 */
export const proposerModification: OutilChat = {
  nom: 'proposer_modification',
  description:
    "Propose la modification d'un objet existant (initiative, lot, application, décision, NC, capacité, règle, enjeu, gap, instance). N'écrit RIEN : l'utilisateur voit une carte « avant → après » et confirme lui-même. objet : identifiant ; changements : champ du catalogue (voir decrire_type) et valeur telle que l'utilisateur l'a dite (texte, code, montant) ; le système traduit et vérifie.",
  entree: EntreeProposerModification,
  action: 'proposerModification',
  executer: () => Promise.resolve({ contenu: JSON.stringify({ ok: false, erreur: { code: 'non_implemente' } }), erreur: true }),
}

export const OUTILS_MODIFICATION: readonly OutilChat[] = [proposerModification]
