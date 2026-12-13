import {
  CATALOGUE_SAISIE, champMassable, CHAMPS_SOURCE_MAX, err, ok, typeDepuisId, TypeMasse, TypeSaisie,
  type ChampSaisie, type CorrespondanceColonne, type FormatDate, type ProfilColonne, type RaisonColonne, type Result, type UniteMontant,
} from '@cadre/domaine'
import { appeler, ouvreDegrade, type DepsAssistant } from '../../commandes/appel-assistant.ts'
import type { Utilisateur } from '../../ports/identite.ts'
import type { DepsChat } from '../deps.ts'
import { LIMITES_CHAT } from '../limites.ts'
import { decrireModele, lireParametre, visibiliteModele, type DescriptionChampModele } from '../modele/decrire-modele.ts'
import type { TableauLu } from './lire-tableau.ts'
import { contexteLisibilite, partLisible, type ChampsCandidats } from './profiler.ts'
import { EntreeColonnesSource, SortieColonnesSource } from './schemas.ts'
import { enteteAccordee } from './entete-champ.ts'
import { motifCellule, nombreDepuisTexte, texteDe, uniteEntete } from './texte.ts'
import { porteSonUnite, type ContexteConversion } from './valeurs.ts'
import { statutsDuType } from '../contexte-page.ts'

/**
 * Choix des colonnes (UX-E13-L5, § 5 « Type » et « Vérifier la correspondance ») : le **modèle propose** (étape A : en-têtes et profils seulement), le **code décide** (chaque
 * proposition est vérifiée ; il n'ajoute jamais un champ que le modèle n'a pas proposé, et ne lui fait jamais confiance pour l'état d'une colonne). Un modèle qui se trompe
 * produit au pire une colonne refusée ou une question de plus, jamais une valeur fausse enregistrée.
 */

/** Un champ que l'utilisateur peut mettre à jour depuis un tableau, avec ce qu'il faut pour lire ses valeurs. */
export type ChampTableau = { readonly champ: ChampSaisie; readonly libelle: string; readonly description: DescriptionChampModele; readonly ctx: ContexteConversion }

/** Les champs du catalogue **visibles** pour l'utilisateur et massables (le titre en est exclu : une mise à jour ne renomme pas). */
export const champsDuType = async (deps: DepsChat, utilisateur: Utilisateur, type: TypeMasse): Promise<readonly ChampTableau[]> => {
  const visibilite = visibiliteModele(deps, utilisateur)
  const decrit = await decrireModele({ ...deps, visibilite }, { niveau: 'type', type: TypeSaisie.parse(type) })
  const descriptions = new Map((decrit.types[0]?.modifiable ?? []).map((d) => [d.champ, d]))
  const parametres = { portefeuilles: await lireParametre({ ...deps, visibilite }, 'portefeuilles'), origines: await lireParametre({ ...deps, visibilite }, 'origines') }
  const statuts = statutsDuType(type)
  return CATALOGUE_SAISIE[TypeSaisie.parse(type)]
    .filter((c) => visibilite.champVisible(TypeSaisie.parse(type), c) && champMassable(c).length > 0 && c.genre !== 'reference')
    .flatMap((champ) => {
      const description = descriptions.get(champ.champ)
      return description === undefined ? [] : [{ champ, libelle: description.libelle, description, ctx: contexteLisibilite(champ.parametre === null ? [] : parametres[champ.parametre], statuts) }]
    })
}

export const candidatsDe = (champs: readonly ChampTableau[]): ChampsCandidats => champs.map((c) => ({ champ: c.champ, ctx: c.ctx }))

// --- Type des lignes -----------------------------------------------------------------------------------------------------------

export type TypeDetecte =
  | { readonly genre: 'sur'; readonly type: TypeMasse; readonly colonneId: number | null }
  | { readonly genre: 'a_confirmer'; readonly type: TypeMasse; readonly colonneId: number }
  | { readonly genre: 'refus'; readonly code: 'types_melanges' | 'type_inconnu' }

/** La colonne d'identifiants : celle dont 80 % des cellules remplies portent un identifiant de Cadre (le motif, jamais le nom de la colonne). */
export const colonneIdentifiant = (profils: readonly ProfilColonne[]): number | null =>
  profils.filter((p) => p.motif === 'identifiant' && !p.masquee && p.remplies > 0).sort((a, b) => b.remplies - a.remplies)[0]?.rang ?? null

/**
 * Le type des lignes : celui que l'utilisateur a dit, sinon le préfixe d'identifiant **majoritaire** (au moins 95 % : sûr ; plusieurs types : refus `types_melanges` ; une
 * majorité plus faible : `a_confirmer`, une question oui ou non). Sans identifiant ni type dit : `type_inconnu`.
 */
export const detecterType = (tableau: TableauLu, profils: readonly ProfilColonne[], dit: TypeMasse | undefined): TypeDetecte => {
  const colonneId = colonneIdentifiant(profils)
  const comptes = new Map<string, number>()
  let remplies = 0
  if (colonneId !== null) {
    for (const l of tableau.lignes) {
      const t = texteDe(l.cellules[colonneId - 1] ?? null)
      if (t === '') continue
      remplies++
      const type = typeDepuisId(t)
      comptes.set(type ?? '?', (comptes.get(type ?? '?') ?? 0) + 1)
    }
  }
  const classes = [...comptes].filter(([t]) => TypeMasse.safeParse(t).success).sort((a, b) => b[1] - a[1])
  const [premier, n] = classes[0] ?? [undefined, 0]
  if (dit !== undefined) return { genre: 'sur', type: dit, colonneId }
  if (colonneId === null || premier === undefined || remplies === 0) return { genre: 'refus', code: 'type_inconnu' }
  const type = TypeMasse.parse(premier)
  if (n / remplies >= 0.95) return { genre: 'sur', type, colonneId }
  if (classes.filter(([, k]) => k / remplies >= 0.1).length >= 2) return { genre: 'refus', code: 'types_melanges' }
  return n / remplies >= 0.5 ? { genre: 'a_confirmer', type, colonneId } : { genre: 'refus', code: 'type_inconnu' }
}

// --- Étape A : le modèle propose ---------------------------------------------------------------------------------------------

export type PropositionColonnes = { readonly colonnes: SortieColonnesSource['colonnes']; readonly modele: string; readonly versionPrompt: string }

const ligneChamp = (c: ChampTableau): string => JSON.stringify({
  champ: c.champ.champ, libelle: c.libelle, genre: c.champ.genre,
  ...(c.description.unite === null ? {} : { unite: c.description.unite }),
  ...(c.description.valeurs === null ? {} : { valeurs: c.description.valeurs.slice(0, 20).map((v) => v.code) }),
})

const CONSIGNE = [
  'Associe chaque colonne du bloc colonnes (rang, en-tête, profil : aucune cellule) au champ de Cadre qu\'elle met à jour, parmi ceux du bloc champs.',
  'role : `identifiant` (la colonne des identifiants d\'objets), `titre` (le nom de l\'objet), `champ` (avec `champ` = une clé du bloc champs, mot pour mot) ou `ignoree` (colonne sans champ correspondant : noms de personnes, coût par personne, commentaires, totaux).',
  'Une colonne dont tu n\'es pas sûr est `ignoree` : n\'en force jamais une. Un champ ne sert qu\'une fois.',
  'Réponds uniquement par un objet JSON conforme au schéma fourni (une entrée par colonne du bloc colonnes), sans texte autour.',
].join('\n')

/**
 * Étape A (§ 4) : **un** appel par source, niveau `analyse`. Le modèle reçoit trois blocs délimités : la consigne (écrite par le code), les champs permis (dérivés du catalogue,
 * aucune valeur d'objet) et les colonnes (en-tête tronqué et profil : des comptes, un genre, un motif). **Aucune cellule**, aucune colonne masquée ni sensible, aucune colonne
 * sans cellule remplie ; les colonnes non utilisées ne sont jamais relues après cet appel. L'entrée est validée par `EntreeColonnesSource` avant de partir.
 */
export const analyserColonnes = async (
  deps: DepsChat, utilisateur: Utilisateur, entree: { readonly objet: string; readonly type: TypeMasse; readonly profils: readonly ProfilColonne[]; readonly champs: readonly ChampTableau[] },
): Promise<Result<PropositionColonnes, { code: string }>> => {
  if (deps.assistant?.actif !== true) return err({ code: 'assistant_inactif' })
  const envoyees = entree.profils.filter((p) => !p.masquee && !p.sensible && p.remplies > 0).slice(0, LIMITES_CHAT.entetesEnvoyes)
  if (envoyees.length === 0) return ok({ colonnes: [], modele: '', versionPrompt: '' })
  const valide = EntreeColonnesSource.safeParse({
    type: entree.type,
    colonnes: envoyees.map((p) => ({ rang: p.rang, entete: p.entete, genre: p.genre, remplies: p.remplies, distinctes: p.distinctes, motif: p.motif, chiffresMedian: p.chiffresMedian, longueurMediane: p.longueurMediane })),
    champsPermis: entree.champs.map((c) => c.champ.champ).slice(0, 60),
  })
  if (!valide.success) return err({ code: 'entree_invalide' })
  const e = valide.data
  const permis = new Set(e.champsPermis)
  const r = await appeler(deps as DepsAssistant, utilisateur.id, {
    usage: 'colonnes_source', objet: entree.objet,
    donnees: [
      { nom: 'consigne', contenu: CONSIGNE },
      { nom: 'champs', contenu: entree.champs.filter((c) => permis.has(c.champ.champ)).map(ligneChamp).join('\n') },
      { nom: 'colonnes', contenu: e.colonnes.map((c) => JSON.stringify(c)).join('\n') },
    ],
  }, SortieColonnesSource)
  if (!r.ok) {
    if (ouvreDegrade(r.erreur)) return err({ code: 'assistant_indisponible' })
    return err({ code: r.erreur.code === 'assistant_erreur' ? 'assistant_erreur' : 'sortie_invalide' })
  }
  return ok({ colonnes: r.valeur.sortie.colonnes, modele: r.valeur.reponse.modele.slice(0, 120), versionPrompt: r.valeur.reponse.versionPrompt.slice(0, 20) })
}

// --- Vérification par le code ------------------------------------------------------------------------------------------------

/** Réponse déjà donnée à la question d'une colonne (clé choisie), ou rien. */
/** Réponses déjà données, par rang de colonne puis par code de question (une colonne peut avoir deux questions : l'en-tête, puis l'unité). */
export type ReponsesColonnes = ReadonlyMap<number, ReadonlyMap<string, string>>

export type ColonneVerifiee = {
  readonly correspondance: CorrespondanceColonne
  /** La colonne est douteuse (même si la réponse est déjà donnée) : elle compte dans le seuil. */
  readonly douteuse: boolean
  /** Cellule qui motive la question (date ambiguë) : donnée de l'utilisateur, 120 caractères. */
  readonly brut: string | null
}

const refusee = (p: ProfilColonne, raison: RaisonColonne): ColonneVerifiee => ({
  correspondance: { rang: p.rang, entete: p.entete, role: 'ignoree', champ: null, etat: 'refusee', raison, unite: null, format: null }, douteuse: false, brut: null,
})

const NATURE = /\b(capex|opex)\b/i
const SOURCE = /\b(interne|externe|regie|forfait)\b/i
export const sousEnveloppeDeEntete = (entete: string): { nature: 'capex' | 'opex'; source: 'interne' | 'externe' } | undefined => {
  const t = entete.normalize('NFD').replaceAll(/\p{Diacritic}/gu, '')
  const n = NATURE.exec(t)?.[1]?.toLowerCase()
  const s = SOURCE.exec(t)?.[1]?.toLowerCase()
  if (n === undefined || s === undefined) return undefined
  return { nature: n === 'opex' ? 'opex' : 'capex', source: s === 'externe' || s === 'forfait' ? 'externe' : 'interne' }
}

/** Sens de l'unité d'une colonne de montants : dite par l'en-tête, par les cellules (texte qui porte son unité, entiers d'au moins 1 000), sinon `null` (question). */
const decideUnite = (entete: string, cellules: readonly unknown[]): { unite: UniteMontant | null; contradictoire: boolean } => {
  const dite = uniteEntete(entete)
  const nombres = cellules.flatMap((c) => (typeof c === 'number' ? [c] : typeof c === 'string' ? nombreDepuisTexte(c.trim()) ?? [] : [])).map(Math.abs).sort((a, b) => a - b)
  const mediane = nombres[Math.floor(nombres.length / 2)] ?? 0
  const texte = cellules.filter((c): c is string => typeof c === 'string' && c.trim() !== '')
  if (dite === 'milliers_euros') return { unite: mediane >= 100_000 ? null : dite, contradictoire: mediane >= 100_000 }
  if (dite === 'millions_euros') return { unite: mediane >= 10_000 ? null : dite, contradictoire: mediane >= 10_000 }
  if (dite === 'euros') return { unite: 'euros', contradictoire: false }
  if (texte.length > 0 && texte.every((c) => porteSonUnite(c))) return { unite: 'euros', contradictoire: false }
  if (nombres.length > 0 && nombres.every((n) => Number.isInteger(n) && n >= 1000)) return { unite: 'euros', contradictoire: false }
  return { unite: null, contradictoire: false }
}

/** Format des dates écrites `jj/mm/aaaa` : tranché par une cellule dont le jour passe 12 ; `ambigu` avec la première cellule indécidable sinon. */
const decideFormat = (cellules: readonly unknown[]): { format: FormatDate | null; ambigu: string | null } => {
  let jourPremier = false
  let moisPremier = false
  let premiereAmbigue: string | null = null
  let textes = 0
  for (const c of cellules) {
    if (typeof c !== 'string') continue
    const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(c.trim())
    if (m === null) continue
    textes++
    const [x, y] = [Number(m[1]), Number(m[2])]
    if (x > 12) jourPremier = true
    else if (y > 12) moisPremier = true
    else premiereAmbigue ??= c.trim().slice(0, 120)
  }
  if (textes === 0) return { format: 'iso', ambigu: null }
  if (jourPremier && !moisPremier) return { format: 'jour_mois', ambigu: null }
  if (moisPremier && !jourPremier) return { format: 'mois_jour', ambigu: null }
  return { format: null, ambigu: premiereAmbigue ?? '' }
}

const GENRES_MONTANT: ReadonlySet<string> = new Set(['montant', 'run', 'sous_enveloppes'])
const GENRES_DATE: ReadonlySet<string> = new Set(['date', 'trimestre'])
const GENRES_LISTE: ReadonlySet<string> = new Set(['code', 'code_parametre', 'statut'])

export type EntreeVerification = {
  readonly tableau: TableauLu
  readonly profils: readonly ProfilColonne[]
  readonly champs: readonly ChampTableau[]
  /** Ce que le modèle propose, par rang de colonne (absent : `ignoree`). */
  readonly propose: ReadonlyMap<number, SortieColonnesSource['colonnes'][number]>
  readonly reponses: ReponsesColonnes
  /** Champs nommés par l'utilisateur (clés du catalogue) : ils seuls sont permis ; vide : tous. */
  readonly demandes: ReadonlySet<string>
}

export type ResultatVerification = { readonly colonnes: readonly ColonneVerifiee[]; readonly douteuses: number; readonly ignoreesParExces: number }

type CelluleLue = TableauLu['lignes'][number]['cellules'][number]
type Suivi = { readonly idCode: number | null; readonly parCle: ReadonlyMap<string, ChampTableau>; readonly pris: Set<string>; titrePris: boolean }

const colonneIdentifiante = (p: ProfilColonne): ColonneVerifiee => ({ correspondance: { rang: p.rang, entete: p.entete, role: 'identifiant', champ: null, etat: 'sure', raison: null, unite: null, format: null }, douteuse: false, brut: null })

/** Un seul titre, fait de texte : le nom que le code compare à ceux des objets visibles. */
const verifierTitre = (s: Suivi, p: ProfilColonne, cellules: readonly CelluleLue[]): ColonneVerifiee => {
  const textes = cellules.filter((c) => texteDe(c) !== '')
  if (s.titrePris) return refusee(p, 'champ_en_double')
  if (textes.length === 0 || textes.filter((c) => typeof c === 'string' && nombreDepuisTexte(c) === undefined && motifCellule(c) === null).length / textes.length < 0.8) return refusee(p, 'valeurs_illisibles')
  s.titrePris = true
  return { correspondance: { rang: p.rang, entete: p.entete, role: 'titre', champ: null, etat: 'sure', raison: null, unite: null, format: null }, douteuse: false, brut: null }
}

type Decision = { readonly unite: UniteMontant | null; readonly format: FormatDate | null; readonly attente: RaisonColonne | null; readonly motif: string | null; readonly refus: boolean; readonly douteuse: boolean }
const AUCUNE: Decision = { unite: null, format: null, attente: null, motif: null, refus: false, douteuse: false }

const deciderMontant = (p: ProfilColonne, champ: ChampTableau, remplies: readonly CelluleLue[], reponses: ReadonlyMap<string, string> | undefined): Decision => {
  if (!GENRES_MONTANT.has(champ.champ.genre)) return AUCUNE
  const d = decideUnite(p.entete, remplies)
  if (d.unite !== null) return { ...AUCUNE, unite: d.unite }
  const r = reponses?.get('unite_contradictoire')
  if (r === 'euros' || r === 'milliers_euros' || r === 'millions_euros') return { ...AUCUNE, unite: r, douteuse: true }
  if (r === 'ne_pas_utiliser') return { ...AUCUNE, refus: true, douteuse: true }
  return { ...AUCUNE, attente: 'unite_contradictoire', douteuse: true }
}

const deciderDate = (champ: ChampTableau, remplies: readonly CelluleLue[], reponses: ReadonlyMap<string, string> | undefined): Decision => {
  if (!GENRES_DATE.has(champ.champ.genre)) return AUCUNE
  const d = decideFormat(remplies)
  if (d.format !== null) return { ...AUCUNE, format: d.format }
  const r = reponses?.get('jour_mois_indecidable')
  if (r === 'jour_mois' || r === 'mois_jour') return { ...AUCUNE, format: r, douteuse: true }
  if (r === 'ne_pas_utiliser') return { ...AUCUNE, refus: true, douteuse: true }
  return { ...AUCUNE, attente: 'jour_mois_indecidable', motif: d.ambigu === '' ? null : d.ambigu, douteuse: true }
}

const deciderSousEnveloppes = (champ: ChampTableau, reponses: ReadonlyMap<string, string> | undefined): Decision => {
  if (champ.champ.genre !== 'sous_enveloppes') return AUCUNE
  const r = reponses?.get('sous_enveloppes_a_preciser')
  if (r === 'ne_pas_utiliser') return { ...AUCUNE, refus: true, douteuse: true }
  return { ...AUCUNE, attente: r === 'ajouter' || r === 'remplacer' ? null : 'sous_enveloppes_a_preciser', douteuse: true }
}

const fusionner = (a: Decision, b: Decision): Decision => ({
  unite: a.unite ?? b.unite, format: a.format ?? b.format, attente: b.attente ?? a.attente, motif: b.motif ?? a.motif, refus: a.refus || b.refus, douteuse: a.douteuse || b.douteuse,
})

/** Unité, format de date, sous-enveloppes : décidés par l'en-tête et les cellules, sinon une question. */
const deciderChamp = (p: ProfilColonne, champ: ChampTableau, remplies: readonly CelluleLue[], reponses: ReadonlyMap<string, string> | undefined): Decision =>
  [deciderDate(champ, remplies, reponses), deciderSousEnveloppes(champ, reponses)].reduce((acc, d) => fusionner(acc, d), deciderMontant(p, champ, remplies, reponses))

type Entete = { readonly fin: ColonneVerifiee } | { readonly fin?: undefined; readonly douteuse: boolean }

/** L'en-tête dit-il ce champ ? Le modèle propose, le code contrôle (un en-tête sans mot commun avec le champ, ou trop court, est une question oui ou non). */
const verifierEntete = (e: EntreeVerification, p: ProfilColonne, cle: string, champ: ChampTableau, reponses: ReadonlyMap<string, string> | undefined): Entete => {
  const courte = p.entete.replaceAll(/[^\p{L}\p{N}]/gu, '').length < 3 && !(e.tableau.sansEntetes && e.demandes.size > 0)
  const accordee = e.demandes.has(cle) || (!courte && enteteAccordee(p.entete, cle, champ.libelle, champ.champ.genre))
  if (accordee) return { douteuse: false }
  const rE = reponses?.get('entete_incertain')
  if (rE === 'non') return { fin: refusee(p, 'sans_champ') }
  if (rE === 'oui') return { douteuse: true }
  return { fin: { correspondance: { rang: p.rang, entete: p.entete, role: 'champ', champ: cle, etat: 'incertaine', raison: 'entete_incertain', unite: null, format: null }, douteuse: true, brut: null } }
}

/** Un champ du catalogue permis, pas déjà pris, lisible et (pour les sous-enveloppes) nommé par l'en-tête : sinon la raison du refus. */
const refusDeChamp = (e: EntreeVerification, s: Suivi, p: ProfilColonne, cle: string | null, remplies: readonly CelluleLue[]): { champ: ChampTableau; cle: string } | RaisonColonne => {
  const champ = cle === null ? undefined : s.parCle.get(cle)
  if (cle === null || champ === undefined || (e.demandes.size > 0 && !e.demandes.has(cle))) return 'champ_inconnu'
  if (s.pris.has(cle)) return 'champ_en_double'
  if (s.pris.size >= CHAMPS_SOURCE_MAX) return 'trop_de_champs'
  // Lisibilité sur **toutes** les cellules : 80 % (liste : 50 %, le reste devient des valeurs inconnues).
  if (partLisible(champ.champ, remplies, champ.ctx) < (GENRES_LISTE.has(champ.champ.genre) ? 50 : 80)) return 'valeurs_illisibles'
  // Sous-enveloppes : la nature et la source se lisent dans l'en-tête, jamais ailleurs (« Capex interne »).
  if (champ.champ.genre === 'sous_enveloppes' && sousEnveloppeDeEntete(p.entete) === undefined) return 'champ_inconnu'
  return { champ, cle }
}

const verifierChamp = (e: EntreeVerification, s: Suivi, p: ProfilColonne, cle: string | null, cellules: readonly CelluleLue[]): ColonneVerifiee => {
  const remplies = cellules.filter((c) => texteDe(c) !== '')
  const choix = refusDeChamp(e, s, p, cle, remplies)
  if (typeof choix === 'string') return refusee(p, choix)
  s.pris.add(choix.cle)
  const reponses = e.reponses.get(p.rang)
  const entete = verifierEntete(e, p, choix.cle, choix.champ, reponses)
  if (entete.fin !== undefined) return entete.fin
  const d = deciderChamp(p, choix.champ, remplies, reponses)
  if (d.refus) return refusee(p, 'sans_champ')
  return { correspondance: finaliser(p, choix.champ, d.attente, d.unite, d.format), douteuse: entete.douteuse || d.douteuse, brut: d.motif }
}

const verifierColonne = (e: EntreeVerification, s: Suivi, p: ProfilColonne): ColonneVerifiee => {
  if (p.masquee) return refusee(p, 'colonne_masquee')
  if (p.sensible) return refusee(p, 'colonne_sensible')
  if (p.rang === s.idCode) return colonneIdentifiante(p)
  const brut = e.propose.get(p.rang)
  if (brut === undefined || brut.role === 'ignoree' || brut.role === 'identifiant') return refusee(p, brut?.role === 'identifiant' ? 'valeurs_illisibles' : 'sans_champ')
  const cellules = e.tableau.lignes.map((l) => l.cellules[p.rang - 1] ?? null)
  if (brut.role === 'titre') return verifierTitre(s, p, cellules)
  return verifierChamp(e, s, p, brut.champ, cellules)
}

/**
 * Vérifie, colonne par colonne, ce que le modèle propose (§ 5). Une colonne masquée ou sensible n'est jamais utilisée ; un champ hors catalogue, en double ou de trop est refusé ;
 * un champ dont les cellules sont trop souvent illisibles est refusé ; l'identifiant n'est celui du modèle que si le code le reconnaît à son motif. Les colonnes douteuses (unité
 * contradictoire, jour et mois indécidables, sous-enveloppes, en-tête incertain) sont comptées : au-delà de `SEUIL_PROBLEMES_CHAT`, aucune question n'est posée, elles sont non utilisées.
 */
export const verifierColonnes = (e: EntreeVerification): ResultatVerification => {
  const suivi: Suivi = { idCode: colonneIdentifiant(e.profils), parCle: new Map(e.champs.map((c) => [c.champ.champ, c])), pris: new Set(), titrePris: false }
  const sortie = e.profils.map((p) => verifierColonne(e, suivi, p))
  const douteuses = sortie.filter((c) => c.douteuse).length
  if (douteuses > LIMITES_CHAT.problemesChat) {
    const ignorees = sortie.map((c): ColonneVerifiee => (c.douteuse ? { correspondance: { ...c.correspondance, role: 'ignoree', champ: null, etat: 'refusee', raison: 'trop_de_colonnes_douteuses', unite: null, format: null }, douteuse: false, brut: null } : c))
    return { colonnes: ignorees, douteuses, ignoreesParExces: douteuses }
  }
  return { colonnes: sortie, douteuses, ignoreesParExces: 0 }
}

/** État d'une colonne à champ : `sure`, ou `incertaine` tant qu'une question de `raison` attend sa réponse (les refus « ne pas utiliser » et « non » sont traités avant). */
const finaliser = (p: ProfilColonne, champ: ChampTableau, raison: RaisonColonne | null, unite: UniteMontant | null, format: FormatDate | null): CorrespondanceColonne => {
  const base = { rang: p.rang, entete: p.entete, role: 'champ' as const, champ: champ.champ.champ, unite, format }
  return raison === null ? { ...base, etat: 'sure', raison: null } : { ...base, etat: 'incertaine', raison }
}
