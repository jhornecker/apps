import {
  BORNES_IDEE, enjeuxDeIdee, err, IdeId as SchemaIdeId, IniId as SchemaIniId, ok, Valeur,
  type Commentaire, type EnjId, type GainsIdee, type Idee, type IdeId, type Initiative, type IniId, type LienDocumentIdee, type MotifEcart,
  type PieceJointe, type Result, type TYPES_VISUEL_IDEE,
} from '@cadre/domaine'
import { charger, creerAvecId, ecrireObjet, enEcriture, enregistrer, prochainId, validation, type ErreurCommande } from './commun.ts'
import { TYPES_AUTORISES } from '../documents/pieces-jointes.ts'
import { gestesDe, horsStatut, noterPersonne, portefeuillesDuPerimetre, prevenirDemandeur, reactionsOu, roleDeCommentaire, gouvernePartout, type DepsIdeation } from '../ideation/commun.ts'
import { autoriser } from '../securite/autoriser.ts'

// Idéation (UX-E17, LLD docs/lld/ideation.md § 4) : les gestes de tous (déposer, modifier, soutenir, passer, commenter) et ceux de la gouvernance (incorporer,
// écarter, remettre à l'étude). Aucune règle n'est dans les routes ni dans le front : le rôle, le statut et le périmètre se contrôlent ici.

/** Fichier reçu par une commande : le nom d'origine et les octets (la route décode le base64). */
export type FichierRecu = { readonly nom: string; readonly contenu: Uint8Array }

export type ChampsIdee = {
  corps?: string | undefined
  gains?: GainsIdee | null | undefined
  /** Enjeux visés (5 au plus, existants et non dépréciés). */
  enjeux?: readonly EnjId[] | undefined
  portefeuille?: string | null | undefined
  liensDocuments?: readonly LienDocumentIdee[] | undefined
}
export type EntreeDeposerIdee = ChampsIdee & { titre: string; visuel?: FichierRecu | undefined }
export type EntreeModifierIdee = ChampsIdee & { id: IdeId; titre?: string | undefined; visuel?: FichierRecu | null | undefined }

const extensionDe = (nom: string): string => {
  const i = nom.lastIndexOf('.')
  return i <= 0 ? '' : nom.slice(i).toLowerCase()
}
const TYPE_VISUEL: Readonly<Record<string, (typeof TYPES_VISUEL_IDEE)[number]>> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }

/** Contrôles du visuel (png, jpg ou webp, 2 Mo au plus, non vide) : les mêmes codes que les pièces jointes. */
const controlerVisuel = (f: FichierRecu): Result<string, ErreurCommande> => {
  const extension = extensionDe(f.nom)
  if (TYPE_VISUEL[extension] === undefined) return err({ code: 'piece_jointe_refusee', raison: 'type' })
  if (f.contenu.byteLength === 0) return err({ code: 'piece_jointe_refusee', raison: 'vide' })
  if (f.contenu.byteLength > BORNES_IDEE.visuelOctets) return err({ code: 'piece_jointe_refusee', raison: 'taille' })
  return ok(extension)
}

/** Les enjeux visés : 5 au plus, sans doublon, existants et non abandonnés (`enjeu_invalide` sinon). */
const verifierEnjeux = async (deps: DepsIdeation, enjeux: readonly EnjId[]): Promise<Result<readonly EnjId[], ErreurCommande>> => {
  const uniques = [...new Set(enjeux)]
  if (uniques.length > BORNES_IDEE.enjeux) return err(validation('enjeux', 'trop_d_enjeux'))
  for (const id of uniques) {
    const lu = await deps.depot.lire(id)
    if (!lu.ok || lu.valeur.type !== 'enjeu' || lu.valeur.depreciation !== null) return err(validation('enjeux', 'enjeu_invalide'))
  }
  return ok(uniques)
}

const liensSert = (enjeux: readonly EnjId[]) => enjeux.map((cible) => ({ type: 'sert' as const, cible, couverture: null }))

/** Dépose une idée : seul le titre est obligatoire (RG-IDE-01) ; le demandeur est la session (RG-IDE-02) ; 10 dépôts par personne et par jour au plus. */
export const deposerIdee =
  (deps: DepsIdeation) =>
  async (entree: EntreeDeposerIdee): Promise<Result<{ id: IdeId }, ErreurCommande>> => {
    const acces = autoriser(deps, 'deposerIdee')
    if (!acces.ok) return acces
    await noterPersonne(deps, acces.valeur)
    const auteur = acces.valeur.id
    const jour = deps.horloge.aujourdhui()
    let extension: string | undefined
    if (entree.visuel !== undefined) {
      const controle = controlerVisuel(entree.visuel)
      if (!controle.ok) return controle
      if (deps.documents === undefined) return err(validation('visuel', 'fonction_inactive'))
      extension = controle.valeur
    }
    return enEcriture(async () => {
      const enjeux = await verifierEnjeux(deps, entree.enjeux ?? [])
      if (!enjeux.ok) return enjeux
      const deposees = (await deps.depot.lister('idee')).filter((o) => o.creePar === auteur && o.creeLe === jour).length
      if (deposees >= BORNES_IDEE.depotsParJour) return err(validation('titre', 'trop_d_idees'))
      const id = SchemaIdeId.parse(await prochainId(deps.depot, 'idee'))
      const chemin = entree.visuel !== undefined && extension !== undefined && deps.documents !== undefined ? await deps.documents.deposer(id, extension, entree.visuel.contenu) : undefined
      const ecrit = await creerAvecId(deps, id, {
        id, type: 'idee', statut: 'a_l_etude', titre: entree.titre, corps: entree.corps ?? '', gains: entree.gains ?? null, portefeuille: entree.portefeuille ?? null,
        liensDocuments: entree.liensDocuments ?? [], visuel: chemin === undefined ? null : { chemin }, liens: liensSert(enjeux.valeur), creeLe: jour, creePar: auteur,
      }, auteur)
      if (!ecrit.ok) {
        if (chemin !== undefined) await deps.documents?.supprimer(chemin)
        return ecrit
      }
      return ok({ id })
    })
  }

/** Champs de l'idée effectivement reçus (un champ absent reste inchangé). */
const champsRecus = (entree: EntreeModifierIdee): Partial<Pick<Idee, 'titre' | 'corps' | 'gains' | 'portefeuille' | 'liensDocuments'>> =>
  Object.fromEntries(
    (['titre', 'corps', 'gains', 'portefeuille', 'liensDocuments'] as const).filter((k) => entree[k] !== undefined).map((k) => [k, entree[k]]),
  )

/** Modifie une idée : le demandeur, ou l'architecte, tant qu'elle est à l'étude. Seuls les champs reçus changent. */
export const modifierIdee =
  (deps: DepsIdeation) =>
  async (entree: EntreeModifierIdee): Promise<Result<{ id: IdeId }, ErreurCommande>> => {
    const acces = autoriser(deps, 'modifierIdee', entree.id)
    if (!acces.ok) return acces
    await noterPersonne(deps, acces.valeur)
    const u = acces.valeur
    let extension: string | undefined
    if (entree.visuel !== undefined && entree.visuel !== null) {
      const controle = controlerVisuel(entree.visuel)
      if (!controle.ok) return controle
      if (deps.documents === undefined) return err(validation('visuel', 'fonction_inactive'))
      extension = controle.valeur
    }
    return enEcriture(async () => {
      const lue = await charger(deps.depot, entree.id, 'idee')
      if (!lue.ok) return lue
      const idee = lue.valeur
      if (idee.creePar !== u.id && !u.roles.includes('architecte')) return err({ code: 'non_autorise', usecase: 'modifierIdee' })
      if (idee.statut !== 'a_l_etude') return err(horsStatut())
      let liens = idee.liens
      if (entree.enjeux !== undefined) {
        const enjeux = await verifierEnjeux(deps, entree.enjeux)
        if (!enjeux.ok) return enjeux
        liens = liensSert(enjeux.valeur)
      }
      let visuel = idee.visuel
      let nouveau: string | undefined
      if (entree.visuel === null) visuel = null
      else if (entree.visuel !== undefined && extension !== undefined && deps.documents !== undefined) {
        nouveau = await deps.documents.deposer(idee.id, extension, entree.visuel.contenu)
        visuel = { chemin: nouveau }
      }
      const ecrit = await enregistrer(deps, {
        ...idee, liens, visuel,
        ...champsRecus(entree),
      }, u.id)
      if (!ecrit.ok) {
        if (nouveau !== undefined) await deps.documents?.supprimer(nouveau)
        return ecrit
      }
      return ok({ id: idee.id })
    })
  }

/** Joint un document à une idée (mêmes contrôles que les pièces jointes : type, taille, nom). Le demandeur ou l'architecte, tant qu'elle est à l'étude. */
export const joindreDocumentIdee =
  (deps: DepsIdeation) =>
  async (entree: { id: IdeId; nom: string; contenu: Uint8Array }): Promise<Result<PieceJointe, ErreurCommande>> => {
    const acces = autoriser(deps, 'joindreDocumentIdee', entree.id)
    if (!acces.ok) return acces
    // eslint-disable-next-line no-control-regex
    const nom = (entree.nom.split(/[\\/]/).pop() ?? '').replaceAll(/[\u0000-\u001f\u007f]/g, '').trim()
    if (nom === '') return err({ code: 'piece_jointe_refusee', raison: 'nom' })
    const extension = extensionDe(nom)
    const type = TYPES_AUTORISES[extension]
    if (type === undefined) return err({ code: 'piece_jointe_refusee', raison: 'type' })
    if (entree.contenu.byteLength === 0) return err({ code: 'piece_jointe_refusee', raison: 'vide' })
    if (entree.contenu.byteLength > (deps.tailleMaxDocument ?? 20 * 1024 * 1024)) return err({ code: 'piece_jointe_refusee', raison: 'taille' })
    if (deps.documents === undefined) return err(validation('documents', 'fonction_inactive'))
    const stockage = deps.documents
    return enEcriture(async () => {
      const lue = await charger(deps.depot, entree.id, 'idee')
      if (!lue.ok) return lue
      if (lue.valeur.creePar !== acces.valeur.id && !acces.valeur.roles.includes('architecte')) return err({ code: 'non_autorise', usecase: 'joindreDocumentIdee' })
      if (lue.valeur.statut !== 'a_l_etude') return err(horsStatut())
      const chemin = await stockage.deposer(entree.id, extension, entree.contenu)
      const piece: PieceJointe = { nom, chemin, type, ajoutePar: acces.valeur.id, date: deps.horloge.aujourdhui() }
      const ecrit = await enregistrer(deps, { ...lue.valeur, piecesJointes: [...lue.valeur.piecesJointes, piece] }, acces.valeur.id)
      if (!ecrit.ok) {
        await stockage.supprimer(chemin)
        return ecrit
      }
      return ok(piece)
    })
  }

/** Soutien « +1 » : bascule (le retire s'il existe, D5). Écrit dans `reactions.json`, jamais dans la fiche (RG-IDE-41). Seulement à l'étude (RG-IDE-23). */
export const soutenirIdee =
  (deps: DepsIdeation) =>
  async (entree: { id: IdeId }): Promise<Result<{ votes: number; aVote: boolean }, ErreurCommande>> => {
    const acces = autoriser(deps, 'soutenirIdee', entree.id)
    if (!acces.ok) return acces
    const reactions = reactionsOu(deps)
    if (!reactions.ok) return reactions
    return enEcriture(async () => {
      const lue = await charger(deps.depot, entree.id, 'idee')
      if (!lue.ok) return lue
      if (lue.valeur.statut !== 'a_l_etude') return err(horsStatut())
      return reactions.valeur.basculerSoutien(lue.valeur.id, acces.valeur.id)
    })
  }

/** « Pas pour moi » : privé (idees-passees.json), retire la carte de la pile de la personne, ne change aucun compteur. Permis sur toute idée. */
export const passerIdee =
  (deps: DepsIdeation) =>
  async (entree: { id: IdeId; passee: boolean }): Promise<Result<{ passee: boolean }, ErreurCommande>> => {
    const acces = autoriser(deps, 'passerIdee', entree.id)
    if (!acces.ok) return acces
    const reactions = reactionsOu(deps)
    if (!reactions.ok) return reactions
    const lue = await charger(deps.depot, entree.id, 'idee')
    if (!lue.ok) return lue
    // Une idée archivée que la personne ne voit pas (ni architecte ni demandeur) n'existe pas pour elle : pas de sonde par « pas pour moi ».
    if (lue.valeur.statut === 'archivee' && !acces.valeur.roles.includes('architecte') && lue.valeur.creePar !== acces.valeur.id) return err({ code: 'objet_introuvable', id: entree.id })
    const ecrit = await reactions.valeur.definirPassee(acces.valeur.id, lue.valeur.id, entree.passee)
    return ecrit.ok ? ok({ passee: entree.passee }) : ecrit
  }

/** Commente une idée à l'étude (1 à 2 000 caractères, 500 commentaires au plus) ; le badge du rôle est posé d'après les rôles de l'auteur (§ 2.3). */
export const commenterIdee =
  (deps: DepsIdeation) =>
  async (entree: { id: IdeId; texte: string }): Promise<Result<Commentaire, ErreurCommande>> => {
    const acces = autoriser(deps, 'commenterIdee', entree.id)
    if (!acces.ok) return acces
    await noterPersonne(deps, acces.valeur)
    const texte = entree.texte.trim()
    if (texte.length < 1 || texte.length > BORNES_IDEE.commentaireMax) return err(validation('texte', 'longueur_invalide'))
    return enEcriture(async () => {
      const lue = await charger(deps.depot, entree.id, 'idee')
      if (!lue.ok) return lue
      if (lue.valeur.statut !== 'a_l_etude') return err(horsStatut())
      if (lue.valeur.commentaires.length >= BORNES_IDEE.commentaires) return err(validation('texte', 'trop_de_commentaires'))
      const role = roleDeCommentaire(acces.valeur)
      const commentaire: Commentaire = { auteur: acces.valeur.id, date: deps.horloge.aujourdhui(), source: 'manuel', texte, ...(role === undefined ? {} : { role }) }
      const ecrit = await enregistrer(deps, { ...lue.valeur, commentaires: [...lue.valeur.commentaires, commentaire] }, acces.valeur.id)
      return ecrit.ok ? ok(commentaire) : ecrit
    })
  }

export type EntreeIncorporerIdee = { id: IdeId; titre?: string | undefined; portefeuille: string; categorie: Initiative['categorie'] }

const gainsEnCommentaire = (gains: GainsIdee): string | null => {
  const parties = [gains.texte, gains.montantAnnuel === null ? null : `environ ${String(gains.montantAnnuel)} €/an`].filter((p): p is string => p !== null)
  return parties.length === 0 ? null : `Gains estimés par le demandeur : ${parties.join(' · ')}. Indicatifs, non repris dans la valeur de l'initiative.`
}

/** Crée l'initiative d'une idée incorporée : enjeux vivants repris (les abandonnés sont cités à part), commentaires, pièces jointes copiées. */
const creerInitiativeDepuisIdee = async (
  deps: DepsIdeation, idee: Idee, entree: EntreeIncorporerIdee, auteur: string, jour: string,
): Promise<Result<{ initiative: IniId; enjeuxIgnores: EnjId[] }, ErreurCommande>> => {
  const enjeuxIgnores: EnjId[] = []
  const enjeux: EnjId[] = []
  for (const cible of enjeuxDeIdee(idee)) {
    const enjeu = await deps.depot.lire(cible)
    // RG-IEJ-03 : un enjeu déprécié depuis le dépôt (UX-E42) est sauté et cité dans la réponse.
    if (enjeu.ok && enjeu.valeur.type === 'enjeu' && enjeu.valeur.depreciation === null) enjeux.push(enjeu.valeur.id)
    else enjeuxIgnores.push(cible)
  }
  const commentaire = (texte: string): Commentaire => ({ auteur, date: jour, source: 'manuel', texte })
  const gains = idee.gains === null ? null : gainsEnCommentaire(idee.gains)
  const commentaires = [
    ...(gains === null ? [] : [commentaire(gains)]),
    ...idee.liensDocuments.map((d) => commentaire(`Document lié à l'idée ${idee.id} : ${d.libelle} (${d.url})`)),
  ]
  const idIni = SchemaIniId.parse(await prochainId(deps.depot, 'initiative'))
  // Pièces jointes copiées sous l'initiative ; l'idée garde les siennes.
  const pieces: PieceJointe[] = []
  for (const p of idee.piecesJointes) {
    const contenu = await deps.documents?.lire(p.chemin)
    if (contenu === undefined || deps.documents === undefined) continue
    pieces.push({ ...p, chemin: await deps.documents.deposer(idIni, extensionDe(p.chemin), contenu) })
  }
  const creee = await creerAvecId(deps, idIni, {
    id: idIni, type: 'initiative', statut: 'en_qualification', titre: entree.titre ?? idee.titre, categorie: entree.categorie, portefeuille: entree.portefeuille, porteur: null,
    ideeOrigine: idee.id, tags: [], corps: idee.corps, valeur: Valeur.parse({}), qualification: {}, liens: liensSert(enjeux), commentaires, piecesJointes: pieces,
    creeLe: jour, creePar: auteur,
  }, auteur)
  if (!creee.ok) {
    for (const p of pieces) await deps.documents?.supprimer(p.chemin)
    return creee
  }
  return ok({ initiative: idIni, enjeuxIgnores })
}

/**
 * Incorpore une idée (LLD § 4.4), en une fois et sous le verrou d'écriture : l'initiative est créée « En qualification » avec la description, les enjeux visés
 * (liens directs), les gains en commentaire et les documents ; puis l'idée passe `incorporee`. Reprise après panne : une initiative qui porte déjà
 * `ideeOrigine` est réutilisée, jamais doublée. Le porteur n'incorpore que vers un portefeuille de son périmètre (Q3).
 */
export const incorporerIdee =
  (deps: DepsIdeation) =>
  async (entree: EntreeIncorporerIdee): Promise<Result<{ idee: IdeId; initiative: IniId; enjeuxIgnores: readonly EnjId[] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'incorporerIdee', entree.id)
    if (!acces.ok) return acces
    await noterPersonne(deps, acces.valeur)
    const u = acces.valeur
    const perimetre = await portefeuillesDuPerimetre(deps, u)
    const resultat = await enEcriture(async (): Promise<Result<{ idee: Idee; initiative: IniId; enjeuxIgnores: readonly EnjId[] }, ErreurCommande>> => {
      const lue = await charger(deps.depot, entree.id, 'idee')
      if (!lue.ok) return lue
      const idee = lue.valeur
      const droit = gestesDe(u, idee, perimetre).incorporer
      if (droit.raison === 'role' || droit.raison === 'sans_perimetre') return err({ code: 'non_autorise', usecase: 'incorporerIdee' })
      if (droit.raison === 'statut') return err(horsStatut())
      if (!gouvernePartout(u) && !perimetre.includes(entree.portefeuille)) return err(validation('portefeuille', 'portefeuille_hors_perimetre'))
      const jour = deps.horloge.aujourdhui()
      const deja = (await deps.depot.lister('initiative')).find((o): o is Initiative => o.type === 'initiative' && o.ideeOrigine === idee.id)
      const creation = deja === undefined ? await creerInitiativeDepuisIdee(deps, idee, entree, u.id, jour) : ok({ initiative: deja.id, enjeuxIgnores: [] as EnjId[] })
      if (!creation.ok) return creation
      const { initiative, enjeuxIgnores } = creation.valeur
      const ecrit = await enregistrer(deps, { ...idee, statut: 'incorporee', incorporation: { initiative, par: u.id, le: jour } }, u.id)
      return ecrit.ok ? ok({ idee, initiative, enjeuxIgnores }) : ecrit
    })
    if (!resultat.ok) return resultat
    await prevenirDemandeur(deps, resultat.valeur.idee, `[Cadre] Votre idée ${resultat.valeur.idee.id} devient une initiative`, `Votre idée a été incorporée dans les initiatives (${resultat.valeur.initiative}). Merci de l'avoir proposée.`)
    return ok({ idee: resultat.valeur.idee.id, initiative: resultat.valeur.initiative, enjeuxIgnores: resultat.valeur.enjeuxIgnores })
  }

export type EntreeEcarterIdee = { id: IdeId; motif: MotifEcart; explication?: string | null | undefined; rattacheeA?: IniId | IdeId | null | undefined }

/** Écarte une idée à l'étude, avec un motif obligatoire (RG-IDE-33) ; le rattachement, s'il y en a un, existe et n'est pas l'idée elle-même. Le demandeur est prévenu. */
export const ecarterIdee =
  (deps: DepsIdeation) =>
  async (entree: EntreeEcarterIdee): Promise<Result<{ id: IdeId; statut: 'ecartee' }, ErreurCommande>> => {
    const acces = autoriser(deps, 'ecarterIdee', entree.id)
    if (!acces.ok) return acces
    await noterPersonne(deps, acces.valeur)
    const u = acces.valeur
    const perimetre = await portefeuillesDuPerimetre(deps, u)
    const resultat = await enEcriture(async (): Promise<Result<Idee, ErreurCommande>> => {
      const lue = await charger(deps.depot, entree.id, 'idee')
      if (!lue.ok) return lue
      const idee = lue.valeur
      const droit = gestesDe(u, idee, perimetre).ecarter
      if (droit.raison === 'role' || droit.raison === 'sans_perimetre' || droit.raison === 'perimetre') return err({ code: 'non_autorise', usecase: 'ecarterIdee' })
      if (droit.raison === 'statut') return err(horsStatut())
      const cible = entree.rattacheeA ?? null
      if (cible !== null) {
        if (cible === idee.id) return err(validation('rattacheeA', 'rattachement_a_soi_meme'))
        const existe = await deps.depot.lire(cible)
        if (!existe.ok) return err(validation('rattacheeA', 'rattachement_introuvable'))
      }
      const explication = entree.explication?.trim() ?? ''
      const ecrit = await enregistrer(deps, {
        ...idee, statut: 'ecartee',
        ecart: { motif: entree.motif, explication: explication === '' ? null : explication, rattacheeA: cible, par: u.id, le: deps.horloge.aujourdhui() },
      }, u.id)
      return ecrit.ok ? ok(idee) : ecrit
    })
    if (!resultat.ok) return resultat
    await prevenirDemandeur(deps, resultat.valeur, `[Cadre] Réponse à votre idée ${resultat.valeur.id}`, 'Votre idée a été examinée et n\'est pas retenue pour le moment. Le motif et la réponse sont sur sa fiche.')
    return ok({ id: resultat.valeur.id, statut: 'ecartee' })
  }

/** Défait un écart (erreur de manipulation) : `ecartee` → `a_l_etude`, `ecart` vidé (l'historique de la fiche le garde). */
export const remettreALEtude =
  (deps: DepsIdeation) =>
  async (entree: { id: IdeId }): Promise<Result<{ id: IdeId; statut: 'a_l_etude' }, ErreurCommande>> => {
    const acces = autoriser(deps, 'remettreALEtude', entree.id)
    if (!acces.ok) return acces
    await noterPersonne(deps, acces.valeur)
    const perimetre = await portefeuillesDuPerimetre(deps, acces.valeur)
    return enEcriture(async () => {
      const lue = await charger(deps.depot, entree.id, 'idee')
      if (!lue.ok) return lue
      const droit = gestesDe(acces.valeur, lue.valeur, perimetre).remettreALEtude
      if (droit.raison === 'role' || droit.raison === 'sans_perimetre' || droit.raison === 'perimetre') return err({ code: 'non_autorise', usecase: 'remettreALEtude' })
      if (droit.raison === 'statut') return err(horsStatut())
      const ecrit = await ecrireObjet(deps, { ...lue.valeur, statut: 'a_l_etude', ecart: null }, acces.valeur.id)
      return ecrit.ok ? ok({ id: lue.valeur.id, statut: 'a_l_etude' as const }) : ecrit
    })
  }
