import { champSaisie, type ChangementNormalise, type LigneSaisie, type ObjetCree, type ObjetPropose, type SignalSaisie, type TypeSaisie, type ValeurAffichee } from '@cadre/domaine'
import type { DepsExtensions } from '../../extensions.ts'
import type { DepotObjets } from '../../ports/depot-objets.ts'
import { estRef, LONGS, lireVisible, REFERENCES, STATUT_POSE, decrireType, type Verification } from '../creation.ts'
import { afficher } from '../modification/planifier.ts'

/**
 * La carte de création (UX-E13-L2, RG-CRE-03, 05) : ce que le code montre avant le « oui », typé comme la carte de modification (avant toujours
 * `vide`). Titre, lignes demandées (avec leur note de lecture), compléments, puis valeurs posées par le code ; liens avec leurs titres **visibles** ; alertes et informations
 * calculées, jamais bloquantes. Aucun texte : des codes et des paramètres.
 */

const MAX = 10
const VIDE: ValeurAffichee = { genre: 'vide' }
const coupe = (t: string, n: number): string => (t.length > n ? t.slice(0, n) : t)

type Brut = ObjetPropose['champs'][string]

const elements = (v: readonly (string | { regle: string; action: string })[]): string[] => v.map((x) => (typeof x === 'string' ? x : `${x.regle} (${x.action})`).slice(0, 200)).slice(0, 50)

/** Valeur montrée d'un champ **non catalogué** (liste blanche de création seule) : typée d'après la valeur et la description du champ. */
const afficherLibre = (nom: string, brut: Brut, choix: boolean): ValeurAffichee => {
  if (brut === null || brut === '') return VIDE
  if (Array.isArray(brut)) return brut.length === 0 ? VIDE : { genre: 'liste', elements: elements(brut) }
  if (typeof brut === 'number') return { genre: 'nombre', nombre: brut }
  if (typeof brut === 'boolean') return { genre: 'code', code: String(brut) }
  if (choix) return { genre: 'code', code: coupe(brut, 60) }
  return LONGS.has(nom) ? { genre: 'texte_long', extrait: coupe(brut, 300), longueur: brut.length } : { genre: 'texte', texte: coupe(brut, 500) }
}

const ligne = (champ: string, apres: ValeurAffichee, derive = false, note: SignalSaisie | null = null): LigneSaisie => ({ champ, avant: VIDE, apres, derive, note, appui: null })

export type EntreeCarte = {
  readonly deps: DepsExtensions & { readonly depot: DepotObjets }
  readonly utilisateur: string
  readonly fondee: boolean
  readonly fichiersConnus: ReadonlySet<string>
  /** Objets avec leurs champs **normalisés**, sans compléments. */
  readonly objets: readonly ObjetPropose[]
  readonly complements: ReadonlyMap<string, readonly ChangementNormalise[]>
  /** Résultat de `verifierProposition` : titres, doublons probables (visibles) et objets à valider. */
  readonly verification: Extract<Verification, { ok: true }>
  /** Informations déjà calculées par objet (défauts du contexte, rapprochements, valeurs créées). */
  readonly infos: ReadonlyMap<string, readonly SignalSaisie[]>
  /** Notes de ligne par objet puis par champ : ce que le code a fait de la valeur dite (lu comme, nouveau portefeuille, à votre choix). */
  readonly notes: ReadonlyMap<string, ReadonlyMap<string, SignalSaisie>>
  /** Libellé d'un portefeuille (le code à défaut), pour dire l'objet qui porte déjà le titre. */
  readonly libellePortefeuille: (code: string) => string
  /** Alerte et information de plafond de P1, par objet (initiative avec priorité p1 en complément). */
  readonly plafonds: ReadonlyMap<string, { readonly alerte: SignalSaisie | null; readonly info: SignalSaisie | null }>
}

/** L'objet visible qui porte déjà le titre : son identifiant, son statut et, s'il en a un, son portefeuille (libellé). */
const titreExistant = async (e: EntreeCarte, id: string): Promise<SignalSaisie> => {
  const lu = await lireVisible(e.deps, id)
  const portefeuille = lu !== undefined && 'portefeuille' in lu && typeof lu.portefeuille === 'string' ? e.libellePortefeuille(lu.portefeuille).slice(0, 200) : null
  const parametres = { id: id.slice(0, 40), statut: lu?.statut ?? '' }
  return portefeuille === null ? { code: 'titre_existant_sans_portefeuille', parametres } : { code: 'titre_existant', parametres: { ...parametres, portefeuille } }
}

/** Lignes de la carte d'un objet : titre, champs dits, compléments, puis ce que le code pose (statut, porteur, pièces jointes). */
const lignesObjet = (e: EntreeCarte, obj: ObjetPropose, references: readonly string[], notes: ReadonlyMap<string, SignalSaisie>): LigneSaisie[] => {
  const decrits = new Map(decrireType(obj.type).map((c) => [c.nom, c]))
  const lignes: LigneSaisie[] = []
  if (typeof obj.champs['titre'] === 'string') lignes.push(ligne('titre', { genre: 'texte', texte: coupe(obj.champs['titre'], 500) }))
  for (const [nom, brut] of Object.entries(obj.champs)) {
    if (nom === 'titre' || references.includes(nom)) continue
    const catalogue = champSaisie(obj.type as TypeSaisie, nom)
    lignes.push(ligne(nom, catalogue === undefined ? afficherLibre(nom, brut, decrits.get(nom)?.choix !== undefined) : afficher(catalogue, brut), false, notes.get(nom) ?? null))
  }
  for (const c of e.complements.get(obj.cle) ?? []) {
    const catalogue = champSaisie(obj.type as TypeSaisie, c.champ)
    if (catalogue !== undefined) lignes.push(ligne(c.champ, afficher(catalogue, c.valeur), false, notes.get(c.champ) ?? null))
  }
  const statut = obj.type === 'application' && obj.champs['statut'] === 'cible' ? 'cible' : STATUT_POSE[obj.type]
  // Posé par la commande de création (RG-CRE-03) : le statut, et le porteur d'une initiative (la commande le prend à l'utilisateur quand il n'est pas dit).
  // Ni créateur ni étiquette : l'écran n'en montre pas ; l'auteur est dans l'historique de la fiche.
  lignes.push(ligne('statut', { genre: 'code', code: statut }, true))
  if (obj.type === 'initiative' && (obj.champs['porteur'] === undefined || obj.champs['porteur'] === null || obj.champs['porteur'] === '')) lignes.push(ligne('porteur', { genre: 'texte', texte: coupe(e.utilisateur, 500) }, true))
  if (obj.fichiers.length > 0) lignes.push(ligne('pieces_jointes', { genre: 'liste', elements: obj.fichiers.map((f) => f.slice(0, 200)) }, true))
  return lignes
}

/** Liens de la carte d'un objet : références des champs et liens déclarés, avec le titre de la cible (30 au plus). */
const liensObjet = async (e: EntreeCarte, obj: ObjetPropose, references: readonly string[]): Promise<ObjetCree['liens']> => {
  const cibles: { type: string; cible: string }[] = [
    ...references.flatMap((c) => {
      const v = obj.champs[c]
      return (Array.isArray(v) ? v : [v]).filter((x): x is string => typeof x === 'string').map((cible) => ({ type: c, cible }))
    }),
    ...obj.liens.map((l) => ({ type: l.type, cible: l.cible })),
  ]
  return Promise.all(cibles.slice(0, 30).map(async (l) => ({
    type: l.type.slice(0, 40), cible: l.cible.slice(0, 40),
    titre: estRef(l.cible) ? (e.verification.titres.get(l.cible.slice(1)) ?? null) : ((await lireVisible(e.deps, l.cible))?.titre.slice(0, 500) ?? null),
  })))
}

/** Alertes et infos de la carte d'un objet. */
const signauxObjet = async (e: EntreeCarte, obj: ObjetPropose): Promise<{ readonly alertes: SignalSaisie[]; readonly infos: SignalSaisie[] }> => {
  const alertes: SignalSaisie[] = []
  const infos: SignalSaisie[] = []
  for (const a of e.verification.avertissements.get(obj.cle) ?? []) {
    if (a.code === 'titre_existant') alertes.push(await titreExistant(e, a.detail ?? ''))
    else if (a.code === 'objet_a_valider') infos.push({ code: 'objet_a_valider', parametres: {} })
  }
  const plafond = e.plafonds.get(obj.cle)
  if (plafond?.alerte != null) alertes.push(plafond.alerte)
  if (plafond?.info != null) infos.push(plafond.info)
  if (e.fondee) alertes.push({ code: 'fondee_sur_donnees', parametres: {} })
  for (const f of obj.fichiers) if (!e.fichiersConnus.has(f)) alertes.push({ code: 'fichier_indisponible', parametres: { fichier: f.slice(0, 30) } })
  infos.push(...(e.infos.get(obj.cle) ?? []), { code: 'identifiant_a_la_creation', parametres: {} })
  if (alertes.length > 0) infos.push({ code: 'alerte_non_bloquante_creation', parametres: {} })
  infos.push({ code: 'autres_champs_vides', parametres: {} })
  return { alertes, infos }
}

const carteObjet = async (e: EntreeCarte, obj: ObjetPropose): Promise<ObjetCree> => {
  const references = Object.keys(REFERENCES[obj.type])
  const lignes = lignesObjet(e, obj, references, e.notes.get(obj.cle) ?? new Map<string, SignalSaisie>())
  const liens = await liensObjet(e, obj, references)
  const { alertes, infos } = await signauxObjet(e, obj)
  return {
    cle: obj.cle, type: obj.type, titre: coupe(e.verification.titres.get(obj.cle) ?? obj.cle, 500), lignes: lignes.slice(0, 40), liens,
    alertes: alertes.slice(0, MAX), infos: infos.slice(0, MAX),
  }
}

export const objetsCrees = async (e: EntreeCarte): Promise<ObjetCree[]> => Promise.all(e.objets.map((obj) => carteObjet(e, obj)))
