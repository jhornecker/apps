import {
  analyserPlacements, analyserSquads, analyserTailles, COLONNES_CAF, COLONNES_PLACEMENTS, COLONNES_SQUADS, COLONNES_TAILLES, err, FEUILLES_IMPORTABLES, idEcart, IniId, LIGNES_MAX_PAR_FEUILLE,
  CodeParametre, ok, placementsModifiables, textePourTableur,
  type Ecart, type ErreurLigneCapacite, type EtatScenario, type EtatTaille, type Initiative, type LigneBrute, type Result, type Scenario,
} from '@cadre/domaine'
import { z } from 'zod'
import { exigerCapacite } from '../extensions.ts'
import type { Cellule, Classeur, EcrivainClasseur, LecteurClasseur } from '../ports/import.ts'
import { contexteCapacite } from '../requetes/capacite-contexte.ts'
import { tous } from '../requetes/commun.ts'
import type { DepsCompositions } from '../requetes/compositions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { charger, ecrireObjet, enEcriture, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { roleSurObjet } from './modifier-objet.ts'

export type DepsEchangesCapacite = DepsEcriture & DepsCompositions & { lecteur?: LecteurClasseur | undefined; ecrivain?: EcrivainClasseur | undefined; tailleMaxImport?: number | undefined }

export const TAILLE_MAX_ECHANGE = 10 * 1024 * 1024

// --- Export (F05) ---

const EntreeExport = z.strictObject({ portefeuille: CodeParametre, annee: z.number().int().min(2000).max(2100).optional() })
export type ResultatExportCapacite = { readonly nom: string; readonly contenu: Uint8Array; readonly feuilles: Readonly<Record<string, number>> }

const ligneDe = (colonnes: readonly string[], valeurs: Readonly<Record<string, Cellule>>): readonly Cellule[] => colonnes.map((c) => valeurs[c] ?? null)

/**
 * Export xlsx de la campagne budgétaire d'un portefeuille : `tailles` (tailles, charges, confiance, accompagnement, charge retenue), `caf` (besoin,
 * capacité et verdict de chaque scénario par trimestre : sortie seule), `squads` et `placements` des scénarios non archivés. Le fichier ne
 * porte aucune formule (valeurs seulement) ; les textes qui ressembleraient à une formule sont neutralisés. Lecture seule : rien n'est écrit.
 */
export const exporterCapacite =
  (deps: DepsEchangesCapacite) =>
  async (entree: { portefeuille: string; annee?: number | undefined }): Promise<Result<ResultatExportCapacite, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterCapacite', typeof entree.portefeuille === 'string' ? entree.portefeuille : undefined)
    if (!acces.ok) return acces
    const active = exigerCapacite(deps)
    if (!active.ok) return active
    const lu = EntreeExport.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    if (deps.ecrivain === undefined) return err(validation('ecrivain', 'indisponible'))
    const scenarios = (await tous(deps.index, 'scenario')).filter((s) => s.portefeuille === lu.data.portefeuille && s.statut !== 'archive').toSorted((a, b) => (a.id < b.id ? -1 : 1))
    const initiatives = (await tous(deps.index, 'initiative')).filter((i) => i.portefeuille === lu.data.portefeuille).toSorted((a, b) => (a.id < b.id ? -1 : 1))
    const reference = scenarios.find((s) => s.statut === 'elu') ?? scenarios[0]
    const retenue = new Map<string, number | null>()
    const caf: (readonly Cellule[])[] = []
    for (const s of scenarios) {
      const c = await contexteCapacite(deps, s, { annee: lu.data.annee })
      if (!c.ok) return c
      if (s.id === reference?.id) for (const l of c.valeur.lots) retenue.set(l.cle, l.chargeJh)
      for (const t of c.valeur.vue.trimestres) {
        caf.push(ligneDe(COLONNES_CAF, { scenario: s.id, trimestre: t.trimestre, besoin_dev: t.besoin, capacite_nominale: t.capaciteNominale, capacite_etendue: t.capaciteEtendue, occupation: t.occupation, verdict: t.etat, renfort: t.renfort, excedent: t.excedent }))
      }
    }
    const tailles: (readonly Cellule[])[] = []
    for (const i of initiatives) {
      tailles.push(ligneDe(COLONNES_TAILLES, { id: i.id, titre: textePourTableur(i.titre), taille: i.taille, charge_jh: i.chargeJh, confiance: i.confiance, accompagnement_pct: i.accompagnementPct, charge_retenue_jh: retenue.get(i.id) ?? null }))
      for (const l of i.lots) tailles.push(ligneDe(COLONNES_TAILLES, { id: l.id, titre: textePourTableur(l.titre), taille: l.taille, charge_jh: l.chargeJh, confiance: l.confiance, charge_retenue_jh: retenue.get(l.id) ?? null }))
    }
    const squads = scenarios.flatMap((s) => s.squads.map((q) => ligneDe(COLONNES_SQUADS, { scenario: s.id, code: q.code, debut: q.debut, fin: q.fin, prete_par: q.pretePar, decision: q.decision })))
    const placements = scenarios.flatMap((s) => s.placements.map((p) => ligneDe(COLONNES_PLACEMENTS, { scenario: s.id, lot: p.lot, debut: p.debut, duree: p.duree })))
    const classeur: Classeur = {
      feuilles: [
        { nom: 'tailles', lignes: [COLONNES_TAILLES, ...tailles] },
        { nom: 'caf', lignes: [COLONNES_CAF, ...caf] },
        { nom: 'squads', lignes: [COLONNES_SQUADS, ...squads] },
        { nom: 'placements', lignes: [COLONNES_PLACEMENTS, ...placements] },
      ],
    }
    return ok({ nom: `capacite-${lu.data.portefeuille}-${deps.horloge.aujourdhui()}.xlsx`, contenu: deps.ecrivain.ecrire(classeur), feuilles: { tailles: tailles.length, caf: caf.length, squads: squads.length, placements: placements.length } })
  }

// --- Import (F05) : aperçu des écarts, puis application des écarts retenus ---

export type AnalyseImport = {
  readonly ecarts: readonly (Ecart & { readonly id: string })[]
  readonly erreurs: readonly ErreurLigneCapacite[]
  readonly feuilles: Readonly<Record<string, number>>
  readonly ignorees: readonly string[]
}

const EntreeImport = z.strictObject({ nom: z.string().max(255), contenu: z.instanceof(Uint8Array) })

const lignesDeFeuille = (classeur: Classeur, nom: string): { lignes: readonly LigneBrute[]; trop: boolean } | undefined => {
  const feuille = classeur.feuilles.find((f) => f.nom === nom)
  if (feuille === undefined) return undefined
  const entete = (feuille.lignes[0] ?? []).map((c) => (typeof c === 'string' ? c.trim() : ''))
  const lignes: LigneBrute[] = []
  const corps = feuille.lignes.slice(1)
  corps.forEach((cells, i) => {
    if (cells.every((c) => c === null || c === '' || (typeof c === 'string' && c.trim() === ''))) return
    if (lignes.length >= LIGNES_MAX_PAR_FEUILLE) return
    lignes.push({ ligne: i + 2, valeurs: Object.fromEntries(entete.map((cle, j) => [cle, cells[j] ?? null]).filter(([cle]) => cle !== '')) })
  })
  return { lignes, trop: corps.length > LIGNES_MAX_PAR_FEUILLE && lignes.length >= LIGNES_MAX_PAR_FEUILLE }
}

const etatTailles = async (deps: DepsEchangesCapacite, utilisateur: Parameters<typeof roleSurObjet>[1]): Promise<ReadonlyMap<string, EtatTaille>> => {
  const m = new Map<string, EtatTaille>()
  for (const i of await tous(deps.index, 'initiative')) {
    const modifiable = roleSurObjet(i, utilisateur) && i.statut !== 'cloturee' && i.statut !== 'abandonnee'
    m.set(i.id, { taille: i.taille, chargeJh: i.chargeJh, confiance: i.confiance, accompagnementPct: i.accompagnementPct, modifiable, estLot: false })
    for (const l of i.lots) m.set(l.id, { taille: l.taille, chargeJh: l.chargeJh, confiance: l.confiance, accompagnementPct: null, modifiable, estLot: true })
  }
  return m
}
const etatScenarios = async (deps: DepsEchangesCapacite): Promise<ReadonlyMap<string, EtatScenario>> =>
  new Map((await tous(deps.index, 'scenario')).map((s) => [s.id, {
    modifiable: placementsModifiables(s.statut),
    squads: new Map(s.squads.map((q) => [q.code, { debut: q.debut, fin: q.fin, pretePar: q.pretePar, decision: q.decision }])),
    placements: new Map(s.placements.map((p) => [p.lot, { debut: p.debut, duree: p.duree }])),
  } satisfies EtatScenario]))

type AnalyseComplete = { readonly tailles: ReturnType<typeof analyserTailles>; readonly squads: ReturnType<typeof analyserSquads>; readonly placements: ReturnType<typeof analyserPlacements>; readonly resume: AnalyseImport }

const analyser = async (deps: DepsEchangesCapacite, utilisateur: Parameters<typeof roleSurObjet>[1], entree: z.infer<typeof EntreeImport>): Promise<Result<AnalyseComplete, ErreurCommande>> => {
  if (!/\.xlsx$/i.test(entree.nom)) return err({ code: 'import_refuse', raison: 'format' })
  if (entree.contenu.byteLength === 0) return err({ code: 'import_refuse', raison: 'format' })
  if (entree.contenu.byteLength > (deps.tailleMaxImport ?? TAILLE_MAX_ECHANGE)) return err({ code: 'import_refuse', raison: 'taille' })
  if (deps.lecteur === undefined) return err(validation('lecteur', 'indisponible'))
  const classeur = deps.lecteur.lire(entree.contenu)
  if (!classeur.ok) return classeur
  const lire = (nom: string) => lignesDeFeuille(classeur.valeur, nom)
  const feuilleTailles = lire('tailles')
  const feuilleSquads = lire('squads')
  const feuillePlacements = lire('placements')
  const scenarios = await etatScenarios(deps)
  const tailles = analyserTailles(feuilleTailles?.lignes ?? [], await etatTailles(deps, utilisateur))
  const squads = analyserSquads(feuilleSquads?.lignes ?? [], scenarios)
  const placements = analyserPlacements(feuillePlacements?.lignes ?? [], scenarios)
  const trop = (['tailles', 'squads', 'placements'] as const).flatMap((n): ErreurLigneCapacite[] => (lire(n)?.trop === true ? [{ feuille: n, ligne: LIGNES_MAX_PAR_FEUILLE + 2, code: 'feuille_trop_longue', champ: null }] : []))
  const ecarts = [...tailles.ecarts, ...squads.ecarts, ...placements.ecarts].map((e) => ({ ...e, id: idEcart(e) }))
  const erreurs = [...tailles.erreurs, ...squads.erreurs, ...placements.erreurs, ...trop]
  const ignorees = classeur.valeur.feuilles.map((f) => f.nom).filter((n) => !(FEUILLES_IMPORTABLES as readonly string[]).includes(n))
  return ok({ tailles, squads, placements, resume: { ecarts, erreurs, feuilles: { tailles: tailles.lignes, squads: squads.lignes, placements: placements.lignes }, ignorees } })
}

/**
 * Revue des écarts avant application (F05) : lit le classeur déposé (valeurs seulement, jamais de formule évaluée), valide chaque ligne, et
 * rend les écarts avec le référentiel, par champ, et les lignes rejetées. **Rien n'est écrit.** Les feuilles `caf` et inconnues sont ignorées.
 */
export const previsualiserImportCapacite =
  (deps: DepsEchangesCapacite) =>
  async (entree: { nom: string; contenu: Uint8Array }): Promise<Result<AnalyseImport, ErreurCommande>> => {
    const acces = autoriser(deps, 'previsualiserImportCapacite')
    if (!acces.ok) return acces
    const active = exigerCapacite(deps)
    if (!active.ok) return active
    const lu = EntreeImport.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const a = await analyser(deps, acces.valeur, lu.data)
    return a.ok ? ok(a.valeur.resume) : a
  }

export type ResultatApplicationImport = { readonly appliques: number; readonly ecartes: number; readonly objets: readonly string[] }

type ValeurEcart = string | number | null
const CHAMP_DE: Readonly<Record<string, 'taille' | 'chargeJh' | 'confiance' | 'accompagnementPct'>> = { taille: 'taille', charge_jh: 'chargeJh', confiance: 'confiance', accompagnement_pct: 'accompagnementPct' }

/**
 * Applique les écarts **retenus** (tous si `retenus` est absent) : tailles champ par champ ; squads et placements ligne par ligne, dans un
 * scénario modifiable. Le classeur est relu et revalidé à l'application (l'aperçu n'est pas une autorité) ; un écart qui n'existe plus est écarté.
 * Tout se fait sous le verrou d'écriture, historique par objet ; jamais de suppression.
 */
export const appliquerImportCapacite =
  (deps: DepsEchangesCapacite) =>
  async (entree: { nom: string; contenu: Uint8Array; retenus?: readonly string[] | undefined }): Promise<Result<ResultatApplicationImport, ErreurCommande>> => {
    const acces = autoriser(deps, 'appliquerImportCapacite')
    if (!acces.ok) return acces
    const active = exigerCapacite(deps)
    if (!active.ok) return active
    const lu = EntreeImport.extend({ retenus: z.array(z.string().max(200)).max(20000).optional() }).safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const a = await analyser(deps, acces.valeur, lu.data)
      if (!a.ok) return a
      const retenus = lu.data.retenus === undefined ? undefined : new Set(lu.data.retenus)
      const garde = (e: Pick<Ecart, 'feuille' | 'cle' | 'champ'>): boolean => retenus === undefined || retenus.has(idEcart(e))
      const objets = new Set<string>()
      const appliquesIds = new Set<string>()
      // Tailles : une écriture par initiative, tous ses champs et lots retenus ensemble.
      const parIni = new Map<string, Map<string, Map<string, ValeurEcart>>>()
      for (const e of a.valeur.tailles.ecarts.filter(garde)) {
        const ini = e.cle.includes('-L') ? e.cle.slice(0, e.cle.lastIndexOf('-L')) : e.cle
        const lots = parIni.get(ini) ?? new Map<string, Map<string, ValeurEcart>>()
        const champs = lots.get(e.cle) ?? new Map<string, ValeurEcart>()
        champs.set(e.champ, e.apres)
        lots.set(e.cle, champs)
        parIni.set(ini, lots)
        appliquesIds.add(idEcart(e))
      }
      for (const [id, lots] of parIni) {
        if (IniId.safeParse(id).success === false) continue
        const lue = await charger(deps.depot, id, 'initiative')
        if (!lue.ok) return lue
        let i: Initiative = lue.valeur
        for (const [cle, champs] of lots) {
          const patch = Object.fromEntries([...champs].flatMap(([c, v]) => (CHAMP_DE[c] === undefined ? [] : [[CHAMP_DE[c], v]])))
          i = cle === id ? { ...i, ...patch } : { ...i, lots: i.lots.map((l) => (l.id === cle ? { ...l, ...patch } : l)) }
        }
        const prepare = await preparer(deps, i, auteur)
        if (!prepare.ok) return prepare
        const ecrit = await ecrireObjet(deps, prepare.valeur, auteur)
        if (!ecrit.ok) return ecrit
        objets.add(id)
      }
      // Squads et placements : par scénario, ligne retenue si l'un de ses écarts l'est.
      const parScenario = new Map<string, { squads: Map<string, (typeof a.valeur.squads.valides)[number]>; placements: Map<string, (typeof a.valeur.placements.valides)[number]> }>()
      const dossier = (id: string) => parScenario.get(id) ?? parScenario.set(id, { squads: new Map(), placements: new Map() }).get(id)
      for (const e of a.valeur.squads.ecarts.filter(garde)) {
        const [scn, code] = e.cle.split('/')
        const v = a.valeur.squads.valides.find((x) => x.scenario === scn && x.code === code)
        if (scn !== undefined && code !== undefined && v !== undefined) dossier(scn)?.squads.set(code, v)
      }
      for (const e of a.valeur.placements.ecarts.filter(garde)) {
        const [scn, lot] = e.cle.split('/')
        const v = a.valeur.placements.valides.find((x) => x.scenario === scn && x.lot === lot)
        if (scn !== undefined && lot !== undefined && v !== undefined) dossier(scn)?.placements.set(lot, v)
      }
      for (const [id, m] of parScenario) {
        const lue = await charger(deps.depot, id, 'scenario')
        if (!lue.ok) return lue
        const s: Scenario = lue.valeur
        if (!placementsModifiables(s.statut)) continue
        const squads = [...s.squads.filter((q) => !m.squads.has(q.code)), ...[...m.squads.values()].map((v) => ({ code: v.code, debut: v.debut, fin: v.fin, gabarit: null, pretePar: v.prete_par, decision: v.decision }))]
        const placements = [...s.placements.filter((p) => !m.placements.has(p.lot)), ...[...m.placements.values()].map((v) => ({ lot: v.lot, debut: v.debut, duree: v.duree }))]
        const prepare = await preparer(deps, { ...s, squads, placements }, auteur)
        if (!prepare.ok) return prepare
        const ecrit = await ecrireObjet(deps, prepare.valeur, auteur)
        if (!ecrit.ok) return ecrit
        for (const e of [...a.valeur.squads.ecarts, ...a.valeur.placements.ecarts]) if (e.cle.startsWith(`${id}/`) && (m.squads.has(e.cle.slice(id.length + 1)) || m.placements.has(e.cle.slice(id.length + 1)))) appliquesIds.add(idEcart(e))
        objets.add(id)
      }
      const total = a.valeur.resume.ecarts.length
      return ok({ appliques: appliquesIds.size, ecartes: total - appliquesIds.size, objets: [...objets].toSorted((x, y) => Number(x > y) - Number(x < y)) })
    })
  }

