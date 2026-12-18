import { z } from 'zod'
import { err, ok, type Result } from './result.ts'
import type { ErreurMetier } from './erreur.ts'
import { AppId, TecId } from './id.ts'
import { DateIso } from './temps.ts'
import type { Lien } from './liens.ts'
import {
  CategorieTechnologie, CycleTechnologie, DatesVersion, EtatRattachement, etatRattachement, MAX_VERSIONS_TECHNOLOGIE, PositionTechnologie, ProduitEndoflife, SourceVersion, StatutTechnologie,
  VersionTechnologie, type Technologie,
} from './objets/technologie.ts'
import { NiveauFinDeSupport } from './notation-champs.ts'
import { ajouterMois, niveauFinDeSupport, type FinDeSupportApplication, type SignalRevue } from './notation.ts'

// Référentiel des technologies (UX-E10-F04 ; LLD docs/lld/UX-E10-F04.md). Fonctions pures : la date du jour est un paramètre.

/** Référence d'une version dans un signal ou une fin de support : `TEC-001:22`. */
export const refVersion = (technologie: string, cycle: string): string => `${technologie}:${cycle}`

/** Fin de support retenue d'une version (RG-TEC-03, LLD N4-7) : la date de fin des correctifs de sécurité, nulle « sans calendrier » ou fin atteinte sans date. */
export const finRetenue = (v: Pick<DatesVersion, 'finSecurite' | 'sansCalendrier' | 'finAtteinte'>): string | null => (v.sansCalendrier || v.finAtteinte ? null : v.finSecurite)

/** Fin atteinte sans date (source `eol: true`, LLD N5-5) : hors support, jamais « sans calendrier ». */
export const finAtteinteSansDate = (v: Pick<DatesVersion, 'sansCalendrier' | 'finAtteinte'>): boolean => v.finAtteinte && !v.sansCalendrier

/** Niveau de fin de support d'une version : hors support si la fin est atteinte sans date, sinon d'après la date retenue ; nul sans date. */
export const niveauVersion = (v: Pick<DatesVersion, 'finSecurite' | 'sansCalendrier' | 'finAtteinte'>, aujourdhui: string): NiveauFinDeSupport | null => {
  if (finAtteinteSansDate(v)) return 'hors_support'
  const fin = finRetenue(v)
  return fin === null ? null : niveauFinDeSupport(fin, aujourdhui)
}

/**
 * Fin atteinte **à la date du jour**, calculée à la lecture (jamais lue telle que stockée) : fin atteinte sans date, ou date de fin retenue (RG-TEC-03) dépassée.
 * C'est la règle du niveau : vrai exactement quand `niveauVersion` vaut `hors_support`. Le drapeau stocké `finAtteinte` ne dit que « atteinte, date inconnue ».
 */
export const finAtteinteALaDate = (v: Pick<DatesVersion, 'finSecurite' | 'sansCalendrier' | 'finAtteinte'>, aujourdhui: string): boolean => niveauVersion(v, aujourdhui) === 'hors_support'

type AvecLiens = { readonly liens: readonly Lien[] }
export type VersionUtilisee = { readonly technologie: Technologie; readonly version: VersionTechnologie }

/** Versions citées par les liens `utilise` d'une application (une version absente du catalogue est ignorée). */
export const versionsUtilisees = (app: AvecLiens, technologies: readonly Technologie[]): VersionUtilisee[] => {
  const sortie: VersionUtilisee[] = []
  for (const lien of app.liens) {
    if (lien.type !== 'utilise') continue
    const technologie = technologies.find((t) => t.id === lien.cible)
    if (technologie === undefined) continue
    for (const cycle of lien.versions) {
      const version = technologie.versions.find((v) => v.cycle === cycle)
      if (version !== undefined) sortie.push({ technologie, version })
    }
  }
  return sortie
}

/**
 * Fin de support d'une application (RG-TEC-07) : une version dont la fin est atteinte sans date l'emporte (hors support, `le` nul,
 * `connueLe` = date à laquelle le fait est connu : changement daté, synchronisation, sinon création de la technologie) ; sinon la plus
 * proche des dates retenues ; sinon l'année saisie (31 décembre) ; sinon nulle.
 */
export const finDeSupportApplication = (app: AvecLiens & { readonly finSupport: number | null }, technologies: readonly Technologie[]): FinDeSupportApplication | null => {
  let atteinte: FinDeSupportApplication | null = null
  let plusProche: FinDeSupportApplication | null = null
  for (const { technologie, version } of versionsUtilisees(app, technologies)) {
    const ref = refVersion(technologie.id, version.cycle)
    if (finAtteinteSansDate(version)) {
      const connueLe = version.finModifieeLe ?? version.synchroniseeLe ?? technologie.creeLe
      if (atteinte === null || (atteinte.connueLe !== null && connueLe < atteinte.connueLe)) atteinte = { le: null, atteinte: true, connueLe, ref, source: 'technologie' }
      continue
    }
    const fin = finRetenue(version)
    if (fin !== null && (plusProche === null || plusProche.le === null || fin < plusProche.le)) plusProche = { le: fin, atteinte: false, connueLe: null, ref, source: 'technologie' }
  }
  if (atteinte !== null) return atteinte
  if (plusProche !== null) return plusProche
  return app.finSupport === null ? null : { le: `${String(app.finSupport).padStart(4, '0')}-12-31`, atteinte: false, connueLe: null, ref: null, source: 'repli' }
}

/** Critère « fin de support » (RG-TEC-08) : vide sans fin de support ; hors support si la fin est atteinte sans date. */
export const critereFinDeSupport = (fin: Pick<FinDeSupportApplication, 'le' | 'atteinte'> | null, aujourdhui: string): NiveauFinDeSupport | null => {
  if (fin === null) return null
  if (fin.atteinte) return 'hors_support'
  return fin.le === null ? null : niveauFinDeSupport(fin.le, aujourdhui)
}

/** Signaux `referentiel_techno` d'une application (LLD N4-6) : le changement daté de chaque version utilisée. */
export const signauxReferentielTechno = (app: AvecLiens, technologies: readonly Technologie[]): SignalRevue[] =>
  versionsUtilisees(app, technologies).flatMap(({ technologie, version }) =>
    version.finModifieeLe === null ? [] : [{ motif: 'referentiel_techno' as const, ref: refVersion(technologie.id, version.cycle), le: version.finModifieeLe }])

const finChange = (a: VersionTechnologie, b: VersionTechnologie): boolean =>
  a.finSecurite !== b.finSecurite || a.finSupportActif !== b.finSupportActif || a.sansCalendrier !== b.sansCalendrier || a.finAtteinte !== b.finAtteinte || a.supportActifTermine !== b.supportActifTermine

/**
 * Fait daté du changement de fin (LLD N4-6), posé dans `preparer` : une version **existante** dont la fin de sécurité, la fin du support
 * actif, le « sans calendrier » ou la fin atteinte sans date effectifs changent reçoit `finModifieeLe = jour`. Jamais à la création ; un changement de la seule
 * valeur de la source (version corrigée à la main) ou de la dernière version mineure n'en pose pas.
 */
export const daterChangementsFin = <T extends Technologie>(avant: Technologie | null, apres: T, jour: string): T => {
  if (avant === null) return apres
  let change = false
  const versions = apres.versions.map((v) => {
    const ancienne = avant.versions.find((x) => x.cycle === v.cycle)
    if (ancienne === undefined || !finChange(ancienne, v) || v.finModifieeLe !== ancienne.finModifieeLe) return v
    change = true
    return { ...v, finModifieeLe: jour }
  })
  return change ? { ...apres, versions } : apres
}

const datesDe = (v: DatesVersion): DatesVersion => ({
  sortie: v.sortie, finSupportActif: v.finSupportActif, finSecurite: v.finSecurite, supportEtendu: v.supportEtendu, lts: v.lts, derniereVersion: v.derniereVersion, sansCalendrier: v.sansCalendrier,
  finAtteinte: v.finAtteinte, supportActifTermine: v.supportActifTermine, supportEtenduTermine: v.supportEtenduTermine,
})

const refus = (chemin: string, detail: string): Result<never, ErreurMetier> => err({ code: 'validation', chemin, detail })

/**
 * Dates cohérentes : la sortie avant les fins, la fin du support actif au plus tard à la fin de sécurité ; une fin atteinte sans date
 * exclut une date de fin et le « sans calendrier » ; un support terminé sans date exclut sa date.
 */
export const datesCoherentes = (d: DatesVersion): boolean => {
  if (d.finAtteinte && (d.finSecurite !== null || d.sansCalendrier)) return false
  if ((d.supportActifTermine && d.finSupportActif !== null) || (d.supportEtenduTermine && d.supportEtendu !== null)) return false
  const fins = [d.finSupportActif, d.finSecurite, d.supportEtendu].filter((f): f is string => f !== null)
  const sortie = d.sortie
  if (sortie !== null && fins.some((f) => f < sortie)) return false
  return d.finSupportActif === null || d.finSecurite === null || d.finSupportActif <= d.finSecurite
}

export type SaisieVersion = {
  readonly cycle: string
  /** Vrai : la version suit la source (ajout sans date, ou retour à la source d'une version corrigée). */
  readonly suivreSource?: boolean | undefined
  /** Dates lues à la source pour une version ajoutée avec `suivreSource` (UX-E43 R2) ; `jour` date la lecture. Absentes : version ajoutée sans date. */
  readonly datesSource?: DatesVersion | null | undefined
  readonly jour?: string | undefined
  /** Vrai : c'est un ajout (« + Ajouter une version ») ; une version déjà au catalogue est refusée (`cycle_en_double`) au lieu d'être corrigée en silence. */
  readonly ajout?: boolean | undefined
  readonly dates?: unknown
  readonly motif?: string | null | undefined
}

/**
 * Ajoute ou corrige une version (RG-TEC-02, 04 ; LLD N4-5). Manuelle : dates saisies (non fournies = nulles), motif obligatoire pour
 * corriger une version synchronisée, dont les dates de la source passent dans `valeurSource`. `suivreSource` : nouvelle version sans
 * date (la synchronisation la remplira), ou retour à la source d'une version corrigée (`valeurSource` redevient les dates).
 */
/** Version qui suit la source : `null` si elle la suit déjà (rien à changer). */
const versionQuiSuitLaSource = (tech: Technologie, existante: VersionTechnologie | undefined, saisie: SaisieVersion, cycle: string): Result<VersionTechnologie | null, ErreurMetier> => {
  if (tech.produitEndoflife === null) return refus('suivreSource', 'produit_absent')
  if (existante === undefined) {
    const dates = saisie.datesSource ?? null
    const precedente = versionPrecedente(tech, cycle, dates?.sortie ?? null)
    return ok(VersionTechnologie.parse({
      cycle, source: 'endoflife', ...(dates ?? {}), synchroniseeLe: dates === null ? null : (saisie.jour ?? null),
      position: precedente?.position ?? null, positionAConfirmer: precedente !== null,
    }))
  }
  if (existante.source === 'endoflife') return ok(null)
  return ok({ ...existante, ...(existante.valeurSource ?? {}), source: 'endoflife', motif: null, valeurSource: null, sourceChangeeLe: null })
}

const nombresCycle = (cycle: string): number[] => cycle.split(/[^0-9]+/).filter((x) => x !== '').map(Number)

/** Compare deux cycles composante par composante (« 7.10 » après « 7.2 ») ; les cycles sans chiffre se comparent comme du texte. */
const comparerCycles = (a: string, b: string): number => {
  const x = nombresCycle(a)
  const y = nombresCycle(b)
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0)
    if (d !== 0) return d
  }
  return x.length === 0 && y.length === 0 ? a.localeCompare(b) : 0
}

/**
 * Version précédente positionnée (UX-E43 R3) : la plus récente version **positionnée** du catalogue antérieure au cycle ajouté, d'après la
 * sortie quand les deux en ont une, sinon l'ordre des cycles (comparaison numérique). Nulle sans version précédente positionnée.
 */
export const versionPrecedente = (tech: Pick<Technologie, 'versions'>, cycle: string, sortie: string | null): VersionTechnologie | null => {
  const sortieDe = (v: VersionTechnologie): string | null => v.sortie ?? v.valeurSource?.sortie ?? null
  const anterieures = tech.versions.filter((v) => {
    if (v.position === null || v.cycle === cycle) return false
    const s = sortieDe(v)
    return sortie !== null && s !== null ? s < sortie : comparerCycles(v.cycle, cycle) < 0
  })
  const ordre = (a: VersionTechnologie, b: VersionTechnologie): number => {
    const sa = sortieDe(a)
    const sb = sortieDe(b)
    return sa !== null && sb !== null && sa !== sb ? sb.localeCompare(sa) : comparerCycles(b.cycle, a.cycle)
  }
  return anterieures.toSorted(ordre)[0] ?? null
}

/** Version saisie à la main : dates contrôlées, motif obligatoire pour corriger une version synchronisée (les dates de la source passent dans `valeurSource`). */
const versionSaisieManuellement = (saisie: SaisieVersion, existante: VersionTechnologie | undefined, cycle: string): Result<VersionTechnologie, ErreurMetier> => {
  const dates = DatesVersion.safeParse(saisie.dates ?? {})
  if (!dates.success) return refus(`dates.${dates.error.issues[0]?.path.join('.') ?? ''}`, 'valeur_invalide')
  if (!datesCoherentes(dates.data)) return refus('dates', 'dates_incoherentes')
  const motif = typeof saisie.motif === 'string' && saisie.motif.trim() !== '' ? saisie.motif.trim() : null
  if (motif !== null && motif.length > 500) return refus('motif', 'trop_long')
  if (existante === undefined) return ok(VersionTechnologie.parse({ cycle, ...dates.data, source: 'manuelle', motif }))
  if (existante.source !== 'endoflife') return ok({ ...existante, ...dates.data, motif: motif ?? existante.motif })
  if (motif === null) return refus('motif', 'motif_requis')
  return ok({ ...existante, ...dates.data, source: 'manuelle', motif, valeurSource: datesDe(existante) })
}

/**
 * Ajoute ou corrige une version (RG-TEC-02, 04 ; LLD N4-5). Manuelle : dates saisies (non fournies = nulles), motif obligatoire pour
 * corriger une version synchronisée, dont les dates de la source passent dans `valeurSource`. `suivreSource` : nouvelle version sans
 * date (la synchronisation la remplira), ou retour à la source d'une version corrigée (`valeurSource` redevient les dates).
 */
export const enregistrerVersionDans = (tech: Technologie, saisie: SaisieVersion): Result<Technologie, ErreurMetier> => {
  const cycle = CycleTechnologie.safeParse(saisie.cycle)
  if (!cycle.success) return refus('cycle', 'valeur_invalide')
  const existante = tech.versions.find((v) => v.cycle === cycle.data)
  if (saisie.ajout === true && existante !== undefined) return refus('cycle', 'cycle_en_double')
  const lue = saisie.suivreSource === true ? versionQuiSuitLaSource(tech, existante, saisie, cycle.data) : versionSaisieManuellement(saisie, existante, cycle.data)
  if (!lue.ok) return lue
  const version = lue.valeur
  if (version === null) return ok(tech)
  if (existante === undefined && tech.versions.length >= MAX_VERSIONS_TECHNOLOGIE) return refus('versions', 'catalogue_versions_plein')
  const versions = existante === undefined ? [...tech.versions, version] : tech.versions.map((v) => (v.cycle === version.cycle ? version : v))
  return ok({ ...tech, versions })
}

/** Position d'une version (RG-TEC-05) ; nulle : « non positionnée ». */
export const positionnerVersionDans = (tech: Technologie, cycle: string, position: PositionTechnologie | null): Result<Technologie, ErreurMetier> => {
  if (!tech.versions.some((v) => v.cycle === cycle)) return refus('cycle', 'version_inconnue')
  return ok({ ...tech, versions: tech.versions.map((v) => (v.cycle === cycle ? { ...v, position, positionAConfirmer: false } : v)) })
}

/** « Garder ma correction » (UX-E43 R4) : efface `sourceChangeeLe` d'une version corrigée ; la correction et son motif restent. */
export const garderCorrectionDans = (tech: Technologie, cycle: string): Result<Technologie, ErreurMetier> => {
  const v = tech.versions.find((x) => x.cycle === cycle)
  if (v === undefined) return refus('cycle', 'version_inconnue')
  if (v.sourceChangeeLe === null) return refus('cycle', 'rien_a_garder')
  return ok({ ...tech, versions: tech.versions.map((x) => (x.cycle === cycle ? { ...x, sourceChangeeLe: null } : x)) })
}

/** « Relue » (UX-E43 R6) : date la relecture d'une technologie suivie à la main (choix explicite `manuel` ; ni rattachée, ni « à trancher »). */
export const marquerRelueDans = (tech: Technologie, jour: string): Result<Technologie, ErreurMetier> =>
  tech.produitEndoflife !== null ? refus('id', 'technologie_suivie') : tech.suiviEndoflife !== 'manuel' ? refus('id', 'technologie_non_rattachee') : ok({ ...tech, relueLe: DateIso.parse(jour) })

/** Applications (ID) qui utilisent une version. */
export const applicationsDeVersion = (applications: readonly (AvecLiens & { readonly id: string })[], technologie: string, cycle: string): string[] =>
  applications.filter((a) => a.liens.some((l) => l.type === 'utilise' && l.cible === technologie && l.versions.includes(cycle))).map((a) => a.id)

/** Versions citées par un lien `utilise` et absentes de la technologie visée (refus `version_inconnue`). */
export const versionsInconnues = (lien: Lien, cible: Pick<Technologie, 'versions'>): string[] =>
  lien.type !== 'utilise' ? [] : lien.versions.filter((c) => !cible.versions.some((v) => v.cycle === c))

const normaliser = (texte: string): string =>
  texte.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Produit endoflife.date proposé pour un nom (LLD N4-4) : « Node.js » → `nodejs`, « Windows Server » → `windows-server`. Jamais écrit d'office. */
export const proposerProduit = (nom: string): string | null => {
  const candidat = normaliser(nom).replace(/\.js\b/g, 'js').replace(/[^a-z0-9]+/g, '-').replace(/(?:^-+)|(?:-+$)/g, '')
  return ProduitEndoflife.safeParse(candidat).success ? candidat : null
}

export const CorrespondanceStack = z.strictObject({
  texte: z.string(),
  technologie: TecId,
  titre: z.string(),
  /** Version reconnue dans le texte, `null` si aucune version du catalogue n'y figure. */
  cycle: CycleTechnologie.nullable(),
  dejaLiee: z.boolean(),
})
export type CorrespondanceStack = z.infer<typeof CorrespondanceStack>

const mots = (texte: string): string[] => normaliser(texte).split(/[^a-z0-9.]+/).filter((m) => m !== '')

/**
 * Reprise de la stack en texte libre (F04 Q4, LLD N4-8) : propose, pour chaque texte, les technologies du catalogue dont le nom y figure
 * (mots consécutifs), avec la version reconnue. Une proposition seulement : l'architecte relie à la main.
 */
export const correspondancesStack = (app: AvecLiens & { readonly stack: readonly string[] }, technologies: readonly Technologie[]): CorrespondanceStack[] => {
  const sortie: CorrespondanceStack[] = []
  for (const texte of app.stack) {
    const motsTexte = mots(texte)
    const joint = ` ${motsTexte.join(' ')} `
    for (const t of technologies) {
      const nom = mots(t.titre)
      if (nom.length === 0 || !joint.includes(` ${nom.join(' ')} `)) continue
      const cycle = t.versions.find((v) => motsTexte.includes(v.cycle.toLowerCase()))?.cycle ?? null
      const lien = app.liens.find((l) => l.type === 'utilise' && l.cible === t.id)
      const dejaLiee = lien?.type === 'utilise' && (cycle === null || lien.versions.includes(cycle))
      sortie.push({ texte, technologie: t.id as TecId, titre: t.titre, cycle, dejaLiee })
    }
  }
  return sortie
}

/** Une version proposée par la recherche : `correspond` (cycle qui commence par la version saisie), `coche` (pré-cochée). */
export const VersionRecherchee = z.strictObject({ cycle: CycleTechnologie, correspond: z.boolean(), coche: z.boolean() })
export type VersionRecherchee = z.infer<typeof VersionRecherchee>

/** Technologie trouvée pour la fenêtre d'ajout : toutes ses versions, celles qui répondent à la saisie en tête (`versionInconnue` : aucune ne la porte). */
export const TechnologieRecherchee = z.strictObject({
  technologie: TecId,
  titre: z.string(),
  dejaLiee: z.boolean(),
  versions: z.array(VersionRecherchee),
  /** Une version a été saisie et aucun cycle du référentiel ne la porte : les versions sont rangées de la plus proche à la plus éloignée. */
  versionInconnue: z.boolean(),
})
export type TechnologieRecherchee = z.infer<typeof TechnologieRecherchee>

/** Nombre maximal de technologies rendues par la recherche d'ajout. */
export const MAX_TECHNOLOGIES_RECHERCHEES = 20

/** Saisie découpée : nom (mots avant le premier mot qui commence par un chiffre) et version (le reste, collé). « redis 6.2 » → `redis`, `6.2`. */
export const decouperSaisieTechnologie = (saisie: string): { nom: string; version: string } => {
  const m = mots(saisie)
  const i = m.findIndex((x) => /^\d/.test(x))
  return i < 0 ? { nom: m.join(' '), version: '' } : { nom: m.slice(0, i).join(' '), version: m.slice(i).join('') }
}

const nombres = (cycle: string): number[] => cycle.split(/[^0-9]+/).filter((x) => x !== '').map(Number)

/** Écart entre deux cycles, composante par composante (majeure d'abord) ; les cycles sans chiffre sont les plus éloignés. */
const distanceCycle = (cycle: string, voulu: number[]): number => {
  const n = nombres(cycle)
  if (n.length === 0 || voulu.length === 0) return Number.MAX_SAFE_INTEGER
  return voulu.reduce((somme, v, i) => somme + Math.abs((n[i] ?? 0) - v) * 1000 ** (voulu.length - i - 1), 0)
}

/**
 * Recherche d'ajout ou de changement de version (F04) : « redis 6 » → Redis, versions commençant par 6 en tête ; une seule correspondance est cochée d'avance.
 * Sans correspondance, la version est « inconnue » et les versions sont rangées de la plus proche à la plus éloignée. Une technologie déjà liée garde ses
 * versions actuelles cochées tant que la saisie ne désigne pas une version unique. Le catalogue donné est celui des technologies actives.
 */
export const rechercherTechnologies = (app: AvecLiens, technologies: readonly Technologie[], saisie: string): TechnologieRecherchee[] => {
  const { nom, version } = decouperSaisieTechnologie(saisie)
  const voulu = nombres(version)
  return technologies
    .filter((t) => nom === '' ? version === '' : mots(t.titre).join(' ').includes(nom))
    .toSorted((a, b) => a.titre.localeCompare(b.titre, 'fr'))
    .slice(0, MAX_TECHNOLOGIES_RECHERCHEES)
    .map((t) => {
      const lien = app.liens.find((l) => l.type === 'utilise' && l.cible === t.id)
      const actuelles = lien?.type === 'utilise' ? lien.versions : []
      const cycles = t.versions.map((v) => v.cycle)
      const trouves = version === '' ? [] : cycles.filter((c) => c.toLowerCase().startsWith(version))
      const inconnue = version !== '' && trouves.length === 0
      const ordre = inconnue ? cycles.toSorted((a, b) => distanceCycle(a, voulu) - distanceCycle(b, voulu)) : [...trouves, ...cycles.filter((c) => !trouves.includes(c))]
      const cochees = trouves.length === 1 ? trouves : actuelles
      return {
        technologie: t.id as TecId, titre: t.titre, dejaLiee: lien !== undefined, versionInconnue: inconnue,
        versions: ordre.map((c) => ({ cycle: c, correspond: trouves.includes(c), coche: cochees.includes(c) })),
      }
    })
}

// --- Catalogue (RG-TEC-10) ---

export const LigneCatalogue = z.strictObject({
  technologie: TecId,
  titre: z.string(),
  categorie: CategorieTechnologie,
  statut: StatutTechnologie,
  produitEndoflife: ProduitEndoflife.nullable(),
  /** État de rattachement de la technologie (UX-E10-F15), pour le filtre « non rattachées ». */
  rattachement: EtatRattachement,
  /** Nul : technologie sans version (« Kubernetes managé — »). */
  cycle: CycleTechnologie.nullable(),
  position: PositionTechnologie.nullable(),
  finRetenue: DateIso.nullable(),
  /** Fin atteinte sans date (`eol: true`) : hors support, `finRetenue` nulle. */
  finAtteinte: z.boolean(),
  niveau: NiveauFinDeSupport.nullable(),
  source: SourceVersion.nullable(),
  sansCalendrier: z.boolean(),
  applications: z.number().int().min(0),
})
export type LigneCatalogue = z.infer<typeof LigneCatalogue>

export const CatalogueTechnologies = z.strictObject({
  lignes: z.array(LigneCatalogue),
  /** Technologies actives seulement. */
  compteurs: z.strictObject({
    technologies: z.number().int().min(0),
    versions: z.number().int().min(0),
    parPosition: z.strictObject({ invest: z.number().int(), strategic: z.number().int(), tolerate: z.number().int(), decommission: z.number().int() }),
    nonPositionnees: z.number().int().min(0),
    /** Technologies actives dont au moins une version a une position (« classées »). */
    classees: z.number().int().min(0),
    dates: z.strictObject({ endoflife: z.number().int().min(0), manuelle: z.number().int().min(0) }),
  }),
  /** LLD N4-10 : versions utilisées en fin de support avant `avant` (aujourd'hui + 24 mois), applications touchées. */
  alerte: z.strictObject({ avant: DateIso, versions: z.number().int().min(0), applications: z.number().int().min(0), criticiteHaute: z.number().int().min(0) }),
})
export type CatalogueTechnologies = z.infer<typeof CatalogueTechnologies>

/** Horizon de l'alerte du catalogue : le cran « moins de 2 ans » du critère. */
export const MOIS_ALERTE_CATALOGUE = 24

type AppCatalogue = AvecLiens & { readonly id: string; readonly criticite: string }

type CumulCatalogue = {
  versions: number
  nonPositionnees: number
  classees: number
  readonly parPosition: { invest: number; strategic: number; tolerate: number; decommission: number }
  readonly dates: { endoflife: number; manuelle: number }
  readonly enAlerte: Set<string>
  readonly appsEnAlerte: Set<string>
}

/** Lignes et compteurs d'une technologie : une ligne par version (ou une ligne sans version). */
const ajouterTechnologie = (t: Technologie, applications: readonly AppCatalogue[], aujourdhui: string, avant: string, lignes: LigneCatalogue[], cumul: CumulCatalogue): void => {
  const base = { technologie: t.id, titre: t.titre, categorie: t.categorie, statut: t.statut, produitEndoflife: t.produitEndoflife, rattachement: etatRattachement(t) }
  if (t.statut === 'active' && t.versions.some((v) => v.position !== null)) cumul.classees += 1
  if (t.versions.length === 0) lignes.push({ ...base, cycle: null, position: null, finRetenue: null, finAtteinte: false, niveau: null, source: null, sansCalendrier: false, applications: 0 })
  for (const v of t.versions) {
    const apps = applicationsDeVersion(applications, t.id, v.cycle)
    const fin = finRetenue(v)
    const atteinte = finAtteinteSansDate(v)
    lignes.push({ ...base, cycle: v.cycle, position: v.position, finRetenue: fin, finAtteinte: atteinte, niveau: niveauVersion(v, aujourdhui), source: v.source, sansCalendrier: v.sansCalendrier, applications: apps.length })
    if ((atteinte || (fin !== null && fin < avant)) && apps.length > 0) {
      cumul.enAlerte.add(refVersion(t.id, v.cycle))
      for (const a of apps) cumul.appsEnAlerte.add(a)
    }
    if (t.statut !== 'active') continue
    cumul.versions += 1
    if (v.position === null) cumul.nonPositionnees += 1
    else cumul.parPosition[v.position] += 1
    cumul.dates[v.source] += 1
  }
}

/** Catalogue (RG-TEC-10) : une ligne par technologie et version, compteurs, alerte. Trié par catégorie, nom, version. */
export const catalogueTechnologies = (technologies: readonly Technologie[], applications: readonly AppCatalogue[], aujourdhui: string): CatalogueTechnologies => {
  const ordreCategorie = CategorieTechnologie.options
  const triees = technologies.toSorted((a, b) => ordreCategorie.indexOf(a.categorie) - ordreCategorie.indexOf(b.categorie) || a.titre.localeCompare(b.titre) || a.id.localeCompare(b.id))
  const lignes: LigneCatalogue[] = []
  const cumul: CumulCatalogue = {
    versions: 0, nonPositionnees: 0, classees: 0, parPosition: { invest: 0, strategic: 0, tolerate: 0, decommission: 0 }, dates: { endoflife: 0, manuelle: 0 }, enAlerte: new Set<string>(), appsEnAlerte: new Set<string>(),
  }
  const avant = ajouterMois(aujourdhui, MOIS_ALERTE_CATALOGUE)
  for (const t of triees) ajouterTechnologie(t, applications, aujourdhui, avant, lignes, cumul)
  const criticiteHaute = applications.filter((a) => cumul.appsEnAlerte.has(a.id) && a.criticite === 'haute').length
  return {
    lignes,
    compteurs: { technologies: technologies.filter((t) => t.statut === 'active').length, versions: cumul.versions, parPosition: cumul.parPosition, nonPositionnees: cumul.nonPositionnees, classees: cumul.classees, dates: cumul.dates },
    alerte: { avant, versions: cumul.enAlerte.size, applications: cumul.appsEnAlerte.size, criticiteHaute },
  }
}

export const DetailTechnologie = z.strictObject({
  /** Produit proposé (LLD N4-4) quand aucun n'est posé, sinon `null`. */
  produitPropose: ProduitEndoflife.nullable(),
  versions: z.array(z.strictObject({
    cycle: CycleTechnologie,
    finRetenue: DateIso.nullable(),
    /** Calculé à la date du jour : fin atteinte sans date, ou fin retenue dépassée (`niveau` = `hors_support`). */
    finAtteinte: z.boolean(),
    niveau: NiveauFinDeSupport.nullable(),
    applications: z.array(z.strictObject({ id: AppId, titre: z.string() })),
  })),
})
export type DetailTechnologie = z.infer<typeof DetailTechnologie>

/** Raison pour laquelle une application est impactée par une technologie, de la plus grave à la moins grave. */
export const RaisonImpact = z.enum(['hors_support', 'moins_de_2_ans', 'a_decommissionner'])
export type RaisonImpact = z.infer<typeof RaisonImpact>
export const ApplicationImpactee = z.strictObject({
  id: AppId,
  titre: z.string(),
  criticite: z.enum(['basse', 'moyenne', 'haute']),
  /** Versions de la technologie utilisées par l'application. */
  versions: z.array(CycleTechnologie),
  raison: RaisonImpact,
  /** Fin retenue de la version la plus à risque (`null` pour « à décommissionner » sans version en risque). */
  finRetenue: DateIso.nullable(),
})
export type ApplicationImpactee = z.infer<typeof ApplicationImpactee>
const GRAVITE: Record<RaisonImpact, number> = { hors_support: 0, moins_de_2_ans: 1, a_decommissionner: 2 }
const CRITICITE: Record<string, number> = { haute: 0, moyenne: 1, basse: 2 }

/**
 * Applications impactées par une technologie : celles qui utilisent une version hors support, en fin de support dans moins de 2 ans,
 * ou qui sont à décommissionner. Triées par gravité puis criticité (calcul serveur, le front affiche).
 */
export const applicationsImpactees = (
  tech: Pick<Technologie, 'id' | 'versions'>,
  applications: readonly (AvecLiens & { readonly id: string; readonly titre: string; readonly criticite: 'basse' | 'moyenne' | 'haute'; readonly statut: string })[],
  aujourdhui: string,
): ApplicationImpactee[] => {
  const res: ApplicationImpactee[] = []
  for (const a of applications) {
    if (a.statut === 'decommissionnee') continue
    const utilisees = tech.versions.filter((v) => applicationsDeVersion([a], tech.id, v.cycle).length > 0)
    if (utilisees.length === 0) continue
    const risque = utilisees
      .map((v) => ({ v, niveau: niveauVersion(v, aujourdhui) }))
      .filter((x) => x.niveau === 'hors_support' || x.niveau === 'moins_de_2_ans')
      .sort((x, y) => (x.niveau === y.niveau ? 0 : x.niveau === 'hors_support' ? -1 : 1))
    const premier = risque[0]
    const raison: RaisonImpact | null = premier ? (premier.niveau as RaisonImpact) : a.statut === 'a_decommissionner' ? 'a_decommissionner' : null
    if (raison === null) continue
    res.push({ id: a.id as AppId, titre: a.titre, criticite: a.criticite, versions: utilisees.map((v) => v.cycle), raison, finRetenue: premier ? finRetenue(premier.v) : null })
  }
  return res.sort((x, y) => GRAVITE[x.raison] - GRAVITE[y.raison] || (CRITICITE[x.criticite] ?? 3) - (CRITICITE[y.criticite] ?? 3) || x.id.localeCompare(y.id))
}

/** Détail d'une technologie (RG-TEC-10) : par version, fin retenue, niveau et applications. */
export const detailTechnologie = (tech: Technologie, applications: readonly (AvecLiens & { readonly id: string; readonly titre: string })[], aujourdhui: string): DetailTechnologie => ({
  produitPropose: tech.produitEndoflife === null ? proposerProduit(tech.titre) : null,
  versions: tech.versions.map((v) => {
    const fin = finRetenue(v)
    const ids = new Set(applicationsDeVersion(applications, tech.id, v.cycle))
    return {
      cycle: v.cycle,
      finRetenue: fin,
      finAtteinte: finAtteinteALaDate(v, aujourdhui),
      niveau: niveauVersion(v, aujourdhui),
      applications: applications.filter((a) => ids.has(a.id)).map((a) => ({ id: a.id as AppId, titre: a.titre })),
    }
  }),
})
