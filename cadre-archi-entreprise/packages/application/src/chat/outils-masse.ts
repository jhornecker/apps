import { z } from 'zod'
import { EntreeConsigne } from './masse/consigne.ts'
import { EntreeSegment } from './masse/segment.ts'
import type { OutilChat } from './outils-chat.ts'

/** Entrée de `proposer_masse` : le **segment** et la **consigne** tels que l'utilisateur les a dits ; le code résout, calcule chaque ligne et vérifie les droits. */
export const EntreeProposerMasse = z.strictObject({ segment: EntreeSegment, ...EntreeConsigne.shape })
export type EntreeProposerMasse = z.infer<typeof EntreeProposerMasse>

/**
 * `proposer_masse` (UX-E13-L4) : n'écrit RIEN. Résout le segment (`resoudreSegment`), normalise la consigne (`normaliserConsigne`), calcule chaque ligne
 * (`lignesMasse`) et les alertes agrégées (`alertesMasse`), range une proposition `PRO-n` (jeton, 30 minutes ; les propositions en attente deviennent `remplacee`)
 * et arrête le tour. Le résultat rendu au modèle ne contient que des **comptes et des codes** : aucun identifiant, aucun titre, aucune valeur de ligne.
 * **Bouchon du contrat** : le corps est écrit par dev-back.
 */
export const proposerMasse: OutilChat = {
  nom: 'proposer_masse',
  description:
    "Prépare la mise à jour en masse de plusieurs objets d'un même type (« toutes ces initiatives », « les initiatives du portefeuille X », « INI-004, INI-007 et INI-009 »). N'écrit RIEN : l'utilisateur voit une carte avec le segment, la consigne, le total et le tableau « avant → après » de chaque ligne, et confirme lui-même. segment : `page` quand l'utilisateur parle de la liste qu'il voit, `filtre` quand il décrit le segment (type et filtres de l'écran Liste), `liste` quand il nomme les identifiants dans sa phrase (50 au plus) ; ne liste jamais les objets toi-même. changements : le champ du catalogue (voir decrire_type) et, soit la valeur telle que l'utilisateur l'a dite, soit une règle (`pourcentage` : « +10 % », `decalage` : « décale d'un trimestre ») ; le système résout le segment, calcule chaque ligne et vérifie les droits, et refuse ce qui est ambigu (pose alors la question). Ne rappelle pas l'outil après : attends la confirmation de l'utilisateur.",
  entree: EntreeProposerMasse,
  action: 'proposerMasse',
  async executer(ctx, brut) {
    void ctx
    void brut
    return { contenu: JSON.stringify({ ok: false, erreur: { code: 'non_implemente' } }), erreur: true }
  },
}

export const OUTILS_MASSE: readonly OutilChat[] = [proposerMasse]
