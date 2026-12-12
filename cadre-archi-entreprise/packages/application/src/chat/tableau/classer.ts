import { comparerCodes,
  CHAMPS_SOURCE_MAX, champSaisie, LONGUEUR_BRUT_MAX, ObjetId, type CodeProbleme, type ConsigneChamp, type Conversation, type DecisionArbitrage, type PrealableSaisie, type FamilleListe, type LigneAProbleme, type LigneMasse, type TypeMasse, type ValeurNormalisee,
} from '@cadre/domaine'
import type { Utilisateur } from '../../ports/identite.ts'
import { tousVisibles } from '../../requetes/commun.ts'
import { resoudreValeur } from '../correspondance.ts'
import type { DepsChat } from '../deps.ts'
import { lignesMasse } from '../masse/lignes.ts'
import { obstacleSaisie } from '../modification/gardes.ts'
import { chargerCible, type ChargerCible } from '../outils-modification.ts'
import { sousEnveloppeDeEntete, type ChampTableau, type ColonneVerifiee } from './colonnes.ts'
import type { TableauLu } from './lire-tableau.ts'
import { cleNom, distanceNom, texteDe } from './texte.ts'
import { convertirCellule, type ContexteConversion } from './valeurs.ts'

/**
 * Classement des lignes d'un tableau (UX-E13-L5, § 5 à 7) : chaque ligne lue tombe dans **une seule** classe : sûre (ligne de masse modifiée), inchangée, non modifiable
 * (droits, statut, règle : ligne de masse refusée), à problème (une décision de l'utilisateur) ou sans correspondance (aucun objet que l'utilisateur voit).
 *
 * Aucun objet invisible n'est jamais nommé : un identifiant dont l'objet est masqué (extension inactive) ou d'un autre type est **sans correspondance**, comme s'il n'existait pas.
 * Les droits sont ceux de `proposer_masse` (`lignesMasse` : commande de chaque champ, statut, gardes) : le droit se vérifie **par ligne**.
 */

/** Réponse donnée à la question d'une ligne : la clé choisie (un identifiant de candidat, `ignorer_ligne`, `ignorer_champ`, `ligne_<rang>`). */
export type ReponseLigne = { readonly code: string; readonly choix: string }

export type Inconnue = {
  readonly champ: string; readonly brut: string; readonly famille: FamilleListe; readonly nombre: number; readonly resolue: boolean
  /** Vrai si la valeur compte comme une décision : au moins une ligne **modifiable** la porte (une ligne refusée pour droit ne pose aucune question). */
  readonly compte: boolean
}

/** Un problème de ligne à poser comme question directe (jamais pour une valeur inconnue : sa carte est celle de L2). */
export type ProblemeAPoser = {
  readonly rang: number
  readonly code: Exclude<CodeProbleme, 'valeur_inconnue'>
  readonly champ: string | null
  readonly brut: string | null
  readonly candidats: readonly { readonly id: string; readonly titre: string }[]
  /** `double_dans_source` : les rangs en jeu (le premier est la clé de la question). */
  readonly rangs: readonly number[]
}

export type ResultatClassement = {
  readonly lignes: LigneMasse[]
  readonly aProbleme: LigneAProbleme[]
  readonly inconnues: readonly Inconnue[]
  readonly aPoser: readonly ProblemeAPoser[]
  /** Problèmes de ligne (répondus ou non) : stables d'un appel à l'autre, ils décident du mode. */
  readonly problemesLigne: number
  readonly disparus: number
  readonly prealables: readonly PrealableSaisie[]
  /** Lignes que l'utilisateur a choisi d'ignorer (réponse `ignorer_ligne`, « ne rien changer », décision `ignorer`) : comptées à part, jamais « sans objet ». */
  readonly ignorees: number
  /** Redépôt : lignes du fichier sans décision lisible (rien n'est appliqué, la ligne reste à arbitrer) ; comptées parmi les problèmes. */
  readonly nonArbitrees: number
}

export type EntreeClassement = {
  readonly deps: DepsChat
  readonly utilisateur: Utilisateur
  readonly conversation: Conversation
  readonly type: TypeMasse
  readonly tableau: TableauLu
  readonly colonnes: readonly ColonneVerifiee['correspondance'][]
  readonly champs: readonly ChampTableau[]
  /** Mode des sous-enveloppes décidé par l'utilisateur, par rang de colonne. */
  readonly modesSous: ReadonlyMap<number, 'ajouter' | 'remplacer'>
  /** Réponses aux questions de ligne, par rang de ligne. */
  readonly reponses: ReadonlyMap<number, ReponseLigne>
  /**
   * Décisions d'un fichier d'arbitrage redéposé, par rang de ligne (`null` : pas de décision, la ligne reste « non arbitrée »). Absent hors redépôt. Le tableau est alors celui du fichier
   * (une colonne `id`, une colonne par champ) : l'identité vient de l'`id` seul.
   */
  readonly decisions?: ReadonlyMap<number, DecisionArbitrage | null> | undefined
}

type Identite =
  | { readonly genre: 'cible'; readonly id: ObjetId }
  | { readonly genre: 'probleme'; readonly code: Exclude<CodeProbleme, 'valeur_inconnue'>; readonly candidats: readonly { id: ObjetId; titre: string }[]; readonly brut: string }
  | { readonly genre: 'sans' }
  | { readonly genre: 'ignoree' }
  | { readonly genre: 'non_arbitree' }

const libelleDe = (t: string): string => t.replaceAll(/\s+/g, ' ').trim().slice(0, 120)
const brutDe = (t: string): string => t.replaceAll(/\s+/g, ' ').trim().slice(0, LONGUEUR_BRUT_MAX)

/** Un nom proche : distance d'édition d'au plus 2 et d'au plus 10 % de la longueur, ou mêmes mots dans un autre ordre. */
const proche = (a: string, b: string): boolean => {
  if (a === '' || b === '') return false
  const d = distanceNom(a, b)
  if (d <= 2 && d <= Math.max(1, Math.floor(Math.max(a.length, b.length) * 0.1))) return true
  return a.split(' ').toSorted(comparerCodes).join(' ') === b.split(' ').toSorted(comparerCodes).join(' ')
}

type LigneLue = TableauLu['lignes'][number]
type Visible = { readonly id: ObjetId; readonly titre: string; readonly cle: string }
type Contexte = {
  readonly e: EntreeClassement
  readonly colId: number | undefined
  readonly colTitre: number | undefined
  readonly charger: ChargerCible
  readonly visibles: readonly Visible[]
}

const SANS: Identite = { genre: 'sans' }
const IGNOREE: Identite = { genre: 'ignoree' }

const texteColonne = (l: LigneLue, rang: number | undefined): string => (rang === undefined ? '' : texteDe(l.cellules[rang - 1] ?? null))

/** Redépôt d'un fichier d'arbitrage : la décision de la ligne ; sans décision lisible, rien n'est appliqué. */
const identiteDecision = (decisions: EntreeClassement['decisions'], rang: number): Identite | null => {
  if (decisions === undefined) return null
  const d = decisions.get(rang) ?? null
  if (d === 'ignorer') return IGNOREE
  if (d === null) return { genre: 'non_arbitree' }
  return null
}

const candidatsProbables = (visibles: readonly Visible[], cle: string, ecarte: string): Visible[] => visibles.filter((o) => o.cle === cle && o.id !== ecarte).slice(0, 2)

/** L'identifiant désigne l'objet (celui de la source, ou celui saisi dans le fichier d'arbitrage) : revérifié, visible, du bon type, droits par ligne ensuite. */
const identiteParIdentifiant = async (c: Contexte, idBrut: string, titreBrut: string, reponse: ReponseLigne | undefined): Promise<Identite> => {
  const chargee = await c.charger(c.e.deps, idBrut)
  // Objet absent, masqué (extension inactive), d'un autre type : « sans correspondance », jamais « refusé » ni nommé.
  if (typeof chargee === 'string' || chargee.cible.type !== c.e.type) return SANS
  const objetId = ObjetId.safeParse(idBrut)
  if (!objetId.success) return SANS
  const idObjet = { id: objetId.data, titre: chargee.objet.titre }
  const cle = cleNom(titreBrut)
  const coherent = titreBrut === '' || cle === cleNom(idObjet.titre) || proche(cle, cleNom(idObjet.titre))
  if (coherent || reponse?.choix === idObjet.id) return { genre: 'cible', id: idObjet.id }
  const autres = candidatsProbables(c.visibles, cle, idObjet.id)
  const choisi = reponse === undefined ? undefined : autres.find((o) => o.id === reponse.choix)
  if (choisi !== undefined) return { genre: 'cible', id: choisi.id }
  return { genre: 'probleme', code: 'id_nom_incoherents', brut: brutDe(titreBrut), candidats: [idObjet, ...autres.map((o) => ({ id: o.id, titre: o.titre }))].slice(0, 3) }
}

const identiteParTitre = (visibles: readonly Visible[], titreBrut: string, reponse: ReponseLigne | undefined): Identite => {
  if (titreBrut === '') return SANS
  const cle = cleNom(titreBrut)
  const exacts = visibles.filter((o) => o.cle === cle)
  const choisi = reponse === undefined ? undefined : visibles.find((o) => o.id === reponse.choix && (exacts.length === 0 ? proche(cle, o.cle) : exacts.includes(o)))
  if (choisi !== undefined) return { genre: 'cible', id: choisi.id }
  if (exacts.length === 1 && exacts[0] !== undefined) return { genre: 'cible', id: exacts[0].id }
  if (exacts.length > 1) return { genre: 'probleme', code: 'nom_ambigu', brut: brutDe(titreBrut), candidats: exacts.slice(0, 3).map((o) => ({ id: o.id, titre: o.titre })) }
  const voisins = visibles.filter((o) => proche(cle, o.cle))
  const voisin = voisins[0]
  if (voisins.length === 1 && voisin !== undefined) return { genre: 'probleme', code: 'nom_proche', brut: brutDe(titreBrut), candidats: [{ id: voisin.id, titre: voisin.titre }] }
  return SANS
}

const identiteDeLigne = async (c: Contexte, l: LigneLue): Promise<Identite> => {
  const reponse = c.e.reponses.get(l.rang)
  if (reponse?.choix === 'ignorer_ligne') return IGNOREE
  const decision = identiteDecision(c.e.decisions, l.rang)
  if (decision !== null) return decision
  const idBrut = texteColonne(l, c.colId)
  const titreBrut = texteColonne(l, c.colTitre)
  if (idBrut !== '') return identiteParIdentifiant(c, idBrut, titreBrut, reponse)
  return identiteParTitre(c.visibles, titreBrut, reponse)
}

/** Doubles de la source : le même objet deux fois. */
const rangsParCible = (lignes: readonly LigneLue[], identites: ReadonlyMap<number, Identite>): Map<string, number[]> => {
  const parCible = new Map<string, number[]>()
  for (const l of lignes) {
    const i = identites.get(l.rang)
    if (i?.genre === 'cible') parCible.set(i.id, [...(parCible.get(i.id) ?? []), l.rang])
  }
  return parCible
}

const resoudreDoubles = (parCible: ReadonlyMap<string, number[]>, reponses: EntreeClassement['reponses'], identites: Map<number, Identite>): Map<number, readonly number[]> => {
  const doubles = new Map<number, readonly number[]>()
  for (const rangs of parCible.values()) {
    if (rangs.length < 2) continue
    const garde = reponses.get(rangs[0] ?? 0)
    if (garde === undefined) {
      for (const r of rangs) doubles.set(r, rangs)
      continue
    }
    // Réponse : `ligne_<rang>` garde cette ligne, les autres sont ignorées ; `ignorer_ligne` les ignore toutes.
    const voulu = /^ligne_(\d+)$/.exec(garde.choix)?.[1]
    for (const r of rangs) if (voulu === undefined || Number(voulu) !== r) identites.set(r, IGNOREE)
  }
  return doubles
}

type InconnueCompteur = { champ: string; brut: string; famille: FamilleListe; nombre: number; resolue: boolean; compte: boolean }
type ValeurProbleme = { code: CodeProbleme; champ: string; brut: string; famille?: FamilleListe }

type Accumulateur = {
  readonly lignes: LigneMasse[]
  readonly aProbleme: LigneAProbleme[]
  readonly aPoser: ProblemeAPoser[]
  readonly inconnues: Map<string, InconnueCompteur>
  readonly prealables: Map<string, PrealableSaisie>
  readonly doublesVus: Set<number>
  problemesLigne: number
  ignorees: number
  nonArbitrees: number
  disparus: number
}

type ValeursLigne = {
  readonly consigne: ConsigneChamp[]
  readonly valeurs: { champ: string; valeur: ValeurNormalisee | null }[]
  readonly inconnuesDeLigne: string[]
  probleme: ValeurProbleme | null
  /** « Ne rien changer » pour une valeur : la ligne entière est ignorée (tout ou rien, jamais une ligne à moitié écrite). */
  ignoree: boolean
}

const ajouterValeur = (v: ValeursLigne, champ: string, valeur: ValeurNormalisee): void => {
  v.consigne.push({ champ, regle: { genre: 'valeur' }, valeur })
  v.valeurs.push({ champ, valeur })
}

const contexteConversion = (e: EntreeClassement, c: ColonneVerifiee['correspondance'], champ: ChampTableau): ContexteConversion => ({
  ...champ.ctx, unite: c.unite, format: c.format,
  sousEnveloppe: champ.champ.genre === 'sous_enveloppes' ? { ...(sousEnveloppeDeEntete(c.entete) ?? { nature: 'capex', source: 'interne' }), mode: e.modesSous.get(c.rang) ?? 'remplacer' } : undefined,
})

const traiterIllisible = (e: EntreeClassement, v: ValeursLigne, rang: number, champ: string, brut: string): void => {
  const rep = e.reponses.get(rang)
  if (rep?.choix === 'ignorer_champ' && rep.code === 'valeur_illisible') return
  v.probleme ??= { code: 'valeur_illisible', champ, brut: brutDe(brut) }
}

/** Valeur inconnue d'une liste : une décision par valeur distincte et par colonne, réglée par la correspondance de L2. */
const traiterInconnue = (e: EntreeClassement, acc: Accumulateur, v: ValeursLigne, champ: ChampTableau, nomChamp: string, ctx: ContexteConversion, r: { brut: string; famille: FamilleListe }): void => {
  const cle = `${nomChamp}\u0000${cleNom(r.brut)}`
  const resolu = resoudreValeur(e.conversation, { type: e.type, champ: nomChamp, brut: r.brut })
  const connue = acc.inconnues.get(cle)
  acc.inconnues.set(cle, { champ: nomChamp, brut: brutDe(r.brut), famille: r.famille, nombre: (connue?.nombre ?? 0) + 1, resolue: resolu !== undefined, compte: connue?.compte ?? false })
  v.inconnuesDeLigne.push(cle)
  if (resolu === 'refusee') { v.ignoree = true; return }
  if (resolu === undefined) { v.probleme ??= { code: 'valeur_inconnue', champ: nomChamp, brut: brutDe(r.brut), famille: r.famille }; return }
  if (resolu.prealable !== null) acc.prealables.set(resolu.prealable.code, resolu.prealable)
  const parametre = [...ctx.parametre, ...(resolu.prealable === null ? [] : [{ code: resolu.prealable.code, libelle: resolu.prealable.libelle }])]
  const n = convertirCellule(champ.champ, resolu.code, { ...ctx, parametre })
  if (n.genre === 'ok') ajouterValeur(v, nomChamp, n.valeur)
  else v.probleme ??= { code: 'valeur_illisible', champ: nomChamp, brut: brutDe(r.brut) }
}

const traiterColonne = (e: EntreeClassement, acc: Accumulateur, v: ValeursLigne, l: LigneLue, c: ColonneVerifiee['correspondance'], champ: ChampTableau, nomChamp: string): void => {
  const ctx = contexteConversion(e, c, champ)
  const r = convertirCellule(champ.champ, l.cellules[c.rang - 1] ?? null, ctx)
  if (r.genre === 'vide') return
  if (r.genre === 'ok') ajouterValeur(v, nomChamp, r.valeur)
  else if (r.genre === 'illisible') traiterIllisible(e, v, l.rang, nomChamp, r.brut)
  else traiterInconnue(e, acc, v, champ, nomChamp, ctx, r)
}

/** Valeurs de la ligne (colonnes retenues seulement). */
const lireValeursLigne = (e: EntreeClassement, acc: Accumulateur, l: LigneLue, utilisees: readonly ColonneVerifiee['correspondance'][], parCle: ReadonlyMap<string, ChampTableau>): ValeursLigne => {
  const v: ValeursLigne = { consigne: [], valeurs: [], inconnuesDeLigne: [], probleme: null, ignoree: false }
  for (const c of utilisees) {
    const champ = c.champ === null ? undefined : parCle.get(c.champ)
    if (champ === undefined || c.champ === null) continue
    traiterColonne(e, acc, v, l, c, champ, c.champ)
  }
  return v
}

const marquerInconnues = (acc: Accumulateur, v: ValeursLigne): void => {
  for (const k of v.inconnuesDeLigne) {
    const i = acc.inconnues.get(k)
    if (i !== undefined) acc.inconnues.set(k, { ...i, compte: true })
  }
}

type ContexteLigne = {
  readonly c: Contexte
  readonly acc: Accumulateur
  readonly l: LigneLue
  readonly libelle: string
  readonly ligneProbleme: (p: Partial<LigneAProbleme> & { probleme: CodeProbleme | null }) => LigneAProbleme
}

const classerIdentiteProbleme = (x: ContexteLigne, identite: Extract<Identite, { genre: 'probleme' }>, v: ValeursLigne): void => {
  marquerInconnues(x.acc, v)
  x.acc.problemesLigne++
  x.acc.aPoser.push({ rang: x.l.rang, code: identite.code, champ: null, brut: identite.brut, candidats: identite.candidats, rangs: [] })
  x.acc.aProbleme.push(x.ligneProbleme({ probleme: identite.code, brut: identite.brut, candidats: identite.candidats.map((o) => ({ id: o.id, titre: o.titre.slice(0, 200) })), valeurs: v.valeurs.slice(0, CHAMPS_SOURCE_MAX) }))
}

/** Une valeur à problème est aussi un champ que l'utilisateur voulait changer : sans le droit, la ligne est non modifiable et aucune question ne lui est posée (le droit l'emporte). */
const obstacleValeurProbleme = async (x: ContexteLigne, id: ObjetId, probleme: ValeurProbleme): Promise<Awaited<ReturnType<typeof obstacleSaisie>>> => {
  const { deps, utilisateur } = x.c.e
  const chargee = await x.c.charger(deps, id)
  if (typeof chargee === 'string') return null
  const champ = champSaisie(chargee.cible.type, probleme.champ)
  if (champ === undefined) return null
  return obstacleSaisie(deps, utilisateur, chargee.cible, champ.commande, champ.champ, null)
}

const classerDouble = (x: ContexteLigne, rangsDouble: readonly number[], id: ObjetId, v: ValeursLigne): void => {
  const premier = rangsDouble[0] ?? 0
  if (!x.acc.doublesVus.has(premier)) {
    x.acc.doublesVus.add(premier)
    // Une décision par objet (D-L5-4), pas une par ligne ; la question porte le nom de la source tel qu'écrit (jamais vide).
    x.acc.problemesLigne++
    x.acc.aPoser.push({ rang: rangsDouble[0] ?? x.l.rang, code: 'double_dans_source', champ: null, brut: x.libelle === '' ? null : x.libelle, candidats: [], rangs: rangsDouble })
  }
  x.acc.aProbleme.push(x.ligneProbleme({ probleme: 'double_dans_source', cible: id, valeurs: v.valeurs.slice(0, CHAMPS_SOURCE_MAX) }))
}

const classerValeurProbleme = (x: ContexteLigne, probleme: ValeurProbleme, id: ObjetId, v: ValeursLigne): void => {
  if (probleme.code === 'valeur_illisible') {
    x.acc.problemesLigne++
    x.acc.aPoser.push({ rang: x.l.rang, code: 'valeur_illisible', champ: probleme.champ, brut: probleme.brut, candidats: [], rangs: [] })
  }
  x.acc.aProbleme.push(x.ligneProbleme({ probleme: probleme.code, cible: id, champ: probleme.champ, brut: probleme.brut, valeurs: v.valeurs.slice(0, CHAMPS_SOURCE_MAX) }))
}

/** Droit et état par ligne : le même calcul que `proposer_masse` ; « non modifiable » l'emporte sur un problème de valeur. */
const classerLigneCible = async (x: ContexteLigne, identite: Extract<Identite, { genre: 'cible' }>, v: ValeursLigne, rangsDouble: readonly number[] | undefined): Promise<void> => {
  const { e } = x.c
  const calcul = await lignesMasse(e.deps, e.utilisateur, [identite.id], v.consigne, x.c.charger)
  x.acc.disparus += calcul.disparus
  const ligne = calcul.lignes[0]
  if (ligne === undefined) { x.acc.aProbleme.push(x.ligneProbleme({ probleme: null })); return }
  if (ligne.issue === 'refusee') { x.acc.lignes.push({ ...ligne, rang: x.l.rang }); return }
  if (v.probleme !== null) {
    const obstacle = await obstacleValeurProbleme(x, identite.id, v.probleme)
    if (obstacle !== null) { x.acc.lignes.push({ ...ligne, issue: 'refusee', raison: obstacle, champ: v.probleme.champ, motif: null, cibles: [], rang: x.l.rang }); return }
  }
  if (v.ignoree) { x.acc.ignorees++; return }
  marquerInconnues(x.acc, v)
  if (rangsDouble !== undefined) { classerDouble(x, rangsDouble, identite.id, v); return }
  if (v.probleme !== null) { classerValeurProbleme(x, v.probleme, identite.id, v); return }
  x.acc.lignes.push({ ...ligne, rang: x.l.rang })
}

const classerUneLigne = async (c: Contexte, acc: Accumulateur, l: LigneLue, identite: Identite, doubles: ReadonlyMap<number, readonly number[]>, utilisees: readonly ColonneVerifiee['correspondance'][], parCle: ReadonlyMap<string, ChampTableau>): Promise<void> => {
  const libelle = libelleDe(texteColonne(l, c.colId ?? c.colTitre ?? 1))
  const ligneProbleme: ContexteLigne['ligneProbleme'] = (p) => ({
    rang: l.rang, cible: null, libelle, champ: null, brut: null, candidats: [], valeurs: [], correspondance: null, decision: c.e.decisions?.get(l.rang) ?? null, ...p,
  })
  const x: ContexteLigne = { c, acc, l, libelle, ligneProbleme }
  if (identite.genre === 'ignoree') { acc.ignorees++; return }
  if (identite.genre === 'non_arbitree') { acc.nonArbitrees++; acc.problemesLigne++; return }
  if (identite.genre === 'sans') { acc.aProbleme.push(ligneProbleme({ probleme: null })); return }
  const v = lireValeursLigne(c.e, acc, l, utilisees, parCle)
  if (identite.genre === 'probleme') { classerIdentiteProbleme(x, identite, v); return }
  await classerLigneCible(x, identite, v, doubles.get(l.rang))
}

const creerContexte = async (e: EntreeClassement): Promise<Contexte> => {
  const colId = e.colonnes.find((c) => c.role === 'identifiant')?.rang
  const colTitre = e.colonnes.find((c) => c.role === 'titre')?.rang
  // Un objet n'est lu qu'une fois par classement.
  const lus = new Map<string, ReturnType<typeof chargerCible>>()
  const charger: ChargerCible = (d, id) => {
    const deja = lus.get(id)
    if (deja !== undefined) return deja
    const l = chargerCible(d, id)
    lus.set(id, l)
    return l
  }
  const visibles = colTitre === undefined ? [] : [...(await tousVisibles(e.deps, e.type))].map((o) => ({ id: o.id, titre: o.titre, cle: cleNom(o.titre) }))
  return { e, colId, colTitre, charger, visibles }
}

export const classerLignes = async (e: EntreeClassement): Promise<ResultatClassement> => {
  const c = await creerContexte(e)
  const lignes = e.tableau.lignes
  const utilisees = e.colonnes.filter((col) => col.role === 'champ' && col.etat === 'sure' && col.champ !== null)
  const parCle = new Map(e.champs.map((ch) => [ch.champ.champ, ch]))

  const identites = new Map<number, Identite>()
  for (const l of lignes) identites.set(l.rang, await identiteDeLigne(c, l))
  const doubles = resoudreDoubles(rangsParCible(lignes, identites), e.reponses, identites)

  const acc: Accumulateur = {
    lignes: [], aProbleme: [], aPoser: [], inconnues: new Map(), prealables: new Map(), doublesVus: new Set(),
    problemesLigne: 0, ignorees: 0, nonArbitrees: 0, disparus: 0,
  }
  for (const l of lignes) await classerUneLigne(c, acc, l, identites.get(l.rang) ?? SANS, doubles, utilisees, parCle)
  return {
    lignes: acc.lignes, aProbleme: acc.aProbleme, inconnues: [...acc.inconnues.values()], aPoser: acc.aPoser, problemesLigne: acc.problemesLigne, disparus: acc.disparus,
    prealables: [...acc.prealables.values()], ignorees: acc.ignorees, nonArbitrees: acc.nonArbitrees,
  }
}
