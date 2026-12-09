import {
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
  return a.split(' ').toSorted().join(' ') === b.split(' ').toSorted().join(' ')
}

export const classerLignes = async (e: EntreeClassement): Promise<ResultatClassement> => {
  const { deps, utilisateur, tableau } = e
  const colId = e.colonnes.find((c) => c.role === 'identifiant')?.rang
  const colTitre = e.colonnes.find((c) => c.role === 'titre')?.rang
  const utilisees = e.colonnes.filter((c) => c.role === 'champ' && c.etat === 'sure' && c.champ !== null)
  const parCle = new Map(e.champs.map((c) => [c.champ.champ, c]))
  // Un objet n'est lu qu'une fois par classement.
  const lus = new Map<string, ReturnType<typeof chargerCible>>()
  const charger: ChargerCible = (d, id) => {
    const deja = lus.get(id)
    if (deja !== undefined) return deja
    const l = chargerCible(d, id)
    lus.set(id, l)
    return l
  }
  const visibles = colTitre === undefined ? [] : [...(await tousVisibles(deps, e.type))].map((o) => ({ id: o.id, titre: o.titre, cle: cleNom(o.titre) }))

  // --- 1. Identité de chaque ligne ---
  const identites = new Map<number, Identite>()
  for (const l of tableau.lignes) {
    const idBrut = colId === undefined ? '' : texteDe(l.cellules[colId - 1] ?? null)
    const titreBrut = colTitre === undefined ? '' : texteDe(l.cellules[colTitre - 1] ?? null)
    const reponse = e.reponses.get(l.rang)
    if (reponse?.choix === 'ignorer_ligne') { identites.set(l.rang, { genre: 'ignoree' }); continue }
    // Redépôt d'un fichier d'arbitrage : la décision de la ligne ; sans décision lisible, rien n'est appliqué.
    if (e.decisions !== undefined) {
      const d = e.decisions.get(l.rang) ?? null
      if (d === 'ignorer') { identites.set(l.rang, { genre: 'ignoree' }); continue }
      if (d === null) { identites.set(l.rang, { genre: 'non_arbitree' }); continue }
    }
    let idObjet: { id: ObjetId; titre: string } | null = null
    // L'identifiant désigne l'objet (celui de la source, ou celui saisi dans le fichier d'arbitrage) : revérifié, visible, du bon type, droits par ligne ensuite.
    if (idBrut !== '') {
      const chargee = await charger(deps, idBrut)
      // Objet absent, masqué (extension inactive), d'un autre type : « sans correspondance », jamais « refusé » ni nommé.
      if (typeof chargee === 'string' || chargee.cible.type !== e.type) { identites.set(l.rang, { genre: 'sans' }); continue }
      const objetId = ObjetId.safeParse(idBrut)
      if (!objetId.success) { identites.set(l.rang, { genre: 'sans' }); continue }
      idObjet = { id: objetId.data, titre: chargee.objet.titre }
    }
    if (idObjet !== null) {
      const cle = cleNom(titreBrut)
      const coherent = titreBrut === '' || cle === cleNom(idObjet.titre) || proche(cle, cleNom(idObjet.titre))
      if (coherent || reponse?.choix === idObjet.id) { identites.set(l.rang, { genre: 'cible', id: idObjet.id }); continue }
      const autres = visibles.filter((o) => o.cle === cle && o.id !== idObjet.id).slice(0, 2)
      const choisi = reponse === undefined ? undefined : autres.find((o) => o.id === reponse.choix)
      if (choisi !== undefined) { identites.set(l.rang, { genre: 'cible', id: choisi.id }); continue }
      identites.set(l.rang, { genre: 'probleme', code: 'id_nom_incoherents', brut: brutDe(titreBrut), candidats: [idObjet, ...autres.map((o) => ({ id: o.id, titre: o.titre }))].slice(0, 3) })
      continue
    }
    if (titreBrut === '') { identites.set(l.rang, { genre: 'sans' }); continue }
    const cle = cleNom(titreBrut)
    const exacts = visibles.filter((o) => o.cle === cle)
    const choisi = reponse === undefined ? undefined : visibles.find((o) => o.id === reponse.choix && (exacts.length === 0 ? proche(cle, o.cle) : exacts.includes(o)))
    if (choisi !== undefined) { identites.set(l.rang, { genre: 'cible', id: choisi.id }); continue }
    if (exacts.length === 1 && exacts[0] !== undefined) { identites.set(l.rang, { genre: 'cible', id: exacts[0].id }); continue }
    if (exacts.length > 1) { identites.set(l.rang, { genre: 'probleme', code: 'nom_ambigu', brut: brutDe(titreBrut), candidats: exacts.slice(0, 3).map((o) => ({ id: o.id, titre: o.titre })) }); continue }
    const voisins = visibles.filter((o) => proche(cle, o.cle))
    if (voisins.length === 1 && voisins[0] !== undefined) identites.set(l.rang, { genre: 'probleme', code: 'nom_proche', brut: brutDe(titreBrut), candidats: [{ id: voisins[0].id, titre: voisins[0].titre }] })
    else identites.set(l.rang, { genre: 'sans' })
  }

  // --- 2. Doubles de la source : le même objet deux fois ---
  const parCible = new Map<string, number[]>()
  for (const l of tableau.lignes) {
    const i = identites.get(l.rang)
    if (i?.genre === 'cible') parCible.set(i.id, [...(parCible.get(i.id) ?? []), l.rang])
  }
  const doubles = new Map<number, readonly number[]>()
  for (const rangs of parCible.values()) {
    if (rangs.length < 2) continue
    const premier = rangs[0] ?? 0
    const garde = e.reponses.get(premier)
    if (garde !== undefined) {
      // Réponse : `ligne_<rang>` garde cette ligne, les autres sont ignorées ; `ignorer_ligne` les ignore toutes.
      const voulu = /^ligne_(\d+)$/.exec(garde.choix)?.[1]
      for (const r of rangs) if (voulu === undefined || Number(voulu) !== r) identites.set(r, { genre: 'ignoree' })
      continue
    }
    for (const r of rangs) doubles.set(r, rangs)
  }

  // --- 3. Valeurs, droits, classes ---
  const lignes: LigneMasse[] = []
  const aProbleme: LigneAProbleme[] = []
  const aPoser: ProblemeAPoser[] = []
  const inconnues = new Map<string, { champ: string; brut: string; famille: FamilleListe; nombre: number; resolue: boolean; compte: boolean }>()
  const inconnuesDeLigne: string[] = []
  let problemesLigne = 0
  let ignorees = 0
  let nonArbitrees = 0
  const prealables = new Map<string, PrealableSaisie>()
  let disparus = 0
  const doublesVus = new Set<number>()
  for (const l of tableau.lignes) {
    const identite = identites.get(l.rang) ?? { genre: 'sans' as const }
    const libelle = libelleDe(texteDe(l.cellules[(colId ?? colTitre ?? 1) - 1] ?? null))
    const ligneProbleme = (p: Partial<LigneAProbleme> & { probleme: CodeProbleme | null }): LigneAProbleme => ({
      rang: l.rang, cible: null, libelle, champ: null, brut: null, candidats: [], valeurs: [], correspondance: null, decision: e.decisions?.get(l.rang) ?? null, ...p,
    })
    if (identite.genre === 'ignoree') { ignorees++; continue }
    if (identite.genre === 'non_arbitree') { nonArbitrees++; problemesLigne++; continue }
    if (identite.genre === 'sans') { aProbleme.push(ligneProbleme({ probleme: null })); continue }
    // Valeurs de la ligne (colonnes retenues seulement).
    const consigne: ConsigneChamp[] = []
    inconnuesDeLigne.length = 0
    const valeurs: { champ: string; valeur: ValeurNormalisee | null }[] = []
    let valeurProbleme: { code: CodeProbleme; champ: string; brut: string; famille?: FamilleListe } | null = null
    // « Ne rien changer » pour une valeur : la ligne entière est ignorée (tout ou rien, jamais une ligne à moitié écrite).
    let ligneIgnoree = false
    for (const c of utilisees) {
      const champ = c.champ === null ? undefined : parCle.get(c.champ)
      if (champ === undefined || c.champ === null) continue
      const ctx: ContexteConversion = {
        ...champ.ctx, unite: c.unite, format: c.format,
        sousEnveloppe: champ.champ.genre === 'sous_enveloppes' ? { ...(sousEnveloppeDeEntete(c.entete) ?? { nature: 'capex', source: 'interne' }), mode: e.modesSous.get(c.rang) ?? 'remplacer' } : undefined,
      }
      const cellule = l.cellules[c.rang - 1] ?? null
      const r = convertirCellule(champ.champ, cellule, ctx)
      if (r.genre === 'vide') continue
      if (r.genre === 'ok') { consigne.push({ champ: c.champ, regle: { genre: 'valeur' }, valeur: r.valeur }); valeurs.push({ champ: c.champ, valeur: r.valeur }); continue }
      if (r.genre === 'illisible') {
        const rep = e.reponses.get(l.rang)
        if (rep?.choix === 'ignorer_champ' && rep.code === 'valeur_illisible') continue
        valeurProbleme ??= { code: 'valeur_illisible', champ: c.champ, brut: brutDe(r.brut) }
        continue
      }
      // Valeur inconnue d'une liste : une décision par valeur distincte et par colonne, réglée par la correspondance de L2.
      const cle = `${c.champ}\u0000${cleNom(r.brut)}`
      const resolu = resoudreValeur(e.conversation, { type: e.type, champ: c.champ, brut: r.brut })
      const connue = inconnues.get(cle)
      inconnues.set(cle, { champ: c.champ, brut: brutDe(r.brut), famille: r.famille, nombre: (connue?.nombre ?? 0) + 1, resolue: resolu !== undefined, compte: connue?.compte ?? false })
      inconnuesDeLigne.push(cle)
      if (resolu === 'refusee') { ligneIgnoree = true; continue }
      if (resolu === undefined) { valeurProbleme ??= { code: 'valeur_inconnue', champ: c.champ, brut: brutDe(r.brut), famille: r.famille }; continue }
      if (resolu.prealable !== null) prealables.set(resolu.prealable.code, resolu.prealable)
      const n = convertirCellule(champ.champ, resolu.code, { ...ctx, parametre: [...ctx.parametre, ...(resolu.prealable === null ? [] : [{ code: resolu.prealable.code, libelle: resolu.prealable.libelle }])] })
      if (n.genre === 'ok') { consigne.push({ champ: c.champ, regle: { genre: 'valeur' }, valeur: n.valeur }); valeurs.push({ champ: c.champ, valeur: n.valeur }) }
      else valeurProbleme ??= { code: 'valeur_illisible', champ: c.champ, brut: brutDe(r.brut) }
    }
    const valeursRangees = valeurs.slice(0, CHAMPS_SOURCE_MAX)
    const marquerInconnues = (): void => { for (const k of inconnuesDeLigne) { const i = inconnues.get(k); if (i !== undefined) inconnues.set(k, { ...i, compte: true }) } }
    if (identite.genre === 'probleme') {
      marquerInconnues()
      problemesLigne++
      aPoser.push({ rang: l.rang, code: identite.code, champ: null, brut: identite.brut, candidats: identite.candidats, rangs: [] })
      aProbleme.push(ligneProbleme({ probleme: identite.code, brut: identite.brut, candidats: identite.candidats.map((o) => ({ id: o.id, titre: o.titre.slice(0, 200) })), valeurs: valeursRangees }))
      continue
    }
    const rangsDouble = doubles.get(l.rang)
    // Droit et état par ligne : le même calcul que `proposer_masse` ; « non modifiable » l'emporte sur un problème de valeur.
    const calcul = await lignesMasse(deps, utilisateur, [identite.id], consigne, charger)
    disparus += calcul.disparus
    const ligne = calcul.lignes[0]
    if (ligne === undefined) { aProbleme.push(ligneProbleme({ probleme: null })); continue }
    if (ligne.issue === 'refusee') { lignes.push({ ...ligne, rang: l.rang }); continue }
    // Une valeur à problème est aussi un champ que l'utilisateur voulait changer : sans le droit, la ligne est non modifiable et aucune question ne lui est posée (le droit l'emporte).
    if (valeurProbleme !== null) {
      const chargee = await charger(deps, identite.id)
      const champ = typeof chargee === 'string' ? undefined : champSaisie(chargee.cible.type, valeurProbleme.champ)
      const obstacle = typeof chargee === 'string' || champ === undefined ? null : await obstacleSaisie(deps, utilisateur, chargee.cible, champ.commande, champ.champ, null)
      if (obstacle !== null) { lignes.push({ ...ligne, issue: 'refusee', raison: obstacle, champ: valeurProbleme.champ, motif: null, cibles: [], rang: l.rang }); continue }
    }
    if (ligneIgnoree) { ignorees++; continue }
    marquerInconnues()
    if (rangsDouble !== undefined) {
      if (!doublesVus.has(rangsDouble[0] ?? 0)) {
        doublesVus.add(rangsDouble[0] ?? 0)
        // Une décision par objet (D-L5-4), pas une par ligne ; la question porte le nom de la source tel qu'écrit (jamais vide).
        problemesLigne++
        aPoser.push({ rang: rangsDouble[0] ?? l.rang, code: 'double_dans_source', champ: null, brut: libelle === '' ? null : libelle, candidats: [], rangs: rangsDouble })
      }
      aProbleme.push(ligneProbleme({ probleme: 'double_dans_source', cible: identite.id, valeurs: valeursRangees }))
      continue
    }
    if (valeurProbleme !== null) {
      if (valeurProbleme.code === 'valeur_illisible') {
        problemesLigne++
        aPoser.push({ rang: l.rang, code: 'valeur_illisible', champ: valeurProbleme.champ, brut: valeurProbleme.brut, candidats: [], rangs: [] })
      }
      aProbleme.push(ligneProbleme({ probleme: valeurProbleme.code, cible: identite.id, champ: valeurProbleme.champ, brut: valeurProbleme.brut, valeurs: valeursRangees }))
      continue
    }
    lignes.push({ ...ligne, rang: l.rang })
  }
  return { lignes, aProbleme, inconnues: [...inconnues.values()], aPoser, problemesLigne, disparus, prealables: [...prealables.values()], ignorees, nonArbitrees }
}
