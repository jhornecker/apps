import {
  affinite, annulableJusquau, comparerMatchs, comparerPile, contexteAffinite, enjeuxDeIdee, err, expirationAnnoncee, fusionAnnulable, ligneDeCarte, ok, CategorieInitiative, MotifEcart,
  type DateIso, type GainsIdee, type Idee, type IdeId, type IniId, type LienDocumentIdee, type Result, type StatutIdee,
} from '@cadre/domaine'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { gestesDe, gouvernePartout, personnesDe, portefeuillesDuPerimetre, reactionsOu, reglagesIdees, type DepsIdeation, type EnjeuIdee, type GestesIdee } from '../ideation/commun.ts'
import type { PersonneAffichee } from '../ports/noms-personnes.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { TYPES_AUTORISES } from '../documents/pieces-jointes.ts'
import { tous } from './commun.ts'

// Idéation (UX-E17, LLD § 3.4 et § 4.1) : lectures du pot commun. Une route d'idée ne renvoie que des champs d'idée, plus l'ID et le titre des enjeux visés ;
// jamais la liste des votants, jamais un budget. Les droits (`AUTHENTIFIES`) laissent entrer une personne sans rôle : rien d'autre qu'une idée ne lui est lu ici.

const MAX_LIGNES = 500
const MAX_CARTES = 20

export type TriIdees = 'votes' | 'recentes' | 'commentaires'
export type EntreeListerIdees = {
  statut?: StatutIdee | undefined
  tri?: TriIdees | undefined
  enjeu?: string | undefined
  portefeuille?: string | undefined
  demandeur?: string | undefined
  recherche?: string | undefined
}

/** Idée archivée (I5) : quand, par qui, pourquoi et d'où elle vient. */
export type ArchiveIdee = { readonly motif: 'manuel' | 'expiration' | 'fusion'; readonly statutAvant: Exclude<StatutIdee, 'archivee'>; readonly par: string; readonly le: DateIso }

export type EcartIdee = { readonly motif: string; readonly explication: string | null; readonly rattacheeA: string | null; readonly le: DateIso }

export type LigneIdee = {
  readonly id: IdeId
  readonly titre: string
  readonly statut: StatutIdee
  readonly demandeur: string
  readonly enjeux: readonly EnjeuIdee[]
  readonly gains: GainsIdee | null
  readonly votes: number
  readonly aVote: boolean
  readonly commentaires: number
  readonly deposeeLe: DateIso
  readonly portefeuille: string | null
  /** Idée incorporée : l'initiative qu'elle est devenue. */
  readonly initiative: IniId | null
  readonly ecart: EcartIdee | null
  /** « Expire le … » : l'échéance, seulement dans les `rappel_jours` derniers jours d'une idée à l'étude (calculée, jamais stockée). */
  readonly expiration: DateIso | null
  readonly archive: ArchiveIdee | null
}

export type SortieListerIdees = {
  readonly lignes: readonly LigneIdee[]
  /** « À l'étude 9 · Incorporées 4 · Écartées 3 » : toujours tous les statuts, quel que soit le filtre. `archivee` : celles que la personne a le droit de voir. */
  readonly compteurs: { readonly a_l_etude: number; readonly incorporee: number; readonly ecartee: number; readonly archivee: number }
  /** L'onglet « Archivées » existe pour l'architecte et, pour le demandeur, tant qu'il a une idée archivée. */
  readonly ongletArchivees: boolean
  /** Nom et direction des personnes de la liste (demandeurs) ; une personne absente s'affiche par son identifiant. */
  readonly personnes: Readonly<Record<string, PersonneAffichee>>
  /** « Mes matchs » : les idées à l'étude que la personne aime. */
  readonly matchs: number
  readonly tronquee: boolean
  /** La personne peut-elle déposer (limite de dépôts du jour non atteinte) ? */
  readonly peutDeposer: boolean
}

const sansAccent = (t: string): string => t.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase()

/** Enjeux non abandonnés, par ID (titre et niveau) : ce que le dépôt propose, et ce qu'une fiche affiche pour les enjeux visés. */
export const enjeuxParId = async (deps: DepsIdeation): Promise<ReadonlyMap<string, EnjeuIdee & { readonly abandonne: boolean }>> =>
  new Map((await tous(deps.index, 'enjeu')).map((e) => [e.id as string, { id: e.id, titre: e.titre, niveau: e.niveau, abandonne: e.statut === 'abandonne' }]))

export const enjeuxDe = (idee: Idee, parId: ReadonlyMap<string, EnjeuIdee>): readonly EnjeuIdee[] =>
  enjeuxDeIdee(idee).flatMap((id) => { const e = parId.get(id); return e === undefined ? [] : [{ id: e.id, titre: e.titre, niveau: e.niveau }] })

/** Lit les soutiens : total et « vous avez voté » seulement, la liste des votants ne sort pas. */
export const soutiensDe = async (deps: DepsIdeation): Promise<Result<(id: IdeId, personne: string) => { votes: number; aVote: boolean }, ErreurCommande>> => {
  const reactions = reactionsOu(deps)
  if (!reactions.ok) return reactions
  const lu = await reactions.valeur.soutiens()
  if (!lu.ok) return lu
  const parId = lu.valeur
  return ok((id, personne) => {
    const votes = Object.hasOwn(parId, id) ? (parId[id]?.votes ?? []) : []
    return { votes: votes.length, aVote: votes.includes(personne) }
  })
}

const ligneDe = (idee: Idee, soutien: { votes: number; aVote: boolean }, enjeux: readonly EnjeuIdee[], expiration: DateIso | null, commentairesFusionnes: number): LigneIdee => ({
  id: idee.id, titre: idee.titre, statut: idee.statut, demandeur: idee.creePar, enjeux, gains: idee.gains, votes: soutien.votes, aVote: soutien.aVote,
  commentaires: idee.commentaires.length + commentairesFusionnes, deposeeLe: idee.creeLe, portefeuille: idee.portefeuille, initiative: idee.incorporation?.initiative ?? null,
  ecart: idee.ecart === null ? null : { motif: idee.ecart.motif, explication: idee.ecart.explication, rattacheeA: idee.ecart.rattacheeA, le: idee.ecart.le },
  expiration, archive: idee.archive,
})

/** Une idée archivée n'est vue que de l'architecte et du demandeur (LLD § 5 bis.1) ; ailleurs, elle n'existe pas. */
export const voitArchivee = (u: Utilisateur, idee: Pick<Idee, 'creePar'>): boolean => u.roles.includes('architecte') || idee.creePar === u.id
/** Titre d'une idée cible (rattachement d'une idée écartée) : rien si elle est archivée et que la personne ne la voit pas (architecte ou demandeur). */
export const titreIdeeVisible = (u: Utilisateur, cible: { titre: string; statut: string; creePar: string } | undefined): string | null =>
  cible === undefined || (cible.statut === 'archivee' && !voitArchivee(u, cible)) ? null : cible.titre

/** Liste du pot commun (« Toutes les idées », « Incorporées », « Écartées »), triée par votes par défaut. Les archivées n'y sont pas. */
export const listerIdees =
  (deps: DepsIdeation) =>
  async (entree: EntreeListerIdees = {}): Promise<Result<SortieListerIdees, ErreurCommande>> => {
    const acces = autoriser(deps, 'listerIdees')
    if (!acces.ok) return acces
    const personne = acces.valeur.id
    if (entree.recherche !== undefined && entree.recherche.length > 100) return err(validation('recherche', 'trop_long'))
    const soutien = await soutiensDe(deps)
    if (!soutien.ok) return soutien
    const idees = await tous(deps.index, 'idee')
    const parEnjeu = await enjeuxParId(deps)
    const statut = entree.statut ?? 'a_l_etude'
    const compteurs = { a_l_etude: 0, incorporee: 0, ecartee: 0, archivee: 0 }
    let matchs = 0
    for (const i of idees) {
      if (i.statut === 'archivee') {
        if (voitArchivee(acces.valeur, i)) compteurs.archivee += 1
        continue
      }
      compteurs[i.statut] += 1
      if (i.statut === 'a_l_etude' && soutien.valeur(i.id, personne).aVote) matchs += 1
    }
    // Rapprochement (UX-E24) : les commentaires des idées fusionnées dedans comptent pour celle qui reste.
    const commentairesFusionnes = new Map<string, number>()
    for (const i of idees) if (i.fusion !== null) commentairesFusionnes.set(i.fusion.dans, (commentairesFusionnes.get(i.fusion.dans) ?? 0) + i.commentaires.length)
    const recherche = entree.recherche === undefined ? '' : sansAccent(entree.recherche.trim())
    const reglages = await reglagesIdees(deps)
    const aujourdhuiLu = deps.horloge.aujourdhui()
    const lignes = idees
      .filter((i) => i.statut === statut && (statut !== 'archivee' || voitArchivee(acces.valeur, i)))
      .filter((i) => entree.enjeu === undefined || enjeuxDeIdee(i).some((e) => e === entree.enjeu))
      .filter((i) => entree.portefeuille === undefined || i.portefeuille === entree.portefeuille)
      .filter((i) => entree.demandeur === undefined || i.creePar === entree.demandeur)
      .filter((i) => recherche === '' || sansAccent(`${i.id} ${i.titre} ${i.corps}`).includes(recherche))
      .map((i) => ligneDe(i, soutien.valeur(i.id, personne), enjeuxDe(i, parEnjeu), expirationAnnoncee(i, reglages, aujourdhuiLu), commentairesFusionnes.get(i.id) ?? 0))
    const tri = entree.tri ?? 'votes'
    lignes.sort((a, b) => (tri === 'recentes' ? b.deposeeLe.localeCompare(a.deposeeLe) : tri === 'commentaires' ? b.commentaires - a.commentaires : b.votes - a.votes) || b.deposeeLe.localeCompare(a.deposeeLe) || a.id.localeCompare(b.id))
    const aujourdhui = deps.horloge.aujourdhui()
    const deposees = idees.filter((i) => i.creePar === personne && i.creeLe === aujourdhui).length
    const visibles = lignes.slice(0, MAX_LIGNES)
    return ok({
      lignes: visibles, compteurs, ongletArchivees: acces.valeur.roles.includes('architecte') || compteurs.archivee > 0, matchs, tronquee: lignes.length > MAX_LIGNES, peutDeposer: deposees < 10,
      personnes: await personnesDe(deps, visibles.map((l) => l.demandeur)),
    })
  }

/** Enjeux proposés au dépôt : ceux qui ne sont pas abandonnés, avec leur ID, titre et niveau seulement (jamais de résultat clé ni d'initiative liée). */
export const enjeuxPourIdees =
  (deps: DepsIdeation) =>
  async (): Promise<Result<readonly EnjeuIdee[], ErreurCommande>> => {
    const acces = autoriser(deps, 'enjeuxPourIdees')
    if (!acces.ok) return acces
    const parId = await enjeuxParId(deps)
    return ok([...parId.values()].filter((e) => !e.abandonne).map((e) => ({ id: e.id, titre: e.titre, niveau: e.niveau })).sort((a, b) => a.id.localeCompare(b.id)))
  }

/** `origine` : l'idée fusionnée dans celle-ci d'où vient le commentaire ou le document ; nul pour les siens (UX-E24). */
export type CommentaireIdee = { readonly auteur: string; readonly date: DateIso; readonly texte: string; readonly role: 'architecte' | 'gouvernance' | null; readonly origine: IdeId | null }
export type DocumentIdee = { readonly nom: string; readonly chemin: string; readonly type: string; readonly origine: IdeId | null }
/** Renvoi d'une idée absorbée (UX-E24) : où elle est passée, quand, et jusqu'à quand la fusion s'annule. */
export type FusionIdeeVue = { readonly dans: IdeId; readonly titre: string | null; readonly le: DateIso; readonly par: string; readonly annulableJusquau: DateIso; readonly annulable: boolean }

export type FicheIdee = {
  readonly id: IdeId
  readonly titre: string
  readonly statut: StatutIdee
  readonly corps: string
  readonly gains: GainsIdee | null
  readonly portefeuille: string | null
  /** Libellé du portefeuille (le code ne se montre pas : une session sans rôle n'a pas la liste des portefeuilles). */
  readonly portefeuilleLibelle: string | null
  readonly liensDocuments: readonly LienDocumentIdee[]
  readonly documents: readonly DocumentIdee[]
  /** Chemin du visuel (`GET /idees/:id/documents?chemin=`), ou nul : le front dessine alors la tuile aux initiales. */
  readonly visuel: string | null
  readonly enjeux: readonly EnjeuIdee[]
  readonly demandeur: string
  readonly deposeeLe: DateIso
  readonly derniereActivite: DateIso
  readonly votes: number
  readonly aVote: boolean
  readonly commentaires: readonly CommentaireIdee[]
  /** Idée incorporée : l'initiative (son titre n'est donné qu'à une session qui peut lire les initiatives). */
  readonly incorporation: { readonly initiative: IniId; readonly titre: string | null; readonly par: string; readonly le: DateIso; readonly ouvrable: boolean } | null
  readonly ecart: (EcartIdee & { readonly par: string; readonly rattacheeTitre: string | null }) | null
  /** « Expire le … » (voir `LigneIdee`). */
  readonly expiration: DateIso | null
  readonly archive: ArchiveIdee | null
  /** Idées fusionnées dans celle-ci : leurs commentaires et documents sont montrés avec leur `origine`. */
  readonly fusionnees: readonly { readonly id: IdeId; readonly titre: string }[]
  /** Idée absorbée : le renvoi vers celle qui reste ; nul sinon. */
  readonly fusion: FusionIdeeVue | null
}

export type CibleRattachement = { readonly id: string; readonly titre: string }
export type SortieLireIdee = {
  readonly idee: FicheIdee
  readonly gestes: GestesIdee
  /** Portefeuilles proposés à l'incorporation : tous pour l'architecte et la gouvernance, ceux de son périmètre pour un porteur. Vide si le geste est refusé. */
  readonly portefeuillesProposes: readonly { readonly code: string; readonly libelle: string }[]
  readonly categories: readonly string[]
  readonly motifsEcart: readonly string[]
  /** Initiatives et autres idées auxquelles rattacher un écart ; vide si le geste est refusé. */
  readonly rattachables: readonly CibleRattachement[]
  /** Nom et direction du demandeur, des commentateurs et de la personne qui a incorporé, écarté ou archivé ; une personne absente s'affiche par son identifiant. */
  readonly personnes: Readonly<Record<string, PersonneAffichee>>
}

/** Peut-elle lire les initiatives ? (titre d'une initiative et lien « Ouvrir l'initiative » : seulement pour un rôle reconnu, § 3.4) */
const lisInitiatives = (u: Utilisateur): boolean => u.roles.length > 0

const titreSiPermis = async (deps: DepsIdeation, u: Utilisateur, id: string | null): Promise<string | null> => {
  if (id === null || !lisInitiatives(u)) return null
  const o = await deps.index.lire(id as never)
  return o?.titre ?? null
}

export const lireIdee =
  (deps: DepsIdeation) =>
  async (entree: { id: IdeId }): Promise<Result<SortieLireIdee, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireIdee', entree.id)
    if (!acces.ok) return acces
    const u = acces.valeur
    const brut = await deps.index.lire(entree.id)
    if (brut === undefined || brut.type !== 'idee' || (brut.statut === 'archivee' && !voitArchivee(u, brut))) return err({ code: 'objet_introuvable', id: entree.id })
    const idee = brut
    const reglages = await reglagesIdees(deps)
    const soutien = await soutiensDe(deps)
    if (!soutien.ok) return soutien
    const perimetre = await portefeuillesDuPerimetre(deps, u)
    const toutes = await tous(deps.index, 'idee')
    const fusionnees = toutes.filter((i) => i.fusion?.dans === idee.id).toSorted((x, y) => x.id.localeCompare(y.id))
    const gardee = idee.fusion === null ? undefined : toutes.find((i) => i.id === idee.fusion?.dans)
    const aujourdhui = deps.horloge.aujourdhui()
    const gestes = gestesDe(u, idee, perimetre, { gardee, aujourdhui })
    const lue = soutien.valeur(idee.id, u.id)
    const portefeuilles = (await deps.portefeuilles?.lire())?.parametrage.portefeuilles ?? []
    const proposes = gestes.incorporer.permis ? portefeuilles.filter((p) => gouvernePartout(u) || perimetre.includes(p.code)).map((p) => ({ code: p.code, libelle: p.libelle })) : []
    const rattachables: CibleRattachement[] = gestes.ecarter.permis
      ? [...(await tous(deps.index, 'initiative')), ...(await tous(deps.index, 'idee'))].filter((o) => o.id !== idee.id && o.statut !== 'archivee').map((o) => ({ id: o.id, titre: o.titre })).sort((a, b) => a.id.localeCompare(b.id))
      : []
    const parEnjeu = await enjeuxParId(deps)
    const incorporation = idee.incorporation === null ? null : {
      initiative: idee.incorporation.initiative, titre: await titreSiPermis(deps, u, idee.incorporation.initiative), par: idee.incorporation.par, le: idee.incorporation.le, ouvrable: lisInitiatives(u),
    }
    const ecart = idee.ecart === null ? null : {
      motif: idee.ecart.motif, explication: idee.ecart.explication, rattacheeA: idee.ecart.rattacheeA, le: idee.ecart.le, par: idee.ecart.par,
      rattacheeTitre: idee.ecart.rattacheeA?.startsWith('IDE-') === true ? titreIdeeVisible(u, await deps.index.lire(idee.ecart.rattacheeA)) : await titreSiPermis(deps, u, idee.ecart.rattacheeA),
    }
    return ok({
      idee: {
        id: idee.id, titre: idee.titre, statut: idee.statut, corps: idee.corps, gains: idee.gains, portefeuille: idee.portefeuille, portefeuilleLibelle: portefeuilles.find((p) => p.code === idee.portefeuille)?.libelle ?? null, liensDocuments: idee.liensDocuments,
        documents: [idee, ...fusionnees].flatMap((source) => source.piecesJointes.map((p) => ({
          nom: p.nom, chemin: p.chemin, type: p.type ?? TYPES_AUTORISES[`.${p.chemin.split('.').pop() ?? ''}`] ?? 'application/octet-stream', origine: source.id === idee.id ? null : source.id,
        }))),
        visuel: idee.visuel?.chemin ?? null, enjeux: enjeuxDe(idee, parEnjeu), demandeur: idee.creePar, deposeeLe: idee.creeLe, derniereActivite: idee.modifieLe,
        votes: lue.votes, aVote: lue.aVote,
        commentaires: [idee, ...fusionnees].flatMap((source) => source.commentaires.map((c) => ({ auteur: c.auteur, date: c.date, texte: c.texte, role: c.role ?? null, origine: source.id === idee.id ? null : source.id })))
          .toSorted((x, y) => x.date.localeCompare(y.date)),
        incorporation, ecart, expiration: expirationAnnoncee(idee, reglages, deps.horloge.aujourdhui()), archive: idee.archive,
        fusionnees: fusionnees.map((i) => ({ id: i.id, titre: i.titre })),
        fusion: idee.fusion === null ? null : {
          dans: idee.fusion.dans, titre: titreIdeeVisible(u, gardee), le: idee.fusion.le, par: idee.fusion.par,
          annulableJusquau: annulableJusquau(idee.fusion.le), annulable: fusionAnnulable(idee.fusion.le, aujourdhui) && gardee?.statut === 'a_l_etude',
        },
      },
      gestes, portefeuillesProposes: proposes, categories: CategorieInitiative.options, motifsEcart: MotifEcart.options, rattachables,
      personnes: await personnesDe(deps, [idee.creePar, ...fusionnees.flatMap((i) => [...i.commentaires.map((c) => c.auteur)]), ...(idee.fusion === null ? [] : [idee.fusion.par]), ...idee.commentaires.map((c) => c.auteur), ...(idee.incorporation === null ? [] : [idee.incorporation.par]), ...(idee.ecart === null ? [] : [idee.ecart.par]), ...(idee.archive === null ? [] : [idee.archive.par])]),
    })
  }

/** Document ou visuel d'une idée : le chemin demandé doit être celui du visuel ou d'une de ses pièces jointes (aucun chemin libre n'atteint le disque). */
export const lireDocumentIdee =
  (deps: DepsIdeation) =>
  async (entree: { id: IdeId; chemin: string }): Promise<Result<{ nom: string; type: string; contenu: Uint8Array }, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireDocumentIdee', entree.id)
    if (!acces.ok) return acces
    const idee = await deps.index.lire(entree.id)
    if (idee === undefined || idee.type !== 'idee' || (idee.statut === 'archivee' && !voitArchivee(acces.valeur, idee))) return err({ code: 'objet_introuvable', id: entree.id })
    // Les documents des idées fusionnées dedans se lisent par la fiche de celle qui reste (UX-E24).
    const fusionnees = (await tous(deps.index, 'idee')).filter((i) => i.fusion?.dans === idee.id)
    const piece = [idee, ...fusionnees].flatMap((i) => i.piecesJointes).find((p) => p.chemin === entree.chemin)
    const estVisuel = idee.visuel?.chemin === entree.chemin
    if (piece === undefined && !estVisuel) return err({ code: 'objet_introuvable', id: entree.id })
    const contenu = await deps.documents?.lire(entree.chemin)
    if (contenu === undefined) return err({ code: 'objet_introuvable', id: entree.id })
    const extension = `.${entree.chemin.split('.').pop() ?? ''}`.toLowerCase()
    const type = extension === '.webp' ? 'image/webp' : (TYPES_AUTORISES[extension] ?? 'application/octet-stream')
    return ok({ nom: piece?.nom ?? entree.chemin.split('/').pop() ?? 'visuel', type, contenu })
  }

export type CarteMatcher = {
  readonly id: IdeId
  readonly titre: string
  /** Première phrase de la description (140 caractères au plus). */
  readonly ligne: string
  readonly visuel: string | null
  /** Le geste « Incorporer » est-il permis à cette personne sur cette idée ? (vue gouvernance, PNG 09b) */
  readonly incorporer: boolean
  /** « Expire le … » dans les derniers jours de la durée de vie (voir `LigneIdee`). */
  readonly expiration: DateIso | null
}
export type SortiePiocherIdees = { readonly cartes: readonly CarteMatcher[]; readonly restantes: number }

/**
 * Prochaines cartes du matcher : idées à l'étude que la personne n'a ni déposées, ni soutenues, ni passées, les plus soutenues d'abord puis les plus
 * récentes. Rien n'est calculé sur son profil. « Pas pour moi » n'est lu que pour la session appelante (RG-IDE-42).
 */
export const piocherIdees =
  (deps: DepsIdeation) =>
  async (entree: { nombre?: number | undefined } = {}): Promise<Result<SortiePiocherIdees, ErreurCommande>> => {
    const acces = autoriser(deps, 'piocherIdees')
    if (!acces.ok) return acces
    const nombre = entree.nombre ?? 5
    if (!Number.isInteger(nombre) || nombre < 1 || nombre > MAX_CARTES) return err(validation('nombre', 'hors_bornes'))
    const u = acces.valeur
    const soutien = await soutiensDe(deps)
    if (!soutien.ok) return soutien
    const reactions = reactionsOu(deps)
    if (!reactions.ok) return reactions
    const passees = await reactions.valeur.passees(u.id)
    if (!passees.ok) return passees
    const ecartees = new Set<string>(passees.valeur)
    const perimetre = await portefeuillesDuPerimetre(deps, u)
    const reglages = await reglagesIdees(deps)
    const pile = (await tous(deps.index, 'idee'))
      .filter((i) => i.statut === 'a_l_etude' && i.creePar !== u.id && !ecartees.has(i.id) && !soutien.valeur(i.id, u.id).aVote)
      .map((i) => ({ idee: i, votes: soutien.valeur(i.id, u.id).votes }))
      .sort((a, b) => comparerPile({ id: a.idee.id, votes: a.votes, deposeeLe: a.idee.creeLe }, { id: b.idee.id, votes: b.votes, deposeeLe: b.idee.creeLe }))
    return ok({
      cartes: pile.slice(0, nombre).map(({ idee }) => ({
        id: idee.id, titre: idee.titre, ligne: ligneDeCarte(idee.corps), visuel: idee.visuel?.chemin ?? null, incorporer: gestesDe(u, idee, perimetre).incorporer.permis,
        expiration: expirationAnnoncee(idee, reglages, deps.horloge.aujourdhui()),
      })),
      restantes: pile.length,
    })
  }

export type MatchIdee = { readonly id: IdeId; readonly titre: string; readonly ligne: string; readonly visuel: string | null; readonly affinite: number | null; readonly votes: number; readonly enjeux: readonly EnjeuIdee[]; readonly portefeuille: string | null }
export type SortieMesMatchs = { readonly matchs: readonly MatchIdee[] }

/** « Mes matchs » : les idées à l'étude que la personne aime, avec leur affinité (§ 5.2), triées par affinité puis votes. Rien n'est stocké. */
export const mesMatchs =
  (deps: DepsIdeation) =>
  async (): Promise<Result<SortieMesMatchs, ErreurCommande>> => {
    const acces = autoriser(deps, 'mesMatchs')
    if (!acces.ok) return acces
    const u = acces.valeur
    const soutien = await soutiensDe(deps)
    if (!soutien.ok) return soutien
    const idees = (await tous(deps.index, 'idee')).filter((i) => i.statut === 'a_l_etude')
    const aimees = idees.filter((i) => soutien.valeur(i.id, u.id).aVote)
    // « À vous » (§ 5.2) : les enjeux de vos propres idées et des **autres** idées que vous aimez (une idée ne s'apparente pas à elle-même), les portefeuilles de votre périmètre.
    const perimetre = await portefeuillesDuPerimetre(deps, u)
    const siennes = idees.filter((i) => i.creePar === u.id)
    const parEnjeu = await enjeuxParId(deps)
    const matchs = aimees.map((i) => ({
      id: i.id, titre: i.titre, ligne: ligneDeCarte(i.corps), visuel: i.visuel?.chemin ?? null,
      affinite: affinite(i, contexteAffinite([...siennes, ...aimees].filter((x) => x.id !== i.id), perimetre)), votes: soutien.valeur(i.id, u.id).votes,
      enjeux: enjeuxDe(i, parEnjeu), portefeuille: i.portefeuille,
    }))
    return ok({ matchs: matchs.sort(comparerMatchs) })
  }
