import {
  LectureSource, normaliserExtrait, type AppuiSaisie, type BlocChat, type Conversation, type ExtraitAppui, type Initiative, type LigneSaisie, type SignalSaisie, type SourceSaisie,
  type ValeurAffichee, type ValeurSaisie,
} from '@cadre/domaine'
import { autoriser } from '../../securite/autoriser.ts'
import { LIMITES_CHAT } from '../limites.ts'
import { visibiliteModele } from '../modele/decrire-modele.ts'
import { AMBIGUITES, libelleChamp } from '../modele/libelles-modele.ts'
import { avecProposition, composerProposition, construireModification, erreur, type APreciser, type Construite, type Ecart } from '../modification/construire.ts'
import type { ContexteOutilChat, OutilChat, SortieOutilChat } from '../outils-chat.ts'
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

const majuscule = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1)

/**
 * La question d'un champ à préciser, écrite par le code d'après `decrireModele` : le champ et l'ambiguïté, avec ses choix, et l'extrait de la source qui
 * la motive. Un montant dont on ignore à la fois la nature et la source ne pose **qu'une** question : quatre choix regroupés par nature (`groupes`).
 */
const questionPrecision = (a: APreciser, extrait: ExtraitAppui | null): BlocChat => {
  if (a.ambiguite === 'nature_sous_enveloppe') {
    const { nature_sous_enveloppe: nature, source_sous_enveloppe: origine } = AMBIGUITES
    const groupes = nature.choix.map((n) => ({ libelle: n.libelle, choix: origine.choix.map((o) => `${majuscule(n.code)} · ${o.code}`) }))
    return {
      type: 'question', extrait, groupes,
      question: `${libelleChamp(a.champ)} : de quelle sorte est ce montant ? Interne : réalisé par vos équipes ; externe : par un prestataire.`.slice(0, QUESTION_MAX),
      choix: groupes.flatMap((g) => g.choix).slice(0, CHOIX_MAX),
    }
  }
  return {
    type: 'question', extrait, groupes: [],
    question: `${libelleChamp(a.champ)} : ${AMBIGUITES[a.ambiguite].question}`.slice(0, QUESTION_MAX),
    choix: a.choix.map((c) => c.libelle.slice(0, 200)).slice(0, CHOIX_MAX),
  }
}

/** Libellé d'un choix de contradiction : le passage cité (tronqué) et son repère de passage ; ce libellé est ce que l'utilisateur répond. */
const libelleExtrait = (e: ExtraitAppui): string => {
  const repere = e.repere.genre === 'passage' ? ` (${e.repere.repere})` : ''
  const place = Math.max(20, 200 - repere.length)
  const texte = e.extrait.length > place ? `${e.extrait.slice(0, place - 1).trimEnd()}…` : e.extrait
  return `${texte}${repere}`
}

/** Une contradiction : un choix par passage cité, et « aucun » ; le code ne tranche jamais. */
const questionContradiction = (champ: string, extraits: readonly ExtraitAppui[]): BlocChat => ({
  type: 'question', extrait: null, groupes: [],
  question: `${libelleChamp(champ)} : la source dit deux choses. Laquelle retenir ?`.slice(0, QUESTION_MAX),
  choix: [...extraits.map(libelleExtrait), extraits.length === 2 ? 'Aucune des deux' : 'Aucune des trois'].slice(0, CHOIX_MAX),
})

/** L'extrait cité par la réponse de l'utilisateur : celui dont le début se retrouve dans ce qu'il a dit ; un seul, sinon aucun (jamais deviné). */
const extraitChoisi = (extraits: readonly ExtraitAppui[], dit: string | undefined): ExtraitAppui | undefined => {
  if (dit === undefined) return undefined
  const d = normaliserExtrait(dit)
  const trouves = extraits.filter((e) => { const n = normaliserExtrait(e.extrait).slice(0, 40); return n !== '' && d.includes(n) })
  return trouves.length === 1 ? trouves[0] : undefined
}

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

type Arret = { readonly sortie: SortieOutilChat }
type Lu = Pick<LectureVerifiee, 'retenues' | 'ecartees' | 'contradictions'>
type Chargee = Exclude<Awaited<ReturnType<typeof chargerCible>>, string>
type ChampsCibles = Extract<Awaited<ReturnType<typeof champsCibles>>, { ok: true }>['valeur']
type Precision = NonNullable<EntreeRemplirDepuisSource['precisions']>[number]
type Choisie = { readonly champ: string; readonly valeur: ValeurSaisie; readonly extrait: ExtraitAppui }

type Prete = {
  readonly chargee: Chargee
  readonly genre: EntreeRemplirDepuisSource['source']['genre']
  readonly demandes: readonly string[]
  readonly champs: ChampsCibles
  readonly noms: readonly string[]
  readonly source: SourceLue
}

/** Droits, cible, champs que l'utilisateur peut remplir (avant tout appel au modèle) et source lue par le code. */
const preparer = async (ctx: ContexteOutilChat, entree: EntreeRemplirDepuisSource): Promise<Arret | { readonly prete: Prete }> => {
  const { deps, utilisateur, conversation } = ctx
  if (deps.aleatoire === undefined) return { sortie: erreur({ code: 'non_configure' }) }
  if (conversation.propositions.length >= 100) return { sortie: erreur({ code: 'trop_de_propositions' }) }
  // Le droit de remplir depuis une source, puis (par champ, avant tout appel au modèle) les droits de chaque commande.
  if (!autoriser(deps, 'remplirDepuisSource', entree.objet).ok) return { sortie: erreur({ code: 'non_autorise' }) }
  const visibilite = visibiliteModele(deps, utilisateur)
  const chargee = await chargerCible(deps, entree.objet)
  if (chargee === 'objet_introuvable') return { sortie: erreur({ code: 'objet_introuvable' }) }
  if (chargee === 'type_hors_saisie' || !visibilite.typeVisible(chargee.cible.type)) return { sortie: erreur({ code: 'type_hors_saisie' }) }
  const { cible } = chargee
  const genre = entree.source.genre
  if (genre === 'qualification' && cible.type !== 'initiative') return { sortie: erreur({ code: 'source_incompatible' }) }
  const demandes = [...new Set(entree.champs ?? [])]
  const cibles = await champsCibles(deps, utilisateur, cible, genre, demandes)
  if (!cibles.ok) return { sortie: erreur({ code: cibles.erreur.code }) }
  const initiative: Initiative | null = cible.objet.type === 'initiative' ? cible.objet : null
  const lue = lireSource(conversation, initiative, entree.source)
  if (!lue.ok) {
    const refus = erreur({ code: lue.erreur.code })
    // Qualification vide : le code propose le geste (ouvrir l'onglet) ; le modèle dit la phrase.
    return { sortie: lue.erreur.code === 'qualification_vide' ? { ...refus, blocs: [{ type: 'action', code: 'ouvrir_qualification', objet: entree.objet }] } : refus }
  }
  return { prete: { chargee, genre, demandes, champs: cibles.valeur, noms: cibles.valeur.map((c) => c.champ), source: lue.valeur } }
}

type Lecturee = { readonly reprise: Lecture | undefined; readonly lecture: Lecture | undefined; readonly lu: Lu }

/** Lecture : reprise si la même source a déjà été lue pour cet objet ; sinon un appel au modèle d'analyse, vérifié par le code. */
const lireOuReprendre = async (ctx: ContexteOutilChat, entree: EntreeRemplirDepuisSource, p: Prete): Promise<Arret | Lecturee> => {
  const { deps, utilisateur, conversation } = ctx
  const { cible } = p.chargee
  const reprise = lectureReutilisable(conversation, entree.objet, p.source, p.noms)
  if (reprise !== undefined) return { reprise, lecture: undefined, lu: restreindre(reprise, p.noms, p.demandes) }
  if (conversation.lectures.length >= LIMITES_CHAT.lecturesConversation) return { sortie: erreur({ code: 'trop_de_lectures' }) }
  const analyse = await analyserSource(deps, utilisateur, { objet: entree.objet, cible, champs: p.champs, demandes: p.demandes, source: p.source })
  if (!analyse.ok) return { sortie: erreur({ code: analyse.erreur.code }) }
  const valide = LectureSource.safeParse({
    id: `SRC-${String(numeroSuivant(conversation))}`, usage: usageDe(p.genre), objet: entree.objet, type: cible.type, genre: p.genre, fichier: p.source.fichier, message: p.source.message,
    nom: p.source.nom, empreinte: p.source.empreinte, champs: p.noms, demandes: p.demandes, retenues: analyse.valeur.retenues, ecartees: analyse.valeur.ecartees,
    contradictions: analyse.valeur.contradictions, modele: analyse.valeur.modele, versionPrompt: analyse.valeur.versionPrompt, creeLe: deps.horloge.maintenant(),
  })
  if (!valide.success) return { sortie: erreur({ code: 'lecture_invalide' }) }
  return { reprise: undefined, lecture: valide.data, lu: analyse.valeur }
}

/** Quels champs la lecture laisse à préciser ? Un essai sans précision le dit ; il ne range rien. */
const champsAPreciser = async (ctx: ContexteOutilChat, p: Prete, entree: EntreeRemplirDepuisSource, lu: Lu, precisions: ReadonlyMap<string, Precision>, rappel: unknown, lecture: Lecture | undefined): Promise<Arret | ReadonlySet<string>> => {
  const aPreciserLus = new Set<string>()
  if (!lu.retenues.some((r) => precisions.has(r.champ))) return aPreciserLus
  const essai = await construireModification({ ctx, chargee: p.chargee, id: entree.objet, tolerant: true, changements: lu.retenues.map((r) => ({ champ: r.champ, valeur: r.valeur })) })
  if ('sortie' in essai) return { sortie: avecRappel(essai.sortie, rappel, lecture) }
  for (const a of essai.construite.aPreciser) aPreciserLus.add(a.champ)
  return aPreciserLus
}

/**
 * Précisions de l'utilisateur (réponse à la question du système). Seuls un champ « à préciser » ou un champ contredit en accepte : les autres sont dites ignorées.
 * Un champ contredit : la précision désigne l'un des extraits contredits, qui devient l'appui de la ligne (note « précisé par vous »), ou aucun (`valeur: null`).
 */
const trancherPrecisions = (precisions: ReadonlyMap<string, Precision>, lu: Lu, aPreciserLus: ReadonlySet<string>): { readonly ignorees: string[]; readonly tranchees: Set<string>; readonly choisies: Choisie[] } => {
  const contredits = new Map(lu.contradictions.map((x) => [x.champ, x] as const))
  const ignorees: string[] = []
  const tranchees = new Set<string>()
  const choisies: Choisie[] = []
  for (const [champ, p] of precisions) {
    const contradiction = contredits.get(champ)
    if (contradiction === undefined) {
      if (!aPreciserLus.has(champ)) ignorees.push(champ)
      continue
    }
    const extrait = extraitChoisi(contradiction.extraits, p.extrait)
    if (p.valeur === null) tranchees.add(champ)
    else if (extrait === undefined) ignorees.push(champ)
    else {
      tranchees.add(champ)
      choisies.push({ champ, valeur: p.valeur, extrait })
    }
  }
  return { ignorees, tranchees, choisies }
}

type Retenues = {
  readonly retenues: readonly Retenue[]
  readonly precisesChamps: ReadonlySet<string>
  readonly ouvertes: Lu['contradictions']
  readonly ecarteesLues: Lu['ecartees']
  readonly laisses: ReadonlySet<string>
}

const assemblerRetenues = (lu: Lu, precisions: ReadonlyMap<string, Precision>, aPreciserLus: ReadonlySet<string>, choisies: readonly Choisie[], tranchees: ReadonlySet<string>): Retenues => {
  // « Ne change rien à ce champ » (`valeur: null` sur un champ à préciser) : le champ reste écarté, jamais effacé.
  const laisses = new Set([...aPreciserLus].filter((c) => precisions.get(c)?.valeur === null))
  const retenues: readonly Retenue[] = [
    ...lu.retenues.filter((r) => !laisses.has(r.champ)).map((r) => (precisions.has(r.champ) && aPreciserLus.has(r.champ) ? { ...r, valeur: precisions.get(r.champ)?.valeur ?? null } : r)),
    ...choisies.map((x) => ({ champ: x.champ, valeur: x.valeur, motif: null, extraits: [x.extrait] })),
  ]
  return {
    retenues, laisses,
    precisesChamps: new Set([...aPreciserLus].filter((c) => precisions.has(c)).concat(choisies.map((x) => x.champ))),
    // Contradictions encore ouvertes ; un champ tranché n'est plus écarté pour contradiction (sauf « aucun » : il reste sans valeur).
    ouvertes: lu.contradictions.filter((x) => !tranchees.has(x.champ)),
    ecarteesLues: [
      ...lu.ecartees.filter((e) => !(e.raison === 'contradiction' && choisies.some((x) => x.champ === e.champ))),
      ...[...laisses].map((champ) => ({ champ, raison: 'a_preciser' as const })),
    ],
  }
}

const CONSIGNE_QUESTION = "Aucune carte n'est encore proposée : le système a posé UNE question à l'utilisateur (un champ à préciser, ou deux passages de la source qui se contredisent). N'en pose pas d'autre, n'écris rien de plus et attends sa réponse. À sa réponse, rappelle remplir_depuis_source avec la même source (rappel) et precisions : TOUTES les réponses déjà données, une entrée { champ, valeur } par champ ; pour une contradiction, ajoute extrait = le passage qu'il a choisi, tel qu'il l'a dit, et valeur = ce que ce passage affirme (valeur null s'il ne retient aucun des passages)."
const CONSIGNE_CARTE = "La carte est affichée avec, pour chaque valeur, l'extrait de la source qui la fonde ; rien n'est modifié sans confirmation. Dis en une phrase ce que tu as trouvé et ce que tu n'as pas trouvé (non_trouves), puis ce que le système a écarté (ecartees : statut, priorité et statut budget ne se remplissent pas depuis une source), reformule en une phrase en nommant l'objet par son identifiant et son titre, et termine par « Je confirme ? ». Ne rappelle pas l'outil : attends la confirmation."

type Bilan = {
  readonly id: string
  readonly rappel: unknown
  readonly ranger: (s: SortieOutilChat) => SortieOutilChat
  readonly objet: { readonly id: string; readonly titre: string }
  readonly nonTrouves: readonly string[]
  readonly ecartees: readonly Ecart[]
  readonly ignorees: readonly string[]
}

const precisionsIgnorees = (b: Bilan): { precisions_ignorees?: readonly string[] } => (b.ignorees.length === 0 ? {} : { precisions_ignorees: b.ignorees })

/** Question **avant** la carte (décision du porteur, 8 décembre 2026) : un champ à préciser, sinon une contradiction. Une seule question à la fois ; aucune proposition n'est rangée, la lecture l'est pour le rappel avec `precisions`. */
const sortieQuestion = (b: Bilan, c: Construite, r: Retenues): SortieOutilChat | null => {
  const aPreciser = c.aPreciser[0]
  const ouverte = r.ouvertes[0]
  if (aPreciser === undefined && ouverte === undefined) return null
  const bloc = aPreciser !== undefined ? questionPrecision(aPreciser, r.retenues.find((x) => x.champ === aPreciser.champ)?.extraits[0] ?? null) : questionContradiction(ouverte?.champ ?? '', ouverte?.extraits ?? [])
  return b.ranger({
    contenu: JSON.stringify({ ok: true, donnee: {
      lecture: b.id, objet: b.objet, a_preciser: c.aPreciser.map((x) => x.champ), contradictions: r.ouvertes.map((x) => x.champ), non_trouves: b.nonTrouves, ecartees: b.ecartees,
      ...precisionsIgnorees(b), rappel: b.rappel, consigne: CONSIGNE_QUESTION,
    } }),
    erreur: false, blocs: [bloc], arreter: true,
  })
}

/** Appui de chaque ligne : les extraits retrouvés par le code ; le motif (F07) vient du modèle ; `remplace` : la valeur « avant » n'est pas vide. */
const lignesAvecAppui = (c: Construite, retenues: readonly Retenue[], genre: Prete['genre']): LigneSaisie[] => c.lignes.map((l) => {
  const r = retenues.find((x) => x.champ === l.champ)
  if (l.derive || r === undefined) return l
  const appui: AppuiSaisie = { extraits: r.extraits, motif: genre === 'qualification' ? r.motif : null, remplace: l.avant.genre !== 'vide' }
  return { ...l, appui }
})

const sortieCarte = (ctx: ContexteOutilChat, entree: EntreeRemplirDepuisSource, p: Prete, b: Bilan, c: Construite, retenues: readonly Retenue[]): SortieOutilChat => {
  const lignes = lignesAvecAppui(c, retenues, p.genre)
  const { source } = p
  const sourceSaisie: SourceSaisie = {
    lecture: b.id, genre: p.genre, fichier: source.fichier, nom: source.nom, nonTrouves: [...b.nonTrouves], ecartees: b.ecartees.slice(0, 24), contradictions: [],
    lus: source.passages.length, nonValidees: source.passages.filter((x) => x.repere.genre === 'question' && !x.repere.validee).length,
  }
  const composee = composerProposition(ctx, p.chargee, entree.objet, { ...c, lignes }, sourceSaisie)
  if ('sortie' in composee) return b.ranger(composee.sortie)
  const proposition = composee.proposition
  return b.ranger({
    contenu: JSON.stringify({
      ok: true,
      donnee: {
        proposition: proposition.id, lecture: b.id, objet: b.objet,
        lignes: lignes.filter((l) => !l.derive).map((l) => ({ champ: l.champ, avant: sansTexte(l.avant), apres: sansTexte(l.apres) })),
        non_trouves: b.nonTrouves, ecartees: b.ecartees, ...precisionsIgnorees(b), consigne: CONSIGNE_CARTE,
      },
    }),
    erreur: false,
    blocs: [{ type: 'proposition', proposition: proposition.id }],
    arreter: true,
    transformer: (conv) => avecProposition(conv, proposition),
  })
}

const executerRemplir = async (ctx: ContexteOutilChat, entree: EntreeRemplirDepuisSource): Promise<SortieOutilChat> => {
  const prete = await preparer(ctx, entree)
  if ('sortie' in prete) return prete.sortie
  const p = prete.prete
  const { cible } = p.chargee
  const lecturee = await lireOuReprendre(ctx, entree, p)
  if ('sortie' in lecturee) return lecturee.sortie
  const { reprise, lecture, lu } = lecturee
  const id = (reprise ?? lecture)?.id ?? ''
  const ranger = (s: SortieOutilChat): SortieOutilChat => ({ ...s, transformer: (c) => (s.transformer === undefined ? avecLecture(c, lecture) : s.transformer(avecLecture(c, lecture))) })
  // Le rappel désigne la même source : le message de l'utilisateur recule d'un rang quand sa réponse arrive.
  const designation: DesignationSource = entree.source.genre === 'texte_colle' ? { genre: 'texte_colle', message: entree.source.message + 1 } : entree.source
  const rappel = { objet: entree.objet, source: designation, ...(entree.champs === undefined ? {} : { champs: entree.champs }) }

  const precisions = new Map((entree.precisions ?? []).map((x) => [x.champ, x] as const))
  const aPreciserLus = await champsAPreciser(ctx, p, entree, lu, precisions, rappel, lecture)
  if ('sortie' in aPreciserLus) return aPreciserLus.sortie
  const { ignorees, tranchees, choisies } = trancherPrecisions(precisions, lu, aPreciserLus)
  const r = assemblerRetenues(lu, precisions, aPreciserLus, choisies, tranchees)
  const construction = await construireModification({
    ctx, chargee: p.chargee, id: entree.objet, tolerant: true,
    changements: r.retenues.map((x) => ({ champ: x.champ, valeur: x.valeur })),
    notesImposees: new Map(r.retenues.filter((x) => r.precisesChamps.has(x.champ)).map((x) => [x.champ, PRECISE] as const)),
  })
  if ('sortie' in construction) return avecRappel(construction.sortie, rappel, lecture)
  const c: Construite = construction.construite

  // Ce qui n'est pas retenu, avec sa raison ; ce qui n'est pas trouvé (ni retenu, ni écarté, ni contredit).
  const ecartees = [...r.ecarteesLues, ...c.ecartees.filter((e) => !r.ecarteesLues.some((x) => x.champ === e.champ))]
  const dits = new Set([...r.retenues.map((x) => x.champ), ...ecartees.map((e) => e.champ), ...lu.contradictions.map((x) => x.champ)])
  const nonTrouves = champsNonTrouves(p.noms, p.demandes, cible, dits)
  diagnostiquer(ctx, { usage: usageDe(p.genre), genre: p.genre, champs: p.noms.length, retenues: c.utiles.length, ecartees: ecartees.length, contradictions: lu.contradictions.length, reutilisee: reprise !== undefined })
  const bilan: Bilan = { id, rappel, ranger, objet: { id: entree.objet, titre: cible.lot?.titre ?? cible.objet.titre }, nonTrouves, ecartees, ignorees }
  const question = sortieQuestion(bilan, c, r)
  if (question !== null) return question
  if (c.utiles.length === 0) return ranger(erreur({ code: 'rien_trouve', non_trouves: nonTrouves, ecartees, contradictions: [] }))
  return sortieCarte(ctx, entree, p, bilan, c, r.retenues)
}

export const remplirDepuisSource: OutilChat = {
  nom: 'remplir_depuis_source',
  description:
    "Remplit la fiche d'un objet depuis une SOURCE : un texte collé dans un message de l'utilisateur, un document déposé (F1, F2, F3) ou les réponses de la Qualification d'une initiative. N'écrit RIEN : l'utilisateur voit une carte « avant → après » avec, pour chaque valeur, l'extrait de la source qui la fonde, et confirme lui-même. Désigne la source, ne la recopie JAMAIS : source = { genre: \"texte_colle\", message: 0 } (0 : le message en cours, 1 : le précédent), { genre: \"document\", fichier: \"F1\" } ou { genre: \"qualification\" }. objet : identifiant. champs : seulement si l'utilisateur a nommé des champs. precisions : la réponse de l'utilisateur à une question posée par le système sur un champ à préciser (rappelle l'outil avec la même source). Le système lit la source, ne retient que ce qu'elle affirme avec un extrait retrouvé, écarte le reste et le dit. Statut, priorité et statut budget ne se remplissent jamais depuis une source : pour ceux-là, utilise proposer_modification. Une source qui parle de plusieurs objets : un seul objet par appel. Ne rappelle pas l'outil après la carte : attends la confirmation.",
  entree: EntreeRemplirDepuisSource,
  action: 'remplirDepuisSource',
  executer: (ctx, brut) => executerRemplir(ctx, brut as EntreeRemplirDepuisSource),
}

export const OUTILS_SOURCE: readonly OutilChat[] = [remplirDepuisSource]
