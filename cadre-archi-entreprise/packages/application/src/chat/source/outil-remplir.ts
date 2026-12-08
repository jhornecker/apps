import {
  LectureSource, type AppuiSaisie, type BlocChat, type Conversation, type Initiative, type LigneSaisie, type SignalSaisie, type SourceSaisie, type ValeurAffichee,
} from '@cadre/domaine'
import { autoriser } from '../../securite/autoriser.ts'
import { LIMITES_CHAT } from '../limites.ts'
import { visibiliteModele } from '../modele/decrire-modele.ts'
import { AMBIGUITES, libelleChamp } from '../modele/libelles-modele.ts'
import { avecProposition, composerProposition, construireModification, erreur, type APreciser, type Construite } from '../modification/construire.ts'
import type { OutilChat, SortieOutilChat } from '../outils-chat.ts'
import { chargerCible } from '../outils-modification.ts'
import { analyserSource, usageDe } from './analyser.ts'
import { champsCibles } from './champs-cibles.ts'
import { lireSource, type SourceLue } from './lire-source.ts'
import { EntreeRemplirDepuisSource, type DesignationSource } from './schemas.ts'
import { champsNonTrouves, type LectureVerifiee } from './verifier.ts'

/**
 * Outil `remplir_depuis_source` (UX-E13-L3, F06, F07 ; jamais MCP) : le modèle de conversation **désigne** la source (le message de l'utilisateur, un
 * document déposé, les réponses de la Qualification) ; le code la lit, choisit les champs que l'utilisateur peut modifier, appelle le modèle d'analyse,
 * **retrouve littéralement** chaque extrait cité, traduit les valeurs (même chemin que `proposer_modification`, en mode tolérant), vérifie les droits
 * et range une carte « avant → après » avec ses extraits. N'écrit RIEN : la confirmation est un geste de l'utilisateur (`confirmerModification`).
 */

type Lecture = LectureSource
type Retenue = Lecture['retenues'][number]

const QUESTION_MAX = 1000
const CHOIX_MAX = 8

/** `SRC-n`, à la suite du plus grand de la conversation. */
const numeroSuivant = (conversation: Conversation): number => conversation.lectures.reduce((m, l) => Math.max(m, Number(/(\d+)$/.exec(l.id)?.[1] ?? 0)), 0) + 1

/**
 * Une lecture déjà faite de la **même** source pour le même objet est réutilisée sans nouvel appel au modèle : même objet, même usage, même genre,
 * même fichier ou message, même empreinte du texte (une Qualification modifiée n'est pas réutilisée), et tous les champs cibles déjà cherchés.
 */
export const lectureReutilisable = (conversation: Conversation, objet: string, source: SourceLue, champs: readonly string[]): Lecture | undefined =>
  conversation.lectures.toReversed().find((l) =>
    l.objet === objet && l.usage === usageDe(source.genre) && l.genre === source.genre && l.fichier === source.fichier && l.message === source.message
    && l.empreinte === source.empreinte && champs.every((c) => l.champs.includes(c)))

/** Ce que la lecture rangée apporte pour les champs cibles de cet appel (un appel plus étroit réutilise une lecture plus large). */
const restreindre = (l: Lecture, noms: readonly string[], demandes: readonly string[]): Pick<LectureVerifiee, 'retenues' | 'ecartees' | 'contradictions'> => ({
  retenues: l.retenues.filter((r) => noms.includes(r.champ)),
  ecartees: [
    ...l.ecartees.filter((e) => noms.includes(e.champ) || e.raison === 'champ_hors_cible'),
    ...demandes.filter((d) => !noms.includes(d) && !l.ecartees.some((e) => e.champ === d)).map((champ) => ({ champ, raison: 'champ_hors_cible' as const })),
  ],
  contradictions: l.contradictions.filter((c) => noms.includes(c.champ)),
})

/** La question d'un champ à préciser, écrite par le code d'après `decrireModele` : le champ et l'ambiguïté, avec ses choix. */
const questionPrecision = (a: APreciser): BlocChat => ({
  type: 'question',
  question: `${libelleChamp(a.champ)} : ${AMBIGUITES[a.ambiguite].question}`.slice(0, QUESTION_MAX),
  choix: a.choix.map((c) => c.libelle.slice(0, 200)).slice(0, CHOIX_MAX),
})

/** Les textes d'une valeur (texte, texte long, liste) viennent de la source : le modèle de conversation n'en reçoit que le genre. */
const sansTexte = (v: ValeurAffichee): ValeurAffichee | { readonly genre: ValeurAffichee['genre'] } => (v.genre === 'texte' || v.genre === 'texte_long' || v.genre === 'liste' ? { genre: v.genre } : v)

const PRECISE: SignalSaisie = { code: 'precise_par_vous', parametres: {} }

const avecLecture = (c: Conversation, l: Lecture | undefined): Conversation => (l === undefined ? c : { ...c, lectures: [...c.lectures, l].slice(-LIMITES_CHAT.lecturesConversation) })

/** Ajoute au résultat de la question de correspondance ce qu'il faut pour rappeler l'outil sur **la même source** (le message de la source recule d'un rang). */
const avecRappel = (s: SortieOutilChat, rappel: unknown, lecture: Lecture | undefined): SortieOutilChat => {
  let contenu = s.contenu
  try {
    const j = JSON.parse(s.contenu) as { donnee?: Record<string, unknown> }
    if (j.donnee !== undefined) contenu = JSON.stringify({ ...j, donnee: { ...j.donnee, rappel } })
  } catch {
    // Un résultat illisible reste tel quel : le rappel est un confort.
  }
  const transformer = s.transformer
  return { ...s, contenu, transformer: (c) => (transformer === undefined ? avecLecture(c, lecture) : transformer(avecLecture(c, lecture))) }
}

const diagnostiquer = (ctx: Parameters<OutilChat['executer']>[0], d: Record<string, string | number | boolean>): void => {
  try {
    ctx.deps.diagnostic?.({ evenement: 'chat_source', ...d })
  } catch {
    // Le diagnostic ne coupe jamais un tour : des nombres et des codes, jamais un extrait, un nom de fichier ni un texte.
  }
}

export const remplirDepuisSource: OutilChat = {
  nom: 'remplir_depuis_source',
  description:
    "Remplit la fiche d'un objet depuis une SOURCE : un texte collé dans un message de l'utilisateur, un document déposé (F1, F2, F3) ou les réponses de la Qualification d'une initiative. N'écrit RIEN : l'utilisateur voit une carte « avant → après » avec, pour chaque valeur, l'extrait de la source qui la fonde, et confirme lui-même. Désigne la source, ne la recopie JAMAIS : source = { genre: \"texte_colle\", message: 0 } (0 : le message en cours, 1 : le précédent), { genre: \"document\", fichier: \"F1\" } ou { genre: \"qualification\" }. objet : identifiant. champs : seulement si l'utilisateur a nommé des champs. precisions : la réponse de l'utilisateur à une question posée par le système sur un champ à préciser (rappelle l'outil avec la même source). Le système lit la source, ne retient que ce qu'elle affirme avec un extrait retrouvé, écarte le reste et le dit. Statut, priorité et statut budget ne se remplissent jamais depuis une source : pour ceux-là, utilise proposer_modification. Une source qui parle de plusieurs objets : un seul objet par appel. Ne rappelle pas l'outil après la carte : attends la confirmation.",
  entree: EntreeRemplirDepuisSource,
  action: 'remplirDepuisSource',
  async executer(ctx, brut) {
    const entree = brut as EntreeRemplirDepuisSource
    const { deps, utilisateur, conversation } = ctx
    if (deps.aleatoire === undefined) return erreur({ code: 'non_configure' })
    if (conversation.propositions.length >= 100) return erreur({ code: 'trop_de_propositions' })
    // Le droit de remplir depuis une source, puis (par champ, avant tout appel au modèle) les droits de chaque commande.
    if (!autoriser(deps, 'remplirDepuisSource', entree.objet).ok) return erreur({ code: 'non_autorise' })
    const visibilite = visibiliteModele(deps, utilisateur)
    const chargee = await chargerCible(deps, entree.objet)
    if (chargee === 'objet_introuvable') return erreur({ code: 'objet_introuvable' })
    if (chargee === 'type_hors_saisie' || !visibilite.typeVisible(chargee.cible.type)) return erreur({ code: 'type_hors_saisie' })
    const { cible } = chargee
    const genre = entree.source.genre
    if (genre === 'qualification' && cible.type !== 'initiative') return erreur({ code: 'source_incompatible' })
    const demandes = [...new Set(entree.champs ?? [])]
    const cibles = await champsCibles(deps, utilisateur, cible, genre, demandes)
    if (!cibles.ok) return erreur({ code: cibles.erreur.code })
    const noms = cibles.valeur.map((c) => c.champ)
    const initiative: Initiative | null = cible.objet.type === 'initiative' ? cible.objet : null
    const lue = lireSource(conversation, initiative, entree.source)
    if (!lue.ok) return erreur({ code: lue.erreur.code })
    const source = lue.valeur

    // Lecture : reprise si la même source a déjà été lue pour cet objet ; sinon un appel au modèle d'analyse, vérifié par le code.
    const reprise = lectureReutilisable(conversation, entree.objet, source, noms)
    let lecture: Lecture | undefined
    let lu: Pick<LectureVerifiee, 'retenues' | 'ecartees' | 'contradictions'>
    if (reprise !== undefined) {
      lu = restreindre(reprise, noms, demandes)
    } else {
      if (conversation.lectures.length >= LIMITES_CHAT.lecturesConversation) return erreur({ code: 'trop_de_lectures' })
      const analyse = await analyserSource(deps, utilisateur, { objet: entree.objet, cible, champs: cibles.valeur, demandes, source })
      if (!analyse.ok) return erreur({ code: analyse.erreur.code })
      const valide = LectureSource.safeParse({
        id: `SRC-${String(numeroSuivant(conversation))}`, usage: usageDe(genre), objet: entree.objet, type: cible.type, genre, fichier: source.fichier, message: source.message,
        nom: source.nom, empreinte: source.empreinte, champs: noms, demandes, retenues: analyse.valeur.retenues, ecartees: analyse.valeur.ecartees,
        contradictions: analyse.valeur.contradictions, modele: analyse.valeur.modele, versionPrompt: analyse.valeur.versionPrompt, creeLe: deps.horloge.maintenant(),
      })
      if (!valide.success) return erreur({ code: 'lecture_invalide' })
      lecture = valide.data
      lu = analyse.valeur
    }
    const id = (reprise ?? lecture)?.id ?? ''
    const ranger = (s: SortieOutilChat): SortieOutilChat => ({ ...s, transformer: (c) => (s.transformer === undefined ? avecLecture(c, lecture) : s.transformer(avecLecture(c, lecture))) })
    // Le rappel désigne la même source : le message de l'utilisateur recule d'un rang quand sa réponse arrive.
    const designation: DesignationSource = entree.source.genre === 'texte_colle' ? { genre: 'texte_colle', message: entree.source.message + 1 } : entree.source
    const rappel = { objet: entree.objet, source: designation, ...(entree.champs === undefined ? {} : { champs: entree.champs }) }

    // Précisions de l'utilisateur : elles remplacent la valeur lue **du champ que la source a fondé** ; un champ que la source n'appuie pas est laissé.
    const precisions = new Map((entree.precisions ?? []).map((p) => [p.champ, p.valeur] as const))
    const retenues: readonly Retenue[] = lu.retenues
    const ignorees = [...precisions.keys()].filter((c) => !retenues.some((r) => r.champ === c))
    const construction = await construireModification({
      ctx, chargee, id: entree.objet, tolerant: true,
      changements: retenues.map((r) => ({ champ: r.champ, valeur: precisions.has(r.champ) ? (precisions.get(r.champ) ?? null) : r.valeur })),
      notesImposees: new Map(retenues.filter((r) => precisions.has(r.champ)).map((r) => [r.champ, PRECISE] as const)),
    })
    if ('sortie' in construction) return avecRappel(construction.sortie, rappel, lecture)
    const c: Construite = construction.construite

    // Ce qui n'est pas retenu, avec sa raison ; ce qui n'est pas trouvé (ni retenu, ni écarté, ni contredit).
    const ecartees = [...lu.ecartees, ...c.ecartees.filter((e) => !lu.ecartees.some((x) => x.champ === e.champ))]
    const dits = new Set([...retenues.map((r) => r.champ), ...ecartees.map((e) => e.champ), ...lu.contradictions.map((x) => x.champ)])
    const nonTrouves = champsNonTrouves(noms, demandes, cible, dits)
    diagnostiquer(ctx, { usage: usageDe(genre), genre, champs: noms.length, retenues: c.utiles.length, ecartees: ecartees.length, contradictions: lu.contradictions.length, reutilisee: reprise !== undefined })
    const aPreciser = c.aPreciser.slice(0, 1)
    const titre = cible.lot?.titre ?? cible.objet.titre

    if (c.utiles.length === 0) {
      if (aPreciser[0] === undefined) {
        return ranger({ ...erreur({ code: 'rien_trouve', non_trouves: nonTrouves, ecartees, contradictions: lu.contradictions.map((x) => x.champ) }) })
      }
      // Rien à proposer que des champs à préciser : le code pose la question, la lecture est rangée pour la réponse.
      return ranger({
        contenu: JSON.stringify({ ok: true, donnee: { lecture: id, objet: { id: entree.objet, titre }, a_preciser: c.aPreciser.map((a) => a.champ), non_trouves: nonTrouves, ecartees, rappel,
          consigne: "Rien n'est encore proposé : le système a posé une question à l'utilisateur sur un champ à préciser. N'en pose pas d'autre et attends sa réponse ; rappelle alors remplir_depuis_source avec la même source (rappel) et precisions." } }),
        erreur: false, blocs: [questionPrecision(aPreciser[0])], arreter: true,
      })
    }

    // Appui de chaque ligne : les extraits retrouvés par le code ; le motif (F07) vient du modèle ; `remplace` : la valeur « avant » n'est pas vide.
    const lignes: LigneSaisie[] = c.lignes.map((l) => {
      const r = retenues.find((x) => x.champ === l.champ)
      if (l.derive || r === undefined) return l
      const appui: AppuiSaisie = { extraits: r.extraits, motif: genre === 'qualification' ? r.motif : null, remplace: l.avant.genre !== 'vide' }
      return { ...l, appui }
    })
    const sourceSaisie: SourceSaisie = {
      lecture: id, genre, fichier: source.fichier, nom: source.nom, nonTrouves, ecartees: ecartees.slice(0, 24), contradictions: lu.contradictions.slice(0, 6),
    }
    const composee = composerProposition(ctx, chargee, entree.objet, { ...c, lignes }, sourceSaisie)
    if ('sortie' in composee) return ranger(composee.sortie)
    const p = composee.proposition
    return ranger({
      contenu: JSON.stringify({
        ok: true,
        donnee: {
          proposition: p.id, lecture: id, objet: { id: entree.objet, titre },
          lignes: lignes.filter((l) => !l.derive).map((l) => ({ champ: l.champ, avant: sansTexte(l.avant), apres: sansTexte(l.apres) })),
          non_trouves: nonTrouves, ecartees, a_preciser: c.aPreciser.map((a) => a.champ), contradictions: lu.contradictions.map((x) => x.champ),
          ...(ignorees.length === 0 ? {} : { precisions_ignorees: ignorees }),
          ...(c.aPreciser.length === 0 && lu.contradictions.length === 0 ? {} : { rappel }),
          consigne: "La carte est affichée avec, pour chaque valeur, l'extrait de la source qui la fonde ; rien n'est modifié sans confirmation. Dis en une phrase ce que tu as trouvé et ce que tu n'as pas trouvé (non_trouves), puis ce que le système a écarté (ecartees : statut, priorité et statut budget ne se remplissent pas depuis une source), reformule en une phrase en nommant l'objet par son identifiant et son titre, et termine par « Je confirme ? ». Une contradiction : demande laquelle retenir, sans choisir. Un champ à préciser : la question est déjà posée à l'utilisateur ; à sa réponse, rappelle remplir_depuis_source avec la même source (rappel) et precisions.",
        },
      }),
      erreur: false,
      blocs: [{ type: 'proposition', proposition: p.id }, ...(aPreciser[0] === undefined ? [] : [questionPrecision(aPreciser[0])])],
      arreter: true,
      transformer: (conv) => avecProposition(conv, p),
    })
  },
}

export const OUTILS_SOURCE: readonly OutilChat[] = [remplirDepuisSource]
