import { err, ok, ConvId, FORMATS_FICHIER_CHAT, MAX_FICHIERS_CHAT, MAX_RANGS_FICHIER_CHAT, FichierId, type FichierChat, type Result } from '@cadre/domaine'
import type { DepsChat } from '../chat/deps.ts'
import { LIMITES_CHAT } from '../chat/limites.ts'
import { autoriser } from '../securite/autoriser.ts'
import { majConversation } from './chat.ts'
import { validation, type ErreurCommande } from './commun.ts'
import { lireClasseurCollecte } from './importer-collecte.ts'
import { resumeClasseur } from '../chat/collecte.ts'
import { feuilleLue } from '../chat/tableau/lire-tableau.ts'

const TAILLE_MAX_DEFAUT = 10 * 1024 * 1024

const nomAssaini = (nom: string): string => (nom.split(/[\\/]/).pop() ?? '').replaceAll(/[^\w.\- ()]/g, '_').slice(0, 120)

export type FichierChatVu = Omit<FichierChat, 'passages'>

type Passages = { readonly passages: readonly { readonly repere: string; readonly texte: string }[] }

/** Classeur de collecte, arbitrage ou tableau libre : le modèle n'en reçoit qu'un résumé écrit par le code. */
const lireTableauLibre = (deps: DepsChat, nom: string, format: 'xlsx' | 'csv', octets: Uint8Array): Result<Passages, ErreurCommande> => {
  // Le gabarit de collecte est reconnu avant tout ; sinon c'est un tableau libre (L5), lu en valeur en cache : le modèle n'en reçoit qu'un résumé écrit par le code.
  const collecte = format === 'xlsx' ? lireClasseurCollecte(deps, octets) : undefined
  if (collecte?.ok === true) return ok({ passages: [{ repere: 'classeur', texte: resumeClasseur(nom, collecte.valeur) }] })
  const lecteur = format === 'xlsx' ? deps.lecteur : deps.lecteurCsv
  const lu = lecteur?.lire(octets, { formules: 'valeur_en_cache' })
  // Refus de la lecture en tableau libre (trop de colonnes, liens externes…) : c'est la vraie raison, pas celle du gabarit de collecte, qui refuse toute formule.
  if (lu !== undefined && !lu.ok) return lu
  const illisible = (): Result<Passages, ErreurCommande> => (collecte !== undefined && !collecte.ok ? collecte : err({ code: 'import_refuse', raison: 'illisible' }))
  if (lu === undefined) return illisible()
  const feuille = feuilleLue(lu.valeur)
  const arbitrage = lu.valeur.feuilles.some((f) => /^arbitrage_/.test(f.nom))
  if (feuille === undefined && !arbitrage) return illisible()
  const lignes = feuille?.lignes.length ?? 0
  const texte = arbitrage
    ? `Fichier d'arbitrage « ${nom} » déposé : outil à appeler, preparer_masse_source avec source { genre: "document" }. Les cellules ne sont pas montrées.`
    : `Tableau « ${nom} » : ${String(lignes)} lignes lues, ${String(Math.max(0, ...(feuille?.lignes ?? []).map((l) => l.length)))} colonnes. Outil à appeler : preparer_masse_source avec source { genre: "document" }. Les cellules ne sont pas montrées.`
  return ok({ passages: [{ repere: 'tableau', texte }] })
}

/**
 * Texte d'un fichier pour le modèle. Un classeur (xlsx, UX-E11) est lu **par le code** comme classeur de collecte : le modèle n'en reçoit
 * qu'un résumé écrit par le code (lignes par feuille, outil à appeler), jamais les cellules. Les autres formats passent par `LecteurDocuments`.
 */
const lirePassages = (deps: DepsChat, nom: string, format: FichierChat['format'], octets: Uint8Array): Result<Passages, ErreurCommande> => {
  if (format === 'xlsx' || format === 'csv') return lireTableauLibre(deps, nom, format, octets)
  if (deps.lecteurDocuments === undefined) return err(validation('chat', 'non_configure'))
  return deps.lecteurDocuments.lire({ nom, octets })
}

/**
 * Dépose un fichier dans une conversation (pptx, docx, pdf, md, xlsx) : le texte, lu par `LecteurDocuments`, devient une donnée
 * délimitée pour le modèle, jamais une instruction. L'original reste sous `F<n>` (jamais un nom de fichier comme chemin) avec la
 * conversation ; il ne devient pièce jointe d'un objet qu'à une création confirmée. Aucun appel au modèle.
 */
export const deposerFichierChat =
  (deps: DepsChat) =>
  async (entree: { conversation: string; nom: string; contenu: Uint8Array }): Promise<Result<FichierChatVu, ErreurCommande>> => {
    const acces = autoriser(deps, 'deposerFichierChat', entree.conversation)
    if (!acces.ok) return acces
    const depot = deps.conversations
    if (depot === undefined) return err(validation('chat', 'non_configure'))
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
    if (existante.fichiers.filter((f) => f.retireLe === null).length >= Math.min(MAX_FICHIERS_CHAT, LIMITES_CHAT.fichiers)) return err({ code: 'import_refuse', raison: 'trop_de_documents' })
    const lu = lirePassages(deps, nom, format, entree.contenu)
    if (!lu.ok) return lu
    const caracteres = lu.valeur.passages.reduce((n, p) => n + p.texte.length, 0)
    if (caracteres === 0) return err({ code: 'import_refuse', raison: 'illisible' })
    if (caracteres > LIMITES_CHAT.fichierTexte) return err({ code: 'import_refuse', raison: 'trop_long' })
    const maintenant = deps.horloge.maintenant()
    let ajoute: FichierChat | undefined
    const r = await majConversation(deps, proprietaire, id.data, (c) => {
      if (c.fichiers.filter((f) => f.retireLe === null).length >= MAX_FICHIERS_CHAT) return err({ code: 'import_refuse', raison: 'trop_de_documents' })
      // § 22 : le rang monte toujours (F1 à F9) ; un rang retiré n'est jamais rendu.
      const prochain = Math.max(0, ...c.fichiers.map((f) => Number(f.id.slice(1)))) + 1
      const libre = prochain > MAX_RANGS_FICHIER_CHAT ? undefined : FichierId.parse(`F${String(prochain)}`)
      if (libre === undefined) return err({ code: 'import_refuse', raison: 'trop_de_documents' })
      ajoute = { id: libre, nom, format, taille: entree.contenu.byteLength, caracteres, passages: lu.valeur.passages.map((p) => ({ repere: p.repere.slice(0, 120), texte: p.texte })), deposeLe: maintenant, retireLe: null }
      return ok({ ...c, modifieLe: maintenant, fichiers: [...c.fichiers, ajoute] })
    })
    if (!r.ok || ajoute === undefined) return r.ok ? err(validation('fichier', 'echec')) : r
    // L'original d'abord n'est pas possible (l'ID est choisi sous verrou) : un échec ici laisse un fichier listé sans original, joint à rien.
    await depot.ecrireFichier(proprietaire, id.data, ajoute.id, entree.contenu)
    return ok({ id: ajoute.id, nom: ajoute.nom, format: ajoute.format, taille: ajoute.taille, caracteres: ajoute.caracteres, deposeLe: ajoute.deposeLe, retireLe: null })
  }
