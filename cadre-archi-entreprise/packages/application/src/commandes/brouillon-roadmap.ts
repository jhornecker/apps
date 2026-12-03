import { chargerDependances } from '../requetes/dependances.ts'
import { figerSelection, parametresCoherents, selectionDeParametres } from '../requetes/parametres-brouillon.ts'
import type { DepsCompositions } from '../requetes/compositions.ts'
import { annulerDernierGeste, baseDe, empreintePlacements, appliquerGestes, BrouillonRoadmap, ecartDe, memeCompositionParametres, ParametresVueRoadmap, PARAMETRES_VUE_ROADMAP_PAR_DEFAUT, parametresDe, ecartNul, err, IniId, ok, prochainGroupe, retablirGeste, Trimestre, type EcartBrouillon, type GesteBrouillon, type PostitBrouillon, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { DepotBrouillonRoadmap } from '../ports/depot-brouillon-roadmap.ts'
import { autoriser, type DepsSecurite } from '../securite/autoriser.ts'
import type { Horloge } from '../ports/horloge.ts'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { enEcriture } from './verrou.ts'

export type DepsBrouillonRoadmap = DepsSecurite & { horloge: Horloge; brouillonRoadmap?: DepotBrouillonRoadmap | undefined }
export type DepsEditionBrouillon = DepsBrouillonRoadmap & Pick<DepsEcriture, 'depot'>

export const depotBrouillonRoadmap = (deps: DepsBrouillonRoadmap): Result<DepotBrouillonRoadmap, ErreurCommande> =>
  deps.brouillonRoadmap === undefined ? err(validation('brouillonRoadmap', 'depot_absent')) : ok(deps.brouillonRoadmap)

const Entree = z.strictObject({ nom: z.string().trim().min(1).max(200), base: ParametresVueRoadmap.partial().optional() })

/**
 * Ouvre le brouillon de roadmap (architecte). Un seul à la fois, pour tout le monde : s'il existe déjà, refus `brouillon_existant`.
 * `base` (UX-E03-F07) : les paramètres de la vue affichée au clic sur « Brouillon », figés dans le brouillon (défauts pour ce qui manque ;
 * sans composition ni sélection, la sélection du moment est figée).
 */
export const creerBrouillonRoadmap =
  (deps: DepsBrouillonRoadmap & DepsCompositions) =>
  async (entree: { nom: string; base?: z.input<ReturnType<typeof ParametresVueRoadmap.partial>> | undefined }): Promise<Result<BrouillonRoadmap, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerBrouillonRoadmap')
    if (!acces.ok) return acces
    const depot = depotBrouillonRoadmap(deps)
    if (!depot.ok) return depot
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    return enEcriture(async () => {
      if ((await depot.valeur.lire()) !== undefined) return err(validation('brouillon', 'brouillon_existant'))
      const maintenant = deps.horloge.maintenant()
      const complet = ParametresVueRoadmap.safeParse({ ...PARAMETRES_VUE_ROADMAP_PAR_DEFAUT, ...lu.data.base })
      if (!complet.success) return err(validation(`base.${complet.error.issues[0]?.path.join('.') ?? ''}`, 'valeur_invalide'))
      const coherent = parametresCoherents(complet.data)
      if (!coherent.ok) return coherent
      const base = await figerSelection(deps, coherent.valeur)
      if (!base.ok) return base
      const selection = await selectionDeParametres(deps, base.valeur)
      if (!selection.ok) return selection
      const vigueur = await chargerDependances(deps, selection.valeur)
      if (!vigueur.ok) return vigueur
      const b = BrouillonRoadmap.parse({ nom: lu.data.nom, base: base.valeur, empreinteVigueur: empreintePlacements(vigueur.valeur.placements), creePar: acces.valeur.id, creeLe: maintenant, modifieLe: maintenant, version: 1, ecarts: [], journal: [], curseur: 0, postits: [] })
      const ecrit = await depot.valeur.ecrire(b, 0)
      return ecrit.ok ? ok(ecrit.valeur) : err(validation('brouillon', ecrit.erreur.code))
    })
  }

/** Jette le brouillon (architecte) : la version courante reste dans l'historique. Sans brouillon : introuvable. */
export const jeterBrouillonRoadmap =
  (deps: DepsBrouillonRoadmap) =>
  async (): Promise<Result<{ jete: true }, ErreurCommande>> => {
    const acces = autoriser(deps, 'jeterBrouillonRoadmap')
    if (!acces.ok) return acces
    const depot = depotBrouillonRoadmap(deps)
    if (!depot.ok) return depot
    return enEcriture(async () => {
      if ((await depot.valeur.lire()) === undefined) return err({ code: 'objet_introuvable', id: 'brouillon-roadmap' })
      await depot.valeur.supprimer()
      return ok({ jete: true as const })
    })
  }

/** Lit le brouillon courant (tout rôle reconnu) ; `null` si aucun. */
export const lireBrouillonRoadmap =
  (deps: DepsBrouillonRoadmap) =>
  async (): Promise<Result<BrouillonRoadmap | null, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireBrouillonRoadmap')
    if (!acces.ok) return acces
    const depot = depotBrouillonRoadmap(deps)
    if (!depot.ok) return depot
    return ok((await depot.valeur.lire()) ?? null)
  }

// --- Édition (UX-E02-F02 et F03) ---

type Contexte = { readonly date: string; readonly auteur: string; readonly brouillon: BrouillonRoadmap }

/** Lit le brouillon, applique le changement, l'écrit avec sa version suivante. Sans brouillon : introuvable. Architecte seulement. */
const modifierBrouillon = (
  deps: DepsEditionBrouillon,
  action: 'modifierEcartBrouillon' | 'retirerEcartBrouillon' | 'annulerGesteBrouillon' | 'retablirGesteBrouillon' | 'reinitialiserBrouillon' | 'poserPostit' | 'modifierPostit' | 'supprimerPostit' | 'modifierParametresBrouillon',
  changer: (c: Contexte) => Result<BrouillonRoadmap | null, ErreurCommande> | Promise<Result<BrouillonRoadmap | null, ErreurCommande>>,
): Promise<Result<BrouillonRoadmap, ErreurCommande>> => {
  const acces = autoriser(deps, action)
  if (!acces.ok) return Promise.resolve(acces)
  const depot = depotBrouillonRoadmap(deps)
  if (!depot.ok) return Promise.resolve(depot)
  return enEcriture(async () => {
    const b = await depot.valeur.lire()
    if (b === undefined) return err({ code: 'objet_introuvable', id: 'brouillon-roadmap' })
    const date = deps.horloge.maintenant()
    const nouveau = await changer({ date, auteur: acces.valeur.id, brouillon: b })
    if (!nouveau.ok) return nouveau
    if (nouveau.valeur === null) return ok(b)
    const valide = BrouillonRoadmap.safeParse({ ...nouveau.valeur, version: b.version + 1 })
    if (!valide.success) return err(validation(valide.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const ecrit = await depot.valeur.ecrire(valide.data, b.version)
    return ecrit.ok ? ok(ecrit.valeur) : err(validation('brouillon', ecrit.erreur.code))
  })
}

const EntreeEcart = z.strictObject({
  initiative: IniId,
  debut: Trimestre.nullable().optional(),
  fin: Trimestre.nullable().optional(),
  annulee: z.boolean().optional(),
})
export type EntreeModifierEcartBrouillon = z.input<typeof EntreeEcart>

/**
 * Un geste sur une initiative : déplacer / redimensionner (`debut`, `fin`), ou l'annuler (`annulee`). Un champ absent garde sa valeur ;
 * `null` revient à la roadmap en vigueur pour cette date. Rien n'est écrit dans le référentiel. L'initiative doit exister.
 */
export const modifierEcartBrouillon =
  (deps: DepsEditionBrouillon) =>
  async (entree: EntreeModifierEcartBrouillon): Promise<Result<BrouillonRoadmap, ErreurCommande>> => {
    const lu = EntreeEcart.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const e = lu.data
    return modifierBrouillon(deps, 'modifierEcartBrouillon', async (c) => {
      const lue = await deps.depot.lire(e.initiative)
      if (!lue.ok || lue.valeur.type !== 'initiative') return err({ code: 'objet_introuvable', id: e.initiative })
      const avant = ecartDe(c.brouillon, e.initiative)
      const apresBrut: EcartBrouillon = {
        initiative: e.initiative,
        debut: e.debut === undefined ? (avant?.debut ?? null) : e.debut,
        fin: e.fin === undefined ? (avant?.fin ?? null) : e.fin,
        annulee: e.annulee ?? avant?.annulee ?? false,
      }
      if (apresBrut.debut !== null && apresBrut.fin !== null && apresBrut.fin < apresBrut.debut) return err(validation('fin', 'avant_le_debut'))
      const apres = ecartNul(apresBrut) ? null : apresBrut
      const geste: GesteBrouillon = { type: 'ecart', groupe: null, initiative: e.initiative, avant, apres, date: c.date, auteur: c.auteur }
      return ok(appliquerGestes(c.brouillon, [geste]))
    })
  }

/** Annule les écarts d'une initiative (« Annuler » sur sa ligne) : un geste, défaisable. Sans écart : rien à faire. */
export const retirerEcartBrouillon =
  (deps: DepsEditionBrouillon) =>
  async (entree: { initiative: string }): Promise<Result<BrouillonRoadmap, ErreurCommande>> => {
    const id = IniId.safeParse(entree.initiative)
    if (!id.success) return err(validation('initiative', 'id_invalide'))
    return modifierBrouillon(deps, 'retirerEcartBrouillon', (c) =>
      ok(appliquerGestes(c.brouillon, [{ type: 'ecart', groupe: null, initiative: id.data, avant: ecartDe(c.brouillon, id.data), apres: null, date: c.date, auteur: c.auteur }])))
  }

/** Défait le dernier acte (Ctrl+Z). Rien à défaire : refus `rien_a_annuler`. */
export const annulerGesteBrouillon =
  (deps: DepsEditionBrouillon) =>
  async (): Promise<Result<BrouillonRoadmap, ErreurCommande>> =>
    modifierBrouillon(deps, 'annulerGesteBrouillon', (c) => {
      const r = annulerDernierGeste(c.brouillon, c.date)
      return r === null ? err(validation('journal', 'rien_a_annuler')) : ok(r)
    })

/** Rétablit le dernier acte défait (Ctrl+Maj+Z). */
export const retablirGesteBrouillon =
  (deps: DepsEditionBrouillon) =>
  async (): Promise<Result<BrouillonRoadmap, ErreurCommande>> =>
    modifierBrouillon(deps, 'retablirGesteBrouillon', (c) => {
      const r = retablirGeste(c.brouillon, c.date)
      return r === null ? err(validation('journal', 'rien_a_retablir')) : ok(r)
    })

/** Revient à la roadmap en vigueur : tous les écarts sont retirés, en un seul acte défaisable. Les post-it restent. */
export const reinitialiserBrouillon =
  (deps: DepsEditionBrouillon) =>
  async (): Promise<Result<BrouillonRoadmap, ErreurCommande>> =>
    modifierBrouillon(deps, 'reinitialiserBrouillon', (c) => {
      const groupe = prochainGroupe(c.brouillon)
      return ok(appliquerGestes(c.brouillon, c.brouillon.ecarts.map((e): GesteBrouillon => ({ type: 'ecart', groupe, initiative: e.initiative, avant: e, apres: null, date: c.date, auteur: c.auteur }))))
    })

const prochainIdPostit = (b: BrouillonRoadmap): string => {
  const max = Math.max(0, ...b.postits.map((p) => Number(p.id.slice(3))), ...b.journal.flatMap((g) => (g.type === 'postit' ? [Number(g.id.slice(3))] : [])))
  return `PI-${String(max + 1).padStart(3, '0')}`
}

const Position = z.number().int().min(0).max(100000)
const EntreePoserPostit = z.strictObject({ texte: z.string().trim().min(1).max(2000), initiative: IniId.optional(), x: Position.optional(), y: Position.optional() })
export type EntreePoserPostit = z.input<typeof EntreePoserPostit>

/**
 * Pose un post-it sur la roadmap (position `x`, `y` libre) ou sur une initiative. Le texte est du texte brut (jamais interprété) ;
 * l'auteur et la date viennent du serveur. Il suit le brouillon.
 */
export const poserPostit =
  (deps: DepsEditionBrouillon) =>
  async (entree: EntreePoserPostit): Promise<Result<BrouillonRoadmap, ErreurCommande>> => {
    const lu = EntreePoserPostit.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const e = lu.data
    return modifierBrouillon(deps, 'poserPostit', async (c) => {
      if (e.initiative !== undefined) {
        const lue = await deps.depot.lire(e.initiative)
        if (!lue.ok || lue.valeur.type !== 'initiative') return err({ code: 'objet_introuvable', id: e.initiative })
      }
      const id = prochainIdPostit(c.brouillon)
      const apres: PostitBrouillon = { id, initiative: e.initiative ?? null, texte: e.texte, x: e.x ?? null, y: e.y ?? null, auteur: c.auteur, date: c.date }
      return ok(appliquerGestes(c.brouillon, [{ type: 'postit', groupe: null, id, avant: null, apres, date: c.date, auteur: c.auteur }]))
    })
  }

const EntreeModifierPostit = z.strictObject({ id: z.string().regex(/^PI-\d{3,}$/), texte: z.string().trim().min(1).max(2000).optional(), x: Position.optional(), y: Position.optional() })

/** Modifie le texte ou la position d'un post-it (un geste défaisable). */
export const modifierPostit =
  (deps: DepsEditionBrouillon) =>
  async (entree: z.input<typeof EntreeModifierPostit>): Promise<Result<BrouillonRoadmap, ErreurCommande>> => {
    const lu = EntreeModifierPostit.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const e = lu.data
    return modifierBrouillon(deps, 'modifierPostit', (c) => {
      const avant = c.brouillon.postits.find((p) => p.id === e.id)
      if (avant === undefined) return err({ code: 'objet_introuvable', id: e.id })
      const apres: PostitBrouillon = { ...avant, texte: e.texte ?? avant.texte, x: e.x ?? avant.x, y: e.y ?? avant.y }
      return ok(appliquerGestes(c.brouillon, [{ type: 'postit', groupe: null, id: e.id, avant, apres, date: c.date, auteur: c.auteur }]))
    })
  }

/** Supprime un post-it (défaisable). */
export const supprimerPostit =
  (deps: DepsEditionBrouillon) =>
  async (entree: { id: string }): Promise<Result<BrouillonRoadmap, ErreurCommande>> =>
    modifierBrouillon(deps, 'supprimerPostit', (c) => {
      const avant = c.brouillon.postits.find((p) => p.id === entree.id)
      if (avant === undefined) return err({ code: 'objet_introuvable', id: entree.id })
      return ok(appliquerGestes(c.brouillon, [{ type: 'postit', groupe: null, id: entree.id, avant, apres: null, date: c.date, auteur: c.auteur }]))
    })

const EntreeParametres = z.strictObject({ parametres: ParametresVueRoadmap.partial(), confirmer: z.boolean().optional() })

/**
 * Change les paramètres courants du brouillon (UX-E03-F07) : la composition ou les scénarios sur lesquels portent les gestes, et les
 * paramètres de la vue. La base figée ne change jamais. Changer de composition ou de scénario repart de la roadmap du nouveau choix : si
 * des gestes existent, refus `gestes_perdus` tant que `confirmer` n'est pas vrai ; confirmé, ils sont retirés en un seul acte défaisable.
 */
export const modifierParametresBrouillon =
  (deps: DepsEditionBrouillon & DepsCompositions) =>
  async (entree: z.input<typeof EntreeParametres>): Promise<Result<BrouillonRoadmap, ErreurCommande>> => {
    const lu = EntreeParametres.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const { parametres: demandes, confirmer } = lu.data
    return modifierBrouillon(deps, 'modifierParametresBrouillon', async (c) => {
      const courant = parametresDe(c.brouillon)
      let suivant: ParametresVueRoadmap = { ...courant }
      for (const [cle, v] of Object.entries(demandes)) if (v !== undefined) suivant = { ...suivant, [cle]: v }
      // Choisir une composition efface la sélection explicite, et inversement.
      if (demandes.composition != null && demandes.selection === undefined) suivant = { ...suivant, selection: [] }
      if (demandes.selection !== undefined && demandes.selection.length > 0 && demandes.composition === undefined) suivant = { ...suivant, composition: null }
      const coherent = parametresCoherents(suivant)
      if (!coherent.ok) return coherent
      const base = baseDe(c.brouillon)
      const resolue = await selectionDeParametres(deps, suivant)
      if (!resolue.ok) return resolue
      const change = !memeCompositionParametres(courant, suivant)
      if (change && c.brouillon.ecarts.length > 0 && confirmer !== true) return err(validation('confirmer', 'gestes_perdus'))
      let r: BrouillonRoadmap = { ...c.brouillon, base, parametres: suivant, modifieLe: c.date }
      if (change && r.ecarts.length > 0) {
        const groupe = prochainGroupe(r)
        r = appliquerGestes(r, r.ecarts.map((e): GesteBrouillon => ({ type: 'ecart', groupe, initiative: e.initiative, avant: e, apres: null, date: c.date, auteur: c.auteur })))
      }
      return ok(r)
    })
  }
