import {
  AppId, AvisGeneral, Criticite, err, NiveauConformite, NiveauFamille, NoteSurCinq, ok, FamilleRegle, VerdictApplication,
  type Application, type CritereSaisi, type NotationConformite, type Regle, type Result,
} from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { entreesProposition, technologiesDe } from '../requetes/notation.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { appliquerCriteres } from './renseigner-criteres.ts'
import { motifEcriture } from './retenir-notes.ts'
import { retenirUnAxe, type ChoixAxe } from './noter-application.ts'

// Écriture des deux onglets d'adéquation de la fiche application (UX-E19-F02, LLD docs/lld/UX-E19.md § 3.1) : un onglet, une écriture,
// l'avis général obligatoire (D6), la date de mise à jour de l'onglet posée par le code.

type Texte = string | null | undefined
const AVIS_MAX = 2000
const CRITERES_FONCTIONNELS = ['completude', 'satisfaction', 'contournements'] as const satisfies readonly CritereSaisi[]
const CRITERES_TECHNIQUES = ['dette', 'stabilite'] as const satisfies readonly CritereSaisi[]

const texte = (v: Texte): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null)

export type EntreeNoterAdequationFonctionnelle = {
  id: string
  /** Avis général de l'onglet : obligatoire. */
  avis: string
  /** Champ non fourni : inchangé. */
  criticite?: string | undefined
  nombreUtilisateurs?: number | null | undefined
  criteres?: Partial<Record<(typeof CRITERES_FONCTIONNELS)[number], string | null | undefined>> | undefined
  retenue?: ChoixAxe | undefined
}

export type VerdictSaisi = {
  regle: string
  /** `null` retire le verdict de la règle. */
  niveau: string | null
  raison?: Texte
  explication?: Texte
}
export type FamilleSaisie = { famille: string; /** `null` : on suit le calcul. */ niveau: string | null; motif?: Texte }
export type GlobaleSaisie = { /** `null` : on suit le calcul. */ note: number | null; motif?: Texte }

export type EntreeNoterAdequationTechnique = {
  id: string
  /** Obligatoire dès que l'onglet porte autre chose que des verdicts, des niveaux de famille ou la note globale (écrits au clic, sans avis : UX-E19, 18 déc.). */
  avis?: string | undefined
  criteres?: Partial<Record<(typeof CRITERES_TECHNIQUES)[number], string | null | undefined>> | undefined
  verdicts?: readonly VerdictSaisi[] | undefined
  familles?: readonly FamilleSaisie[] | undefined
  globale?: GlobaleSaisie | undefined
  retenue?: ChoixAxe | undefined
}

/** Avis général : de 1 à 2 000 caractères une fois les espaces retirés. */
const controlerAvis = (avis: unknown): Result<string, ErreurCommande> => {
  const texteAvis = typeof avis === 'string' ? avis.trim() : ''
  if (texteAvis === '') return err(validation('avis', 'avis_requis'))
  if (texteAvis.length > AVIS_MAX) return err(validation('avis', 'trop_long'))
  return ok(texteAvis)
}

const controlerCriteres = (criteres: object | undefined, permis: readonly string[]): Result<null, ErreurCommande> => {
  for (const c of Object.keys(criteres ?? {})) if (!permis.includes(c)) return err(validation(`criteres.${c}`, 'champ_non_modifiable'))
  return ok(null)
}

/** Avis posé : un avis de même texte garde sa trace (auteur, date). */
const avisPose = (actuel: Application['avisFonctionnel'], texteAvis: string, par: string, le: string, propose: string | null = null): NonNullable<Application['avisFonctionnel']> =>
  actuel?.texte === texteAvis ? actuel : AvisGeneral.parse({ texte: texteAvis, par, le, origine: propose !== null && propose === texteAvis ? 'assistant' : 'personne' })

type ReglesLues = readonly Pick<Regle, 'id' | 'famille' | 'statut'>[]

/** Verdicts saisis appliqués : une règle connue (active, ou déjà notée), un niveau valide ; un verdict inchangé garde sa trace. */
const appliquerVerdicts = (c: NotationConformite, saisis: readonly VerdictSaisi[], regles: ReglesLues, par: string, le: string): Result<NotationConformite['verdicts'], ErreurCommande> => {
  const parRegle = new Map(c.verdicts.map((v) => [v.regle as string, v]))
  const vus = new Set<string>()
  for (const [i, s] of saisis.entries()) {
    if (vus.has(s.regle)) return err(validation(`verdicts.${i}.regle`, 'regle_en_double'))
    vus.add(s.regle)
    const regle = regles.find((r) => r.id === s.regle)
    const actuel = parRegle.get(s.regle)
    if (regle === undefined || (regle.statut !== 'active' && actuel === undefined)) return err(validation(`verdicts.${i}.regle`, 'regle_inconnue'))
    if (s.niveau === null) {
      if (actuel?.nc != null) return err(validation(`verdicts.${i}.niveau`, 'nc_creee'))
      parRegle.delete(s.regle)
      continue
    }
    if (!NiveauConformite.safeParse(s.niveau).success) return err(validation(`verdicts.${i}.niveau`, 'valeur_invalide'))
    // Raison et explication non envoyées : on garde celles du verdict (la question d'un « à confirmer », l'explication de l'assistant).
    // La raison ne vaut que pour un « non applicable ».
    const raison = s.niveau !== 'non_applicable' ? null : s.raison === undefined ? (actuel?.raison ?? null) : texte(s.raison)
    const explication = s.explication === undefined ? (actuel?.explication ?? null) : texte(s.explication)
    const lu = VerdictApplication.safeParse({
      regle: s.regle, niveau: s.niveau, raison, explication,
      preuve: actuel?.preuve ?? null, appui: actuel?.appui ?? null, nc: s.niveau === 'non_conforme' ? (actuel?.nc ?? null) : null, provenance: 'saisi', par, le,
    })
    if (!lu.success) return err(validation(`verdicts.${i}.${lu.error.issues[0]?.path.join('.') ?? 'niveau'}`, lu.error.issues[0]?.message === 'verdict_incoherent' ? 'verdict_incoherent' : 'valeur_invalide'))
    if (actuel?.nc != null && lu.data.nc === null) return err(validation(`verdicts.${i}.niveau`, 'nc_creee'))
    const identique = actuel !== undefined && actuel.niveau === lu.data.niveau && actuel.raison === lu.data.raison && actuel.explication === lu.data.explication
    parRegle.set(s.regle, identique ? actuel : lu.data)
  }
  return ok([...parRegle.values()].toSorted((a, b) => a.regle.localeCompare(b.regle)))
}

/** Niveaux de famille saisis (`null` : on suit le calcul) ; un niveau inchangé garde sa trace. */
const appliquerFamilles = (c: NotationConformite, saisies: readonly FamilleSaisie[], par: string, le: string): Result<NotationConformite['familles'], ErreurCommande> => {
  const parFamille = new Map(c.familles.map((f) => [f.famille as string, f]))
  const vues = new Set<string>()
  for (const [i, s] of saisies.entries()) {
    if (!FamilleRegle.safeParse(s.famille).success) return err(validation(`familles.${i}.famille`, 'famille_inconnue'))
    if (vues.has(s.famille)) return err(validation(`familles.${i}.famille`, 'famille_en_double'))
    vues.add(s.famille)
    if (s.niveau === null) {
      parFamille.delete(s.famille)
      continue
    }
    const lu = NiveauFamille.safeParse({ famille: s.famille, niveau: s.niveau, motif: texte(s.motif), par, le })
    if (!lu.success) return err(validation(`familles.${i}.${lu.error.issues[0]?.path[0]?.toString() ?? 'niveau'}`, 'valeur_invalide'))
    const actuel = parFamille.get(s.famille)
    parFamille.set(s.famille, actuel?.niveau === lu.data.niveau && actuel.motif === lu.data.motif ? actuel : lu.data)
  }
  return ok(FamilleRegle.options.flatMap((f) => parFamille.get(f) ?? []))
}

const appliquerGlobale = (c: NotationConformite, saisie: GlobaleSaisie, par: string, le: string): Result<NotationConformite['globale'], ErreurCommande> => {
  if (saisie.note === null) return ok(null)
  if (!NoteSurCinq.safeParse(saisie.note).success) return err(validation('globale.note', 'valeur_invalide'))
  const motif = texte(saisie.motif)
  if (motif !== null && motif.length > 1000) return err(validation('globale.motif', 'trop_long'))
  const actuelle = c.globale
  return ok(actuelle?.note === saisie.note && actuelle.motif === motif ? actuelle : { note: saisie.note, motif, provenance: 'saisi', par, le })
}

type Onglet = 'fonctionnelle' | 'technique'

/**
 * Écriture commune d'un onglet : l'avis est exigé, l'application est écrite **une seule fois**, un refus n'écrit rien. La note proposée se
 * calcule sur ce qui est envoyé (critères, verdicts, niveaux), avec la cascade de l'architecture quand elle est renseignée.
 */
const noterOnglet = async (
  deps: DepsEcriture, onglet: Onglet, id: string, avisBrut: string | undefined, retenue: ChoixAxe | undefined,
  appliquer: (app: Application, regles: ReglesLues, par: string, le: string) => Result<Application, ErreurCommande>,
): Promise<Result<Application, ErreurCommande>> => {
  const action = onglet === 'fonctionnelle' ? 'noterAdequationFonctionnelle' : 'noterAdequationTechnique'
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return acces
  const par = acces.valeur.id
  if (!AppId.safeParse(id).success) return err(validation('id', 'id_invalide'))
  // Sans avis envoyé (écriture d'un verdict au clic) : l'avis en place est conservé tel quel.
  const avis = avisBrut === undefined ? ok(null) : controlerAvis(avisBrut)
  if (!avis.ok) return avis
  const axe = onglet === 'fonctionnelle' ? 'adequation' : 'sante'
  return enEcriture(async () => {
    const lu = await charger(deps.depot, id, 'application')
    if (!lu.ok) return lu
    const avant = lu.valeur
    const le = deps.horloge.aujourdhui()
    const regles = (await deps.depot.lister('regle')).filter((o): o is Regle => o.type === 'regle')
    const modifiee = appliquer(avant, regles, par, le)
    if (!modifiee.ok) return modifiee
    let app = modifiee.valeur
    const motifs: string[] = []
    if (retenue !== undefined) {
      const technologies = await technologiesDe(app, async (i) => { const r = await deps.depot.lire(i); return r.ok ? r.valeur : undefined })
      const entrees = entreesProposition(app, technologies, le, regles)
      const r = retenirUnAxe(axe, retenue, avant, entrees, par, le)
      if (!r.ok) return r
      if (r.valeur !== null) {
        app = { ...app, ...r.valeur.champs }
        if (r.valeur.motif !== null) motifs.push(r.valeur.motif)
      }
    }
    const propose = avant.propositionsNotation?.avis?.[onglet === 'fonctionnelle' ? 'fonctionnel' : 'technique'] ?? null
    if (avis.valeur !== null) {
      const pose = avisPose(onglet === 'fonctionnelle' ? avant.avisFonctionnel : avant.avisTechnique, avis.valeur, par, le, propose)
      app = onglet === 'fonctionnelle' ? { ...app, avisFonctionnel: pose } : { ...app, avisTechnique: pose }
    }
    // Rien de changé (avis compris) : rien d'écrit, la date de l'onglet ne bouge pas.
    if (JSON.stringify(app) === JSON.stringify(avant)) return ok(avant)
    app = onglet === 'fonctionnelle' ? { ...app, revueFonctionnelLe: le, confirmationFonctionnelle: null } : { ...app, revueTechniqueLe: le, confirmationTechnique: null }
    const ecrit = await enregistrer(deps, app, par, noteAction(action, { motif: motifEcriture(motifs) }))
    return ecrit.ok ? ok(ecrit.valeur as Application) : ecrit
  })
}

export type Appliquer = (app: Application, regles: ReglesLues, par: string, le: string) => Result<Application, ErreurCommande>
export type SaisieFonctionnelle = Omit<EntreeNoterAdequationFonctionnelle, 'id' | 'avis' | 'retenue'>
export type SaisieTechnique = Omit<EntreeNoterAdequationTechnique, 'id' | 'avis' | 'retenue'>

/** Ce que saisit l'onglet fonctionnel, contrôlé, sous forme d'une transformation de l'application (partagée avec l'aperçu, qui n'écrit rien). */
export const transformationFonctionnelle = (entree: SaisieFonctionnelle): Result<Appliquer, ErreurCommande> => {
  const criticite = entree.criticite === undefined ? undefined : Criticite.safeParse(entree.criticite)
  if (criticite?.success === false) return err(validation('criticite', 'valeur_invalide'))
  const permis = controlerCriteres(entree.criteres, CRITERES_FONCTIONNELS)
  if (!permis.ok) return permis
  return ok((app, _regles, par, le) => {
    const base: Application = criticite === undefined || criticite.data === app.criticite ? app : { ...app, criticite: criticite.data }
    return appliquerCriteres(base, { criteres: entree.criteres, nombreUtilisateurs: entree.nombreUtilisateurs }, par, le)
  })
}

/** Ce que saisit l'onglet technique, contrôlé, sous forme d'une transformation de l'application (partagée avec l'aperçu). */
export const transformationTechnique = (entree: SaisieTechnique): Result<Appliquer, ErreurCommande> => {
  const permis = controlerCriteres(entree.criteres, CRITERES_TECHNIQUES)
  if (!permis.ok) return permis
  return ok((app, regles, par, le) => {
    const criteres = appliquerCriteres(app, { criteres: entree.criteres }, par, le)
    if (!criteres.ok) return criteres
    let conformite = criteres.valeur.conformite
    if (entree.verdicts !== undefined) {
      const verdicts = appliquerVerdicts(conformite, entree.verdicts, regles, par, le)
      if (!verdicts.ok) return verdicts
      conformite = { ...conformite, verdicts: verdicts.valeur }
    }
    if (entree.familles !== undefined) {
      const familles = appliquerFamilles(conformite, entree.familles, par, le)
      if (!familles.ok) return familles
      conformite = { ...conformite, familles: familles.valeur }
    }
    if (entree.globale !== undefined) {
      const globale = appliquerGlobale(conformite, entree.globale, par, le)
      if (!globale.ok) return globale
      conformite = { ...conformite, globale: globale.valeur }
    }
    return ok({ ...criteres.valeur, conformite })
  })
}

/** Onglet « Adéquation fonctionnelle » : criticité et poids, trois critères, retenue de l'axe adéquation, avis général. */
export const noterAdequationFonctionnelle =
  (deps: DepsEcriture) =>
  async (entree: EntreeNoterAdequationFonctionnelle): Promise<Result<Application, ErreurCommande>> => {
    const t = transformationFonctionnelle(entree)
    return t.ok ? noterOnglet(deps, 'fonctionnelle', entree.id, entree.avis, entree.retenue, t.valeur) : t
  }

/** Onglet « Adéquation technique » : dette et stabilité, verdicts par règle, niveaux de famille, note globale, retenue de l'axe santé, avis. */
export const noterAdequationTechnique =
  (deps: DepsEcriture) =>
  async (entree: EntreeNoterAdequationTechnique): Promise<Result<Application, ErreurCommande>> => {
    // L'avis ne peut manquer que si seule la conformité à l'architecture est écrite : critères et retenue exigent l'avis de l'onglet.
    if (entree.avis === undefined && (entree.criteres !== undefined || entree.retenue !== undefined)) return err(validation('avis', 'avis_requis'))
    // Un niveau de famille ou une note globale forcés exigent leur raison à l'écriture (décision du 18 déc.) ; « on suit le calcul » (null) n'en a pas. L'aperçu, lui, ne l'exige pas.
    for (const [i, f] of (entree.familles ?? []).entries()) if (f.niveau !== null && texte(f.motif) === null) return err(validation(`familles.${i}.motif`, 'motif_requis'))
    if (entree.globale?.note != null && texte(entree.globale.motif) === null) return err(validation('globale.motif', 'motif_requis'))
    const t = transformationTechnique(entree)
    return t.ok ? noterOnglet(deps, 'technique', entree.id, entree.avis, entree.retenue, t.valeur) : t
  }
