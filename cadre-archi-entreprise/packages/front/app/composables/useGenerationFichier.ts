import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { porteBrut } from '#porte'
import { messageErreur } from '~/utils/erreurs'
import { declencherTelechargement } from '~/utils/telechargement'

/** Pièce jointe rendue par une commande « Générer… » (le serveur la range dans `documents/` de l'objet). */
export type PieceGeneree = { nom: string; chemin: string }

/** Lien de lecture d'une pièce jointe d'un objet, servi par le BFF. */
export const hrefPieceJointe = (objet: string, chemin: string): string => `/api/objects/${encodeURIComponent(objet)}/documents?chemin=${encodeURIComponent(chemin)}`

/** Lit la pièce d'une réponse de commande : `{ nom, chemin }` (slide, pack) ou `{ piece: { nom, chemin } }` (dossiers). Rien sinon. */
export const pieceDeReponse = (r: unknown): PieceGeneree | undefined => {
  const direct = r as { nom?: unknown; chemin?: unknown; piece?: { nom?: unknown; chemin?: unknown } } | null | undefined
  const p = direct?.piece ?? direct
  return typeof p?.nom === 'string' && typeof p.chemin === 'string' && p.chemin.startsWith('documents/') ? { nom: p.nom, chemin: p.chemin } : undefined
}

/**
 * Comportement commun de tous les boutons « Générer… » (slide de décision, pack de séance, dossier pptx et docx, dossier de porte) : le fichier est
 * joint à la fiche par le serveur, puis **téléchargé tout de suite**, et un message le dit. Si le téléchargement automatique échoue, le message
 * le dit aussi et le lien reste utilisable. Les droits restent ceux de la commande, appliqués par le serveur.
 */
export const useGenerationFichier = () => {
  const { t, te } = useI18n()
  const occupe = ref(false)
  const info = ref('')
  const erreur = ref('')
  const piece = ref<{ nom: string; href: string } | undefined>(undefined)
  /** Télécharge une pièce déjà jointe à l'objet ; rend `false` si le navigateur n'a pas pu la lire. */
  const telecharger = async (objet: string, p: PieceGeneree): Promise<boolean> => {
    try {
      const r = await porteBrut(hrefPieceJointe(objet, p.chemin), { method: 'GET' } as RequestInit)
      if (!r.ok) return false
      declencherTelechargement(p.nom, r.headers.get('content-type') ?? 'application/octet-stream', new Uint8Array(await r.arrayBuffer()))
      return true
    } catch {
      return false
    }
  }
  /** Reçoit la réponse d'une commande déjà exécutée ailleurs (formulaire de commande) : télécharge et dit. */
  const recevoir = async (objet: string, reponse: unknown): Promise<PieceGeneree | undefined> => {
    const p = pieceDeReponse(reponse)
    piece.value = p === undefined ? undefined : { nom: p.nom, href: hrefPieceJointe(objet, p.chemin) }
    if (p === undefined) return undefined
    const ok = await telecharger(objet, p)
    info.value = t(ok ? 'export.fichier_joint' : 'export.fichier_joint_sans_telechargement', { nom: p.nom })
    return p
  }
  /** Lance la commande puis `recevoir`. Un seul appel à la fois ; l'échec se traduit comme partout. */
  const generer = async (objet: string, commande: () => Promise<unknown>): Promise<unknown> => {
    if (occupe.value) return undefined
    occupe.value = true
    erreur.value = ''
    info.value = ''
    try {
      const r = await commande()
      await recevoir(objet, r)
      return r
    } catch (e) {
      erreur.value = messageErreur(e, t, te)
      return undefined
    } finally {
      occupe.value = false
    }
  }
  return { occupe, info, erreur, piece, generer, recevoir, telecharger }
}
