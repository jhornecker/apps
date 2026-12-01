import { err, ok, ConvId, FORMATS_FICHIER_CHAT, MAX_FICHIERS_CHAT, type FichierChat, type FichierId, type Result } from '@cadre/domaine'
import type { DepsChat } from '../chat/deps.ts'
import { LIMITES_CHAT } from '../chat/limites.ts'
import { autoriser } from '../securite/autoriser.ts'
import { majConversation } from './chat.ts'
import { validation, type ErreurCommande } from './commun.ts'

const TAILLE_MAX_DEFAUT = 10 * 1024 * 1024

const nomAssaini = (nom: string): string => (nom.split(/[\\/]/).pop() ?? '').replaceAll(/[^\w.\- ()]/g, '_').slice(0, 120)

export type FichierChatVu = Omit<FichierChat, 'passages'>

/**
 * Dépose un fichier dans une conversation (pptx, docx, pdf, md) : le texte, lu par `LecteurDocuments`, devient une donnée
 * délimitée pour le modèle, jamais une instruction. L'original reste sous `F<n>` (jamais un nom de fichier comme chemin) avec la
 * conversation ; il ne devient pièce jointe d'un objet qu'à une création confirmée. Aucun appel au modèle.
 */
export const deposerFichierChat =
  (deps: DepsChat) =>
  async (entree: { conversation: string; nom: string; contenu: Uint8Array }): Promise<Result<FichierChatVu, ErreurCommande>> => {
    const acces = autoriser(deps, 'deposerFichierChat', entree.conversation)
    if (!acces.ok) return acces
    const depot = deps.conversations
    const lecteur = deps.lecteurDocuments
    if (depot === undefined || lecteur === undefined) return err(validation('chat', 'non_configure'))
    const id = ConvId.safeParse(entree.conversation)
    if (!id.success) return err(validation('conversation', 'id_invalide'))
    const proprietaire = acces.valeur.id
    const existante = await depot.lire(proprietaire, id.data)
    if (existante === undefined) return err({ code: 'objet_introuvable', id: entree.conversation })
    const nom = nomAssaini(entree.nom)
    const extension = /\.([A-Za-z0-9]+)$/.exec(nom)?.[1]?.toLowerCase()
    const format = FORMATS_FICHIER_CHAT.find((f) => f === extension)
    if (format === undefined || entree.contenu.byteLength === 0) return err({ code: 'import_refuse', raison: 'format' })
    if (entree.contenu.byteLength > (deps.tailleMaxImport ?? TAILLE_MAX_DEFAUT)) return err({ code: 'import_refuse', raison: 'taille' })
    if (existante.fichiers.length >= Math.min(MAX_FICHIERS_CHAT, LIMITES_CHAT.fichiers)) return err({ code: 'import_refuse', raison: 'trop_de_documents' })
    const lu = lecteur.lire({ nom, octets: entree.contenu })
    if (!lu.ok) return lu
    const caracteres = lu.valeur.passages.reduce((n, p) => n + p.texte.length, 0)
    if (caracteres === 0) return err({ code: 'import_refuse', raison: 'illisible' })
    if (caracteres > LIMITES_CHAT.fichierTexte) return err({ code: 'import_refuse', raison: 'trop_long' })
    const maintenant = deps.horloge.maintenant()
    let ajoute: FichierChat | undefined
    const r = await majConversation(deps, proprietaire, id.data, (c) => {
      if (c.fichiers.length >= MAX_FICHIERS_CHAT) return err({ code: 'import_refuse', raison: 'trop_de_documents' })
      const utilises = new Set(c.fichiers.map((f) => f.id))
      const libre = (['F1', 'F2', 'F3'] as const).find((f) => !utilises.has(f))
      if (libre === undefined) return err({ code: 'import_refuse', raison: 'trop_de_documents' })
      ajoute = { id: libre, nom, format, taille: entree.contenu.byteLength, caracteres, passages: lu.valeur.passages.map((p) => ({ repere: p.repere.slice(0, 120), texte: p.texte })), deposeLe: maintenant }
      return ok({ ...c, modifieLe: maintenant, fichiers: [...c.fichiers, ajoute] })
    })
    if (!r.ok || ajoute === undefined) return r.ok ? err(validation('fichier', 'echec')) : r
    // L'original d'abord n'est pas possible (l'ID est choisi sous verrou) : un échec ici laisse un fichier listé sans original, joint à rien.
    await depot.ecrireFichier(proprietaire, id.data, ajoute.id as FichierId, entree.contenu)
    return ok({ id: ajoute.id, nom: ajoute.nom, format: ajoute.format, taille: ajoute.taille, caracteres: ajoute.caracteres, deposeLe: ajoute.deposeLe })
  }
