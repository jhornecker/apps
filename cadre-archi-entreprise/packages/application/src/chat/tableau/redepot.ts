import {
  CHAMPS_SOURCE_MAX, CorrespondanceValeur, IdTableau, LIGNES_SOURCE_MAX, type Conversation, type CorrespondanceColonne, type DecisionArbitrage, type FichierId, type LectureTableau, type TypeMasse,
} from '@cadre/domaine'
import { empreinteTexte } from '../../commandes/empreinte.ts'
import type { Cellule } from '../../ports/import.ts'
import { creationOfferte, nouvelleCorrespondance, resoudreValeur } from '../correspondance.ts'
import { LIMITES_CHAT } from '../limites.ts'
import { erreur } from '../modification/construire.ts'
import type { ContexteOutilChat, SortieOutilChat } from '../outils-chat.ts'
import type { ArbitrageLu } from './arbitrage.ts'
import { classerLignes } from './classer.ts'
import { champsDuType, type ChampTableau } from './colonnes.ts'
import type { TableauLu } from './lire-tableau.ts'
import { numero, proposerSource } from './proposition-source.ts'
import type { EntreePreparerMasseSource } from './schemas.ts'
import { convertirCellule } from './valeurs.ts'

/**
 * Redépôt d'un fichier d'arbitrage (UX-E13-L5, § 6.3 et § 3 étape 7). Le fichier **est** la source : il est lu **sans modèle** et **sans relire le tableau d'origine** ; chaque ligne du
 * fichier devient une ligne d'un tableau de la forme `id` puis un champ par colonne, classée comme n'importe quelle ligne (droits par ligne, objet invisible = absent) avec la décision
 * lue dans la colonne `decision`. Seules les lignes **présentes** dans le fichier sont reprises : les lignes sûres, déjà appliquées au « oui », ne sont jamais réécrites.
 *
 * Un redépôt ne peut pas élargir les droits : seules les colonnes de champs de la lecture d'origine sont lues, l'`id` saisi est revérifié (visible, du bon type), le droit de chaque champ
 * l'est par ligne, et `creer_valeur` n'est offert que si `creationOfferte` le permet (la création est revérifiée à la confirmation par `executerPrealables`).
 */

/** Colonne d'une sous-enveloppe du fichier : `capex_interne`, `opex_externe`… */
const CLE_SOUS = /^(capex|opex)_(interne|externe)$/

type ColonneFichier = { readonly cle: string; readonly champ: string; readonly colonne: CorrespondanceColonne }

const colonneDe = (rang: number, entete: string, champ: string | null): CorrespondanceColonne => ({
  rang, entete, role: champ === null ? 'identifiant' : 'champ', champ, etat: 'sure', raison: null, unite: champ === null ? null : 'euros', format: champ === null ? null : 'iso',
})

type Arret = { readonly sortie: SortieOutilChat }
type Controle = { readonly origine: LectureTableau; readonly type: TypeMasse; readonly dejaLue: LectureTableau | undefined }

/** La lecture du fichier doit être une lecture de cette conversation qui a produit un fichier d'arbitrage, du même type que la feuille. */
const lectureDOrigine = (conversation: Conversation, entree: EntreePreparerMasseSource, arb: ArbitrageLu): { readonly origine: LectureTableau; readonly type: TypeMasse } | null => {
  const origine = conversation.tableaux.find((t) => t.id === arb.lecture)
  const type = origine?.type ?? null
  const produit = conversation.propositions.some((p) => p.masse?.origine.genre === 'source' && p.masse.origine.source.lecture === arb.lecture && p.masse.origine.source.arbitrage === 'fichier')
  if (origine === undefined || type === null || !produit || arb.type !== type || (entree.lecture !== undefined && entree.lecture !== arb.lecture)) return null
  return { origine, type }
}

const controler = (ctx: ContexteOutilChat, entree: EntreePreparerMasseSource, arb: ArbitrageLu, fichier: FichierId): Arret | { readonly controle: Controle } => {
  const { deps, conversation } = ctx
  if (deps.aleatoire === undefined) return { sortie: erreur({ code: 'non_configure' }) }
  if (conversation.propositions.length >= 100) return { sortie: erreur({ code: 'trop_de_propositions' }) }
  const lue = lectureDOrigine(conversation, entree, arb)
  if (lue === null) return { sortie: erreur({ code: 'lecture_inconnue' }) }
  if (arb.lignes.length === 0) return { sortie: erreur({ code: 'source_vide' }) }
  if (arb.lignes.length > LIGNES_SOURCE_MAX) return { sortie: erreur({ code: 'trop_de_lignes', nombre: arb.lignes.length, plafond: LIGNES_SOURCE_MAX }) }
  const dejaLue = conversation.tableaux.find((t) => t.depuisArbitrage && t.fichier === fichier)
  if (dejaLue === undefined && conversation.tableaux.length >= 10) return { sortie: erreur({ code: 'trop_de_lectures' }) }
  return { controle: { ...lue, dejaLue } }
}

/** Colonnes : seulement les champs que la lecture d'origine utilisait, dans la limite du plafond. */
const colonnesDuFichier = (champs: readonly ChampTableau[], origine: LectureTableau, arb: ArbitrageLu): ColonneFichier[] => {
  const utilisesOrigine = new Set(origine.colonnes.filter((c) => c.role === 'champ' && c.etat === 'sure' && c.champ !== null).map((c) => c.champ))
  const colonnesFichier: ColonneFichier[] = []
  for (const cle of arb.cles) {
    const champ = CLE_SOUS.test(cle) ? 'sousEnveloppes' : cle
    if (!utilisesOrigine.has(champ) || !champs.some((c) => c.champ.champ === champ) || colonnesFichier.some((c) => c.cle === cle)) continue
    if (colonnesFichier.length >= CHAMPS_SOURCE_MAX) break
    colonnesFichier.push({ cle, champ, colonne: colonneDe(colonnesFichier.length + 2, cle.replaceAll('_', ' '), champ) })
  }
  return colonnesFichier
}

const modesSousDe = (origine: LectureTableau, colonnesFichier: readonly ColonneFichier[]): Map<number, 'ajouter' | 'remplacer'> => {
  const reponseSous = origine.questions.find((q) => q.code === 'sous_enveloppes_a_preciser' && q.reponse !== null)?.reponse
  return new Map(colonnesFichier.filter((c) => c.champ === 'sousEnveloppes').map((c) => [c.colonne.rang, reponseSous === 'ajouter' ? ('ajouter' as const) : ('remplacer' as const)] as const))
}

/** Le tableau du fichier : une ligne par ligne du fichier, rang conservé. */
const tableauDuFichier = (type: TypeMasse, arb: ArbitrageLu, colonnesFichier: readonly ColonneFichier[]): TableauLu => ({
  entetes: ['id', ...colonnesFichier.map((c) => c.cle)], sansEntetes: false, masquees: new Set(), feuille: `arbitrage_${type}`.slice(0, 64), formulesSansValeur: 0,
  lignes: arb.lignes.map((l) => ({ rang: l.rang, cellules: [l.id ?? '', ...colonnesFichier.map((c) => l.cellules.get(c.cle) ?? null)] as readonly Cellule[] })),
  empreinte: empreinteTexte(JSON.stringify(arb.lignes.map((l) => [l.rang, l.decision, l.id, [...l.cellules]]))),
})

type LigneArbitrage = ArbitrageLu['lignes'][number]

/** La correspondance retenue (`creer`) pour la valeur inconnue d'une cellule, si le droit de créer est offert ; `null` sinon. */
const correspondanceACreer = (ctx: ContexteOutilChat, type: TypeMasse, conv: Conversation, champs: readonly ChampTableau[], c: ColonneFichier, ligne: LigneArbitrage, maintenant: string): CorrespondanceValeur | null => {
  const { deps, utilisateur } = ctx
  const champ = champs.find((x) => x.champ.champ === c.champ)
  if (champ === undefined || champ.champ.parametre === null) return null
  const r = convertirCellule(champ.champ, ligne.cellules.get(c.cle) ?? null, { ...champ.ctx, unite: 'euros', format: 'iso' })
  if (r.genre !== 'inconnue' || r.famille !== 'parametrable' || resoudreValeur(conv, { type, champ: c.champ, brut: r.brut }) !== undefined) return null
  if (conv.correspondances.length >= LIMITES_CHAT.correspondancesConversation) return null
  const creation = creationOfferte(deps, utilisateur, champ.champ.parametre, r.brut, new Set(champ.ctx.parametre.map((p) => p.code)))
  if (!creation.possible) return null
  const nouvelle = nouvelleCorrespondance({
    type, champ: c.champ, brut: r.brut.trim().replaceAll(/\s+/g, ' ').slice(0, 200), famille: r.famille, parametre: champ.champ.parametre, objet: { type, id: null, titre: null },
    proche: null, existantes: champ.ctx.parametre.map((p) => ({ code: p.code, nombre: null })).slice(0, 100), creation,
  }, conv, maintenant)
  const retenue = { ...nouvelle, statut: 'retenue' as const, choix: { genre: 'creer' as const } }
  return CorrespondanceValeur.safeParse(retenue).success ? retenue : null
}

/** `creer_valeur` : la valeur inconnue d'une ligne ainsi décidée devient une correspondance retenue (L2), si le droit de créer est offert. */
const correspondancesDeCreation = (ctx: ContexteOutilChat, type: TypeMasse, champs: readonly ChampTableau[], colonnesFichier: readonly ColonneFichier[], arb: ArbitrageLu, maintenant: string): { readonly conv: Conversation; readonly ajoutees: CorrespondanceValeur[] } => {
  let conv: Conversation = ctx.conversation
  const ajoutees: CorrespondanceValeur[] = []
  for (const ligne of arb.lignes.filter((l) => l.decision === 'creer_valeur')) {
    for (const c of colonnesFichier) {
      const retenue = correspondanceACreer(ctx, type, conv, champs, c, ligne, maintenant)
      if (retenue === null) continue
      ajoutees.push(retenue)
      conv = { ...conv, correspondances: [...conv.correspondances, retenue] }
    }
  }
  return { conv, ajoutees }
}

export const redeposerArbitrage = async (ctx: ContexteOutilChat, entree: EntreePreparerMasseSource, arb: ArbitrageLu, fichier: FichierId): Promise<SortieOutilChat> => {
  const { deps, utilisateur, conversation } = ctx
  const verifie = controler(ctx, entree, arb, fichier)
  if ('sortie' in verifie) return verifie.sortie
  const { origine, type, dejaLue } = verifie.controle
  const maintenant = deps.horloge.maintenant()

  const champs = await champsDuType(deps, utilisateur, type)
  const colonnesFichier = colonnesDuFichier(champs, origine, arb)
  if (colonnesFichier.length === 0) return erreur({ code: 'aucune_colonne_utilisable' })
  const colonnes: CorrespondanceColonne[] = [colonneDe(1, 'id', null), ...colonnesFichier.map((c) => c.colonne)]
  const tableau = tableauDuFichier(type, arb, colonnesFichier)
  const decisions = new Map<number, DecisionArbitrage | null>(arb.lignes.map((l) => [l.rang, l.decision]))
  const { conv, ajoutees } = correspondancesDeCreation(ctx, type, champs, colonnesFichier, arb, maintenant)

  const cl = await classerLignes({ deps, utilisateur, conversation: conv, type, tableau, colonnes, champs, modesSous: modesSousDe(origine, colonnesFichier), reponses: new Map(), decisions })

  const meta = conversation.fichiers.find((f) => f.id === fichier)
  const lecture: LectureTableau = {
    id: IdTableau.parse(dejaLue?.id ?? `TAB-${String(numero(conversation.tableaux.map((t) => t.id)))}`), genre: 'document', fichier, message: null, nom: meta?.nom.slice(0, 120) ?? null, feuille: tableau.feuille,
    type, empreinte: tableau.empreinte, lignes: tableau.lignes.length, methode: 'profils', plan: null, paquets: [], operation: null, arreteeLe: null, profils: [], colonnes, questions: [], depuisArbitrage: true, modele: null, versionPrompt: null,
    creeLe: dejaLue?.creeLe ?? maintenant,
  }
  const ranger = (c: Conversation): Conversation => ({
    ...c,
    correspondances: [...c.correspondances, ...ajoutees.filter((a) => !c.correspondances.some((x) => x.id === a.id))],
    tableaux: c.tableaux.some((t) => t.id === lecture.id) ? c.tableaux.map((t) => (t.id === lecture.id ? lecture : t)) : [...c.tableaux, lecture],
  })
  return proposerSource({
    ctx, lecture, lignesLues: tableau.lignes.length, type, colonnes, utilisees: colonnesFichier.map((c) => c.colonne), cl, mode: 'aucun', decisions: cl.problemesLigne,
    colonnesIncertainesIgnorees: 0, depuisArbitrage: true, ranger,
  })
}
