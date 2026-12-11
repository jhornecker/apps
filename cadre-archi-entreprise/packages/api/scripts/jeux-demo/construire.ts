/* eslint-disable @typescript-eslint/no-non-null-assertion, @typescript-eslint/no-unused-vars, @typescript-eslint/no-explicit-any -- script d'outillage de démonstration, hors produit */
/**
 * Constructeur commun des jeux de démonstration : prend une description compacte (`Spec`, clés lisibles) et produit des objets Cadre
 * (IDs attribués dans l'ordre), plus le paramétrage (portefeuilles, équipes, enjeux). Tout est validé par les schémas du domaine
 * (`Objet.safeParse`, règles de cohérence) avant écriture : un jeu incohérent n'est jamais écrit.
 */
import { avecCompletude, erreursCoherence, Objet, QUESTIONS_QUALIFICATION, validationDepuisStatut, type Decision } from '@cadre/domaine'

export type Niveau = 'zone' | 'quartier' | 'ilot' | 'capacite_metier'
export type Crit = 'basse' | 'moyenne' | 'haute'
/** [clé, titre, maturité actuelle, maturité cible, criticité] */
export type CapSpec = [string, string, number, number, Crit]
export type IlotSpec = { nom: string; caps: CapSpec[] }
export type QuartierSpec = { nom: string; ilots: IlotSpec[] }
export type ZoneSpec = { nom: string; quartiers: QuartierSpec[] }

export type VersionTec = { cycle: string; sortie?: string; finSecurite?: string; lts?: boolean; source?: 'endoflife' | 'manuelle'; motif?: string; position?: 'invest' | 'strategic' | 'tolerate' | 'decommission' }
export type CategorieTec = 'socle_execution' | 'base_de_donnees' | 'systeme' | 'integration_plateforme' | 'framework' | 'progiciel' | 'autre'
export type TecSpec = [cle: string, titre: string, categorie: CategorieTec, produitEndoflife: string | null, versions: VersionTec[]]

export type Nature = 'developpement' | 'progiciel' | 'saas'
export type Heberg = 'on_premise' | 'cloud' | 'saas'
export type Time = 'tolerate' | 'invest' | 'migrate' | 'eliminate'
export type AppSpec = {
  cle: string; titre: string; statut: 'actuelle' | 'cible' | 'a_decommissionner' | 'decommissionnee'; nature: Nature; heberg: Heberg; domaine: string
  editeur?: string; version?: string; crit: Crit; time?: Time; finSupport?: number; stack?: string[]; tags?: string[]
  /** capacités servies : [clé, couverture] */
  sert?: [string, 'totale' | 'partielle'][]
  /** technologies employées : [clé, versions] */
  utilise?: [string, string[]][]
  adequation?: number; sante?: number
}

export type RegleSpec = {
  cle: string; id: string; titre: string; statut?: 'active' | 'brouillon'; famille: 'donnees' | 'integration' | 'build' | 'saas' | 'code' | 'securite'
  niveau: 'principe' | 'urbanisme' | 'standard_technique'; force: 'obligatoire' | 'recommandee'; verification: 'code' | 'flux' | 'entretien'; critere: string
  applicabilite: string[]
}

export type ResultatSpec = {
  libelle: string; mode: 'saisi' | 'jalon' | 'calcule'; unite?: 'pourcentage' | 'nombre' | 'euros' | 'heures' | 'minutes'
  depart?: number | null; actuel?: number | null; cible: number; echeance?: string
  calcul?: { code: 'part_applications_etiquette'; etiquette: string } | { code: 'part_applications_hors_support'; critiques: boolean } | { code: 'part_applications_conformes'; regle: string }
}
export type StrategiqueSpec = { cle: string; titre: string; porteur: string; horizon: number; ambition: string }
export type EnjeuSpec = {
  cle: string; titre: string; strat: string; porteur: string; statut?: 'valide' | 'propose'; horizon: number; resultats: ResultatSpec[]; vise?: string[]; pourquoi: string
}
export type GapSpec = {
  cle: string; titre: string; statut: 'ouvert' | 'couvert' | 'resorbe'; priorite: Crit; actuel: string; cible: string; enjeu: string
  apps?: string[]; caps?: string[]; echeance?: string; tags?: string[]
}

export type Lot = { titre: string; statut: 'a_planifier' | 'planifie' | 'en_cours' | 'livre' | 'abandonne'; duree?: number; demarrage?: string; equipe?: string; livrables?: string; apps?: [string, 'cree' | 'modifie' | 'decommissionne'][]; apres?: boolean }
export type IniStatut = 'brouillon' | 'en_qualification' | 'en_instruction' | 'en_arbitrage' | 'decidee' | 'en_realisation' | 'cloturee' | 'abandonnee'
export type IniSpec = {
  cle?: string; titre: string; statut: IniStatut; cat: 'nouveau_produit' | 'evolution' | 'remplacement' | 'tactique'; pf?: string; origine?: string; porteur: string; sponsor: string
  equipe?: string; souhaitee?: string; demarrage?: string; duree?: number; prio?: 'p1' | 'p2' | 'p3'; wsjf?: [number, number, number, number]
  gaps?: string[]; apps?: [string, 'cree' | 'modifie' | 'decommissionne'][]; enjeux?: string[]; regles?: [string, 'conforme' | 'ecart' | 'a_confirmer'][]
  tags?: string[]; build?: [interne: number, externe: number]; run?: [annuel: number, nature: 'licences' | 'tma' | 'hebergement' | 'autre']
  budget?: 'entrant_roadmap' | 'qualifiee' | 'engagee' | 'non_retenue'; lots?: Lot[]; classement?: 'cible' | 'transitoire' | 'tactique' | 'hors_trajectoire'; echeanceClassement?: string
  echeance?: string; besoin: string; valeur?: { nature: string[]; texte: string; mois: number }
  porteA?: [date: string, issue: 'go' | 'go_reserves']; porteB?: [date: string, issue: 'go' | 'go_reserves']; complexite?: 'simple' | 'moyenne' | 'complexe'
  motifAbandon?: string
}

export type AdrSpec = {
  titre: string; statut: 'brouillon' | 'propose' | 'accepte' | 'remplace'; ini: string; bloquant?: boolean; revue?: string; date?: string; regles?: [string, 'cree' | 'modifie'][]
  apps?: [string, 'time' | 'statut', string][]; accepte?: [nc: string, dateRevue: string]; remplace?: number; contexte: string; options: string; decision: string; consequences: string
}
export type NcSpec = { titre: string; statut: 'ouverte' | 'acceptee' | 'en_remediation' | 'levee'; gravite: 'mineure' | 'moyenne' | 'majeure'; source: 'instruction' | 'audit'; regle: string; concerne: string; gap?: string; echeance?: string }
export type Action = { libelle: string; responsable: string; echeance: string; statut: 'a_faire' | 'fait' | 'abandonne' }
export type RevueSpec = { date: string; statut: 'close' | 'ordre_du_jour_valide' | 'planifiee'; organe: 'design_authority' | 'comite_architecture' | 'revue_technique'; duree: number; traite: string[]; actions: Action[] }
export type ComiteSpec = { titre: string; type: 'comite_portefeuille' | 'comite_dsi'; pf: string | null; date: string; statut: 'close' | 'planifiee'; duree: number }
export type ArbitrageSpec = { titre: string; pf: string; inis: [string, string]; ecartJours: number; contexte: string; comite: number }
export type EquipeSpec = { code: string; libelle: string; pf: string | null; personnes: number; internes?: number; coutInternes?: number; externes?: number; coutExternes?: number; debut?: string; fin?: string }
export type PortefeuilleSpec = { code: string; libelle: string; proprietaire: string; plafondP1: number; comite?: number }

export type Spec = {
  entreprise: string; archi: string; decideur: string; membres: string[]
  portefeuilles: PortefeuilleSpec[]; origines: string[]; equipes: EquipeSpec[]
  zones: ZoneSpec[]; technologies: TecSpec[]; applications: AppSpec[]; regles: RegleSpec[]
  strategiques: StrategiqueSpec[]; enjeux: EnjeuSpec[]; gaps: GapSpec[]; initiatives: IniSpec[]
  adrs: AdrSpec[]; ncs: NcSpec[]; revues: RevueSpec[]; comites: ComiteSpec[]; arbitrages: ArbitrageSpec[]
  exercice: { enveloppe: number; fraisStructure: number; runExistant: number; tj: number; portefeuilles: { pf: string; enveloppe: number | null; tj?: number | null }[] }
  maxStrategiques: number
  personnesPortes: string
}

const num = (prefixe: string, n: number, largeur: number): string => `${prefixe}-${String(n).padStart(largeur, '0')}`
const commun = (creeLe: string, creePar: string, modifieLe = creeLe) => ({ tags: [] as string[], creeLe, creePar, modifieLe, modifiePar: creePar })
const parOrdre = <T>(l: readonly T[]): T[] => [...l]

export type Resultat = { objets: Objet[]; parametragePortefeuilles: string; parametrageEnjeux: string; ids: Record<string, Record<string, string>> }

export const construire = (spec: Spec): Resultat => {
  const brut: Record<string, unknown>[] = []
  const ajouter = (o: Record<string, unknown>): void => void brut.push(o)
  const A = spec.archi
  const ids: Record<string, Record<string, string>> = { cap: {}, app: {}, tec: {}, reg: {}, enj: {}, gap: {}, ini: {}, dec: {}, nc: {}, rev: {}, ins: {} }
  const dateRef = '2026-12-10'

  // --- IDs ---------------------------------------------------------------------------------------------------------------
  let nCap = 0
  const capacites: { id: string; titre: string; niveau: Niveau; parent: string | null; ma: number | null; mc: number | null; crit: Crit | null; resp: boolean }[] = []
  for (const z of spec.zones) {
    const zid = num('CAP', ++nCap, 2)
    capacites.push({ id: zid, titre: z.nom, niveau: 'zone', parent: null, ma: null, mc: null, crit: null, resp: false })
    for (const q of z.quartiers) {
      const qid = num('CAP', ++nCap, 2)
      capacites.push({ id: qid, titre: q.nom, niveau: 'quartier', parent: zid, ma: null, mc: null, crit: null, resp: true })
      for (const i of q.ilots) {
        const iid = num('CAP', ++nCap, 2)
        capacites.push({ id: iid, titre: i.nom, niveau: 'ilot', parent: qid, ma: null, mc: null, crit: null, resp: true })
        for (const [cle, titre, ma, mc, crit] of i.caps) {
          const cid = num('CAP', ++nCap, 2)
          ids['cap']![cle] = cid
          capacites.push({ id: cid, titre, niveau: 'capacite_metier', parent: iid, ma, mc, crit, resp: true })
        }
      }
    }
  }
  spec.applications.forEach((a, i) => (ids['app']![a.cle] = num('APP', i + 1, 3)))
  spec.technologies.forEach((t, i) => (ids['tec']![t[0]] = num('TEC', i + 1, 3)))
  spec.regles.forEach((r) => (ids['reg']![r.cle] = r.id))
  let nEnj = 0
  for (const s of spec.strategiques) ids['enj']![s.cle] = num('ENJ', ++nEnj, 2)
  for (const e of spec.enjeux) ids['enj']![e.cle] = num('ENJ', ++nEnj, 2)
  spec.gaps.forEach((g, i) => (ids['gap']![g.cle] = num('G', i + 1, 2)))
  spec.initiatives.forEach((x, i) => (ids['ini']![x.cle ?? `i${String(i + 1)}`] = num('INI', i + 1, 3)))
  const id = (t: string, cle: string): string => {
    const v = ids[t]?.[cle]
    if (v === undefined) throw new Error(`clé inconnue : ${t}/${cle}`)
    return v
  }
  const iniId = (cle: string): string => (/^INI-\d+$/.test(cle) ? cle : id('ini', cle))

  // --- Capacités -----------------------------------------------------------------------------------------------------------
  const sertParCap = new Map<string, { app: string; couverture: string }[]>()
  for (const a of spec.applications) for (const [c, couv] of a.sert ?? []) sertParCap.set(c, [...(sertParCap.get(c) ?? []), { app: a.cle, couverture: couv }])
  for (const c of capacites) {
    ajouter({
      ...commun('2026-03-02', A, '2026-10-20'), id: c.id, type: 'capacite', titre: c.titre, statut: 'active', niveau: c.niveau, parent: c.parent,
      maturiteActuelle: c.ma, maturiteCible: c.mc, criticite: c.crit,
      responsableMetier: c.resp ? spec.membres[(Number(c.id.slice(-2)) % (spec.membres.length - 1)) + 1] ?? null : null,
      corps: `## Description\n\n${c.titre} : élément de la carte des capacités de ${spec.entreprise} (données fictives).\n`,
    })
  }

  // --- Technologies --------------------------------------------------------------------------------------------------------
  for (const [cle, titre, categorie, produitEndoflife, versions] of spec.technologies) {
    ajouter({ ...commun('2026-11-20', A, '2026-12-01'), id: id('tec', cle), type: 'technologie', statut: 'active', titre, categorie, produitEndoflife, versions, liens: [], corps: '' })
  }

  // --- Applications --------------------------------------------------------------------------------------------------------
  spec.applications.forEach((a, i) => {
    ajouter({
      ...commun('2026-01-12', A, '2026-10-02'), id: id('app', a.cle), type: 'application', titre: a.titre, statut: a.statut, nature: a.nature, hebergement: a.heberg, domaine: a.domaine,
      editeur: a.editeur ?? null, version: a.version ?? null, criticite: a.crit, time: a.time ?? null, finSupport: a.finSupport ?? null, stack: a.stack ?? [], tags: a.tags ?? [],
      liens: [
        ...(a.sert ?? []).map(([c, couverture]) => ({ type: 'sert', cible: id('cap', c), couverture })),
        ...(a.utilise ?? []).map(([t, versions]) => ({ type: 'utilise', cible: id('tec', t), versions })),
      ],
      responsableMetier: spec.membres[1 + (i % (spec.membres.length - 2))] ?? null, responsableIt: spec.membres[spec.membres.length - 1] ?? null,
      timeJustification: a.time === undefined ? null : `Classement ${a.time} retenu avec les responsables lors de la revue annuelle du portefeuille applicatif.`,
      adequationFonctionnelle: a.adequation ?? 2 + (i % 4), santeTechnique: a.sante ?? 1 + ((i * 2) % 5),
      corps: `## Description\n\n${a.titre}, domaine ${a.domaine}.\n`,
    })
  })

  // --- Règles --------------------------------------------------------------------------------------------------------------
  for (const r of spec.regles) {
    ajouter({
      ...commun('2026-01-20', A, '2026-06-01'), id: r.id, type: 'regle', titre: r.titre, statut: r.statut ?? 'active', famille: r.famille, niveau: r.niveau, force: r.force,
      verification: r.verification, critere: r.critere, applicabilite: r.applicabilite, origine: 'architecte', version: 1, source: `Cadre d'architecture ${spec.entreprise} 2026`,
      corps: `## Énoncé\n\n${r.critere}.\n\n## Justification\n\nCette règle limite la dette d'architecture sur le périmètre ${r.famille}.\n`,
    })
  }

  // --- Enjeux --------------------------------------------------------------------------------------------------------------
  for (const s of spec.strategiques) {
    ajouter({
      ...commun('2026-02-02', A, '2026-09-14'), id: id('enj', s.cle), type: 'enjeu', niveau: 'strategique', titre: s.titre, origine: 'sdsi', statut: 'valide', porteur: s.porteur, indicateur: null,
      horizon: s.horizon, liens: [], corps: `## Ambition\n\n${s.ambition}\n`,
    })
  }
  for (const e of spec.enjeux) {
    ajouter({
      ...commun('2026-02-02', A, '2026-09-14'), id: id('enj', e.cle), type: 'enjeu', niveau: 'operationnel', titre: e.titre, origine: 'sdsi', statut: e.statut ?? 'valide', porteur: e.porteur,
      indicateur: null, horizon: e.horizon,
      resultatsCles: e.resultats.map((r, k) => ({
        id: `KR-${String(k + 1)}`, libelle: r.libelle, mode: r.mode, unite: r.unite ?? (r.mode === 'jalon' ? 'nombre' : 'pourcentage'),
        depart: r.mode === 'jalon' || r.mode === 'calcule' ? null : r.depart ?? null, actuel: r.mode === 'calcule' ? null : r.actuel ?? null, cible: r.cible, echeance: r.echeance ?? null,
        calcul: r.mode === 'calcule' && r.calcul !== undefined ? (r.calcul.code === 'part_applications_conformes' ? { ...r.calcul, regle: id('reg', r.calcul.regle) } : r.calcul) : null,
        misAJourLe: '2026-11-30',
      })),
      liens: [{ type: 'repond_a', cible: id('enj', e.strat) }, ...(e.vise ?? []).map((c) => ({ type: 'vise', cible: id('cap', c) }))],
      corps: `## Pourquoi\n\n${e.pourquoi}\n`,
    })
  }

  // --- Gaps ----------------------------------------------------------------------------------------------------------------
  for (const g of spec.gaps) {
    ajouter({
      ...commun('2026-02-10', A, '2026-10-05'), id: id('gap', g.cle), type: 'gap', titre: g.titre, statut: g.statut, priorite: g.priorite, etatActuel: g.actuel, etatCible: g.cible,
      ...(g.echeance === undefined ? {} : { echeance: g.echeance }), tags: g.tags ?? [],
      liens: [{ type: 'sert', cible: id('enj', g.enjeu) }, ...(g.apps ?? []).map((a) => ({ type: 'porte_sur', cible: id('app', a) })), ...(g.caps ?? []).map((c) => ({ type: 'porte_sur', cible: id('cap', c) }))],
      corps: `## Constat\n\n${g.actuel}.\n\n## Cible\n\n${g.cible}.\n`,
    })
  }

  // --- Initiatives ---------------------------------------------------------------------------------------------------------
  const TEXTES: Record<(typeof QUESTIONS_QUALIFICATION)[number], string> = {
    enjeu: 'Répond à un enjeu validé du schéma directeur.', sponsor: 'Sponsor identifié, budget inscrit au plan.', nature: 'Projet de transformation avec une part de développement spécifique.',
    perimetre: 'Périmètre France, deux à trois métiers concernés.', donnees: 'Données clients et contrats, dont des données personnelles.', utilisateurs: 'Plusieurs centaines d\'utilisateurs internes.',
    realisation: 'Réalisation par une équipe interne appuyée par un intégrateur.', integrations: 'Intégrations avec le cœur de gestion et l\'annuaire.', contraintes: 'Mise en production hors période de clôture comptable.',
    dureeDeVie: 'Durée de vie attendue : 7 ans.',
  }
  const VALIDES: Record<IniStatut, number> = { brouillon: 0, en_qualification: 4, en_instruction: 7, en_arbitrage: 9, decidee: 10, en_realisation: 10, cloturee: 10, abandonnee: 3 }
  const qualification = (n: number) => Object.fromEntries(QUESTIONS_QUALIFICATION.map((q, i) => [q, i < n ? { reponse: TEXTES[q], source: 'edb', valide: true } : i < n + 2 ? { reponse: TEXTES[q], source: 'edb', valide: false } : { reponse: null, valide: false }]))
  const adrBloquantsParIni = new Set<string>()
  let nDec = 10
  const decisions: Record<string, unknown>[] = []
  spec.initiatives.forEach((x, i) => {
    const iid = num('INI', i + 1, 3)
    const lots = (x.lots ?? []).map((l, k) => ({
      id: `${iid}-L${String(k + 1)}`, titre: l.titre, statut: l.statut, livrables: l.livrables ?? null, dureeTrimestres: l.duree ?? null, ...(l.demarrage === undefined ? {} : { demarrage: l.demarrage }),
      ...(l.equipe === undefined ? {} : { equipe: l.equipe }),
      liens: [
        ...(l.apps ?? []).map(([a, nature]) => ({ type: 'touche', cible: id('app', a), nature })),
        ...(l.apres === true && k > 0 ? [{ type: 'depend_de', cible: `${iid}-L${String(k)}`, nature: 'fin_debut', criticite: 'bloquante', justification: 'Le lot suivant exploite les livrables du précédent' }] : []),
      ],
    }))
    const portes: Record<string, unknown> = {}
    const decisionPorte = (porte: 'a' | 'b', [date, issue]: [string, 'go' | 'go_reserves']): string => {
      const did = num('DEC', ++nDec, 3)
      decisions.push({
        ...commun(date, A, date), id: did, type: 'decision', typeDecision: 'porte', titre: `Porte ${porte.toUpperCase()} · ${porte === 'a' ? 'Opportunité' : 'Lancement'} · ${iid}`, statut: 'acceptee', decideur: spec.decideur,
        typeInstance: porte === 'a' ? 'comite_portefeuille' : 'comite_dsi', portefeuille: x.pf ?? null, dateDecision: date, validePar: spec.decideur, taches: [], arbitrage: null,
        trace: [{ date, auteur: spec.decideur, nature: 'issue', issue: 'accepte', de: 'soumise', vers: 'acceptee', revue: null, motif: 'Attendus suffisants pour la porte.' }],
        liens: [{ type: 'franchit', cible: iid, porte, issue }], corps: `## Porte ${porte.toUpperCase()}\n\n${issue === 'go' ? 'Go' : 'Go avec réserves'} : ${x.titre}.\n`,
      })
      return did
    }
    if (x.porteA !== undefined) portes['a'] = { decision: decisionPorte('a', x.porteA), issue: x.porteA[1], franchieLe: x.porteA[0], prevue: x.porteA[0], instance: 'comite_portefeuille' }
    if (x.porteB !== undefined) portes['b'] = { decision: decisionPorte('b', x.porteB), issue: x.porteB[1], franchieLe: x.porteB[0], prevue: x.porteB[0], instance: 'comite_dsi' }
    const [bi, be] = x.build ?? [0, 0]
    const tousEnjeux = x.enjeux ?? []
    ajouter({
      ...commun('2026-03-02', x.porteur, '2026-11-20'), id: iid, type: 'initiative', titre: x.titre, statut: x.statut, categorie: x.cat, classement: x.classement ?? (x.statut === 'brouillon' ? null : 'cible'),
      ...(x.echeanceClassement === undefined ? {} : { classementEcheance: x.echeanceClassement }), tags: x.tags ?? [],
      sponsor: x.sponsor, porteur: x.porteur, echeance: x.echeance ?? x.demarrage ?? null, qualification: qualification(VALIDES[x.statut]),
      valeur: x.build === undefined && x.valeur === undefined ? {} : {
        ...(x.build === undefined ? {} : { cout: { build: bi + be, runAnnuel: Math.max(0, x.run?.[0] ?? 0), devise: 'EUR' } }),
        nature: x.valeur?.nature ?? [], ...(x.valeur === undefined ? {} : { valeurAttendue: x.valeur.texte, horizonMois: x.valeur.mois }),
      },
      corps: `## Besoin\n\n${x.besoin}\n`,
      validation: validationDepuisStatut(x.statut), ...(x.complexite === undefined ? {} : { complexite: x.complexite, complexiteProposee: x.complexite, complexiteValidePar: A }),
      ...(Object.keys(portes).length === 0 ? {} : { portes }),
      ...(x.pf === undefined ? {} : { portefeuille: x.pf }), ...(x.origine === undefined ? {} : { origine: x.origine }), ...(x.equipe === undefined ? {} : { equipe: x.equipe }),
      ...(x.souhaitee === undefined ? {} : { dateSouhaitee: x.souhaitee }), ...(x.demarrage === undefined ? {} : { demarrage: x.demarrage }), ...(x.duree === undefined ? {} : { dureeTrimestres: x.duree }),
      ...(lots.length === 0 ? {} : { lots, compteurLots: lots.length }),
      ...(x.prio === undefined ? {} : { priorite: x.prio }),
      ...(x.wsjf === undefined ? {} : { wsjf: { valeurMetier: x.wsjf[0], urgence: x.wsjf[1], reductionRisque: x.wsjf[2], taille: x.wsjf[3] } }),
      ...(x.budget === undefined ? {} : {
        statutBudget: x.budget, ...(x.budget === 'engagee' || x.budget === 'qualifiee' ? { campagneRetenue: 'EXE-2027-A' } : {}), sousEnveloppes: [...(bi > 0 ? [{ montant: bi, nature: 'capex', source: 'interne' }] : []), ...(be > 0 ? [{ montant: be, nature: 'capex', source: 'externe' }] : [])],
        ...(x.run === undefined ? {} : { run: { annuel: x.run[0], debut: 'livraison', nature: x.run[1] } }),
      }),
      ...(x.motifAbandon === undefined ? {} : { motifAbandon: x.motifAbandon, dateAbandon: '2026-11-05', statutAvantAbandon: 'en_instruction' }),
      liens: [
        ...(x.gaps ?? []).map((g) => ({ type: 'vise', cible: id('gap', g), niveau: 'reduit' })),
        ...tousEnjeux.map((e) => ({ type: 'sert', cible: id('enj', e) })),
        ...(x.apps ?? []).map(([a, nature]) => ({ type: 'touche', cible: id('app', a), nature })),
        ...(x.regles ?? []).map(([r, evaluation]) => ({ type: 'evaluee_sur', cible: id('reg', r), evaluation })),
      ],
    })
  })

  // --- Revues, comités -----------------------------------------------------------------------------------------------------
  const LIB: Record<string, string> = { design_authority: 'Design authority', comite_architecture: 'Comité d\'architecture' }
  const revuesAnnee = new Map<string, number>()
  const revuesId: string[] = []
  for (const r of [...spec.revues].sort((a, b) => a.date.localeCompare(b.date))) {
    const an = r.date.slice(0, 4)
    const n = (revuesAnnee.get(an) ?? 0) + 1
    revuesAnnee.set(an, n)
    const rid = `REV-${an}-${String(n).padStart(2, '0')}`
    revuesId.push(rid)
    const close = r.statut === 'close'
    ajouter({
      ...commun('2026-01-15', A, close ? r.date : '2026-11-25'), id: rid, type: 'instance', titre: `${LIB[r.organe] ?? 'Instance technique'} du ${r.date}`, statut: r.statut, typeInstance: 'revue_architecture', organe: r.organe,
      portefeuille: null, date: r.date, dureeMin: r.duree, membres: spec.membres, ordreDuJourValideLe: r.statut === 'planifiee' ? null : close ? r.date : '2026-11-26', packEnvoyeLe: close ? r.date : null, actions: r.actions,
      liens: r.traite.map((c) => ({ type: 'traite', cible: iniId(c), sujet: 'information' })), corps: close ? `## Compte rendu\n\nRevue tenue le ${r.date}. Décisions et actions consignées ci-dessus.\n` : '',
    })
  }
  const comitesId: string[] = []
  spec.comites.forEach((c, i) => {
    const cid = num('INS', i + 1, 2)
    comitesId.push(cid)
    ajouter({
      ...commun('2026-10-01', A, c.statut === 'close' ? c.date : '2026-11-25'), id: cid, type: 'instance', titre: c.titre, statut: c.statut, typeInstance: c.type, organe: null, portefeuille: c.pf, date: c.date, dureeMin: c.duree,
      membres: spec.membres, ordreDuJourValideLe: c.statut === 'close' ? c.date : null, packEnvoyeLe: null, actions: [], liens: [], corps: c.statut === 'close' ? `## Compte rendu\n\nComité tenu le ${c.date}.\n` : '',
    })
  })

  // --- ADR -----------------------------------------------------------------------------------------------------------------
  const STATUT_DECISION: Record<string, string> = { propose: 'soumise', accepte: 'acceptee', remplace: 'remplacee', brouillon: 'brouillon' }
  const adrIds: string[] = []
  spec.adrs.forEach((d, i) => {
    const did = num('ADR', i + 1, 3)
    adrIds.push(did)
    if (d.bloquant === true && (d.statut === 'brouillon' || d.statut === 'propose')) adrBloquantsParIni.add(d.ini)
    const revue = d.revue === undefined ? null : d.revue
    ajouter({
      ...commun('2026-04-20', A, d.date ?? '2026-11-24'), id: did, type: 'decision', typeDecision: 'adr', titre: d.titre, statut: STATUT_DECISION[d.statut], decideur: spec.decideur,
      typeInstance: null, portefeuille: null, arbitrage: null, dateDecision: d.date ?? null, validePar: d.statut === 'accepte' ? spec.decideur : null,
      trace: [
        ...(d.statut === 'accepte' || d.statut === 'remplace' ? [{ date: d.date ?? '2026-09-10', auteur: spec.decideur, nature: 'issue', issue: 'accepte', de: 'soumise', vers: 'acceptee', revue, motif: revue === null ? 'Décision prise par écrit, hors séance.' : 'Conforme à la cible et aux règles en vigueur.' }] : []),
        ...(d.statut === 'remplace' ? [{ date: d.date ?? '2026-10-08', auteur: A, nature: 'transition', issue: null, de: 'acceptee', vers: 'remplacee', revue: null, motif: 'Remplacé par une décision plus récente' }] : []),
      ],
      taches: [],
      liens: [
        { type: 'decide_pour', cible: iniId(d.ini), bloquant: d.bloquant ?? false, requisAvant: revue },
        ...(revue === null ? [] : [{ type: 'inscrit_a', cible: revue, ordre: 1, dureeMin: 30, issue: d.statut === 'propose' ? null : 'accepte' }]),
        ...(d.regles ?? []).map(([r, action]) => ({ type: 'agit_sur', cible: id('reg', r), action })),
        ...(d.apps ?? []).map(([a, champ, valeur]) => ({ type: 'modifie', cible: id('app', a), champ, valeur })),
        ...(d.accepte === undefined ? [] : [{ type: 'accepte', cible: d.accepte[0], dateRevue: d.accepte[1] }]),
        ...(d.remplace === undefined ? [] : [{ type: 'remplace', cible: adrIds[d.remplace - 1] ?? '' }]),
      ],
      corps: `## Contexte\n\n${d.contexte}\n\n## Options\n\n${d.options}\n\n## Décision\n\n${d.decision}\n\n## Conséquences\n\n${d.consequences}\n`,
    })
  })

  // --- Décisions du registre : portes (déjà construites), arbitrages -------------------------------------------------------
  for (const d of decisions) ajouter(d)
  for (const a of spec.arbitrages) {
    const did = num('DEC', ++nDec, 3)
    const [i1, i2] = a.inis
    ajouter({
      ...commun('2026-11-20', A, '2026-11-27'), id: did, type: 'decision', typeDecision: 'arbitrage', titre: a.titre, statut: 'soumise', decideur: spec.decideur, typeInstance: null, portefeuille: a.pf, dateDecision: null,
      validePar: null, taches: [], trace: [{ date: '2026-11-27', auteur: A, nature: 'transition', issue: null, de: 'brouillon', vers: 'soumise', revue: null, motif: '' }],
      arbitrage: { nature: 'dependance_non_tenue', ecartJours: a.ecartJours, options: [
        { code: 'decaler', initiative: iniId(i1), jours: a.ecartJours }, { code: 'avancer', initiative: iniId(i2), jours: a.ecartJours },
        { code: 'abandonner', initiative: iniId(i1), jours: null }, { code: 'abandonner', initiative: iniId(i2), jours: null }, { code: 'assumer', initiative: null, jours: null },
      ] },
      liens: [{ type: 'decide_pour', cible: iniId(i1), bloquant: false, requisAvant: null }, { type: 'decide_pour', cible: iniId(i2), bloquant: false, requisAvant: null }, { type: 'inscrit_a', cible: comitesId[a.comite] ?? '', ordre: 1, dureeMin: 30, issue: null }],
      corps: `## Contexte\n\n${a.contexte}\n\n## Options\n\nVoir les options calculées.\n`,
    })
  }

  // --- Non-conformités -----------------------------------------------------------------------------------------------------
  const adrAcceptant = new Map<string, string>()
  spec.adrs.forEach((d, i) => { if (d.accepte !== undefined) adrAcceptant.set(d.accepte[0], adrIds[i] ?? '') })
  spec.ncs.forEach((n, i) => {
    const nid = num('NC', i + 1, 3)
    const cibleConcerne = /^INI-|^APP-/.test(n.concerne) ? n.concerne : n.concerne.startsWith('app:') ? id('app', n.concerne.slice(4)) : iniId(n.concerne.replace(/^ini:/, ''))
    ajouter({
      ...commun('2026-08-18', A, '2026-11-10'), id: nid, type: 'nc', titre: n.titre, statut: n.statut, gravite: n.gravite, source: n.source, responsable: spec.membres[spec.membres.length - 1], echeance: n.echeance ?? null,
      liens: [{ type: 'viole', cible: id('reg', n.regle) }, { type: 'concerne', cible: cibleConcerne }, ...(n.gap === undefined ? [] : [{ type: 'remediee_par', cible: id('gap', n.gap) }])],
      corps: `## Constat\n\n${n.titre}.\n\n## Règle concernée\n\n${id('reg', n.regle)}.\n`,
    })
  })

  // --- Exercice budgétaire -------------------------------------------------------------------------------------------------
  const ex = spec.exercice
  ajouter({
    ...commun('2026-11-20', A, '2026-11-27'), id: 'EXE-2027', type: 'exercice', statut: 'ouvert', annee: 2027, debutMois: 1, titre: 'Budget 2027', enveloppe: ex.enveloppe, fraisStructure: ex.fraisStructure, runExistant: ex.runExistant,
    tjInterne: ex.tj, joursProductifsEtpAn: 200, accompagnementExternePct: 15, plafondMonteeChargePct: 20, coutIntegrationEtpJours: 20,
    portefeuilles: ex.portefeuilles.map((p) => ({ portefeuille: p.pf, enveloppe: p.enveloppe, tj: p.tj ?? null })), campagnes: [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }], liens: [], corps: '',
  })

  // --- Validation ----------------------------------------------------------------------------------------------------------
  const objets = brut.map((o) => {
    const lu = Objet.safeParse(o['type'] === 'initiative' ? avecCompletude(Objet.parse(o) as never) : o)
    if (!lu.success) throw new Error(`${String(o['id'])} invalide : ${JSON.stringify(lu.error.issues[0])}`)
    return lu.data
  })
  const idSet = new Set(objets.map((o) => o.id))
  if (idSet.size !== objets.length) throw new Error('identifiants en double')
  const adrsObj = objets.filter((o): o is Decision => o.type === 'decision')
  const niveauxEnjeux = new Map(objets.flatMap((o) => (o.type === 'enjeu' ? [[o.id, o.niveau] as const] : [])))
  const problemes: string[] = []
  for (const o of objets) {
    for (const l of o.liens) if (!idSet.has(l.cible)) problemes.push(`${o.id} → ${l.cible} : cible absente`)
    for (const e of erreursCoherence(o, { adrs: adrsObj, niveauxEnjeux })) problemes.push(`${o.id} : ${JSON.stringify(e)}`)
    if (o.type === 'initiative') {
      for (const lot of o.lots) for (const l of lot.liens) if (l.type === 'depend_de' && !idSet.has(l.cible) && !o.lots.some((x) => x.id === l.cible)) problemes.push(`${lot.id} → ${l.cible} : cible absente`)
    }
  }
  if (problemes.length > 0) throw new Error(`jeu incohérent :\n${problemes.join('\n')}`)
  void parOrdre

  // --- Paramétrage ---------------------------------------------------------------------------------------------------------
  const pfLignes = spec.portefeuilles.map((p, i) => `  - code: ${p.code}\n    libelle: ${p.libelle}\n    proprietaire: ${p.proprietaire}\n${p.comite === undefined ? '' : `    instance: ${comitesId[p.comite] ?? ''}\n`}    plafond_p1: ${String(p.plafondP1)}`).join('\n')
  void spec.personnesPortes
  const eq = (e: EquipeSpec): string =>
    `  - { code: ${e.code}, libelle: ${e.libelle}, ${e.pf === null ? '' : `portefeuille: ${e.pf}, `}personnes: ${String(e.personnes)}${e.internes === undefined ? '' : `, internes: ${String(e.internes)}`}${e.coutInternes === undefined ? '' : `, cout_internes: ${String(e.coutInternes)}`}${e.externes === undefined ? '' : `, externes: ${String(e.externes)}`}${e.coutExternes === undefined ? '' : `, cout_externes: ${String(e.coutExternes)}`}${e.debut === undefined ? '' : `, debut: ${e.debut}`}${e.fin === undefined ? '' : `, fin: ${e.fin}`} }`
  const parametragePortefeuilles = `# Portefeuilles, origines et équipes de ${spec.entreprise} (jeu fictif). Rechargé à chaud : aucune relance nécessaire.
origines: [${spec.origines.join(', ')}]
unite_planification: trimestre
horizon_mois: 24
portefeuilles:
${pfLignes}
# Équipes (Paramétrage) : la capacité staffée de chaque portefeuille en ETP se déduit de leurs personnes, trimestre par trimestre.
equipes:
${spec.equipes.map(eq).join('\n')}
# Cycle de validation : noms, attendus et issues des portes sont paramétrables ; le principe des deux portes ne l'est pas.
complexites: [simple, moyenne, complexe]
portes:
  A: { libelle: Opportunité, attendus: [valeur, macro_chiffrage, complexite, archi_simple, portefeuille_origine], issues: [go, ajourne, no_go], instance: comite_portefeuille }
  B: { libelle: Lancement, attendus: [cadrage, chiffrage_ferme, hld, analyse_secu, lots, charge_transverse], issues: [go, go_reserves, ajourne, no_go], instance: comite_dsi, prerequis: avis_architecture, trimestres_fermes: 2 }
adherences:
  seuil: 4
  poids_sans_recouvrement: 2
  poids:
    - { signal: meme_application, poids: 4 }
    - { signal: decommission_croisee, poids: 5 }
    - { signal: meme_gap, poids: 2 }
    - { signal: meme_regle_en_ecart, poids: 2 }
    - { signal: meme_capacite, poids: 1 }
`
  void dateRef
  return { objets, parametragePortefeuilles: parametragePortefeuilles, parametrageEnjeux: `# Enjeux stratégiques : plafond propre au client (1 à 6).\nmax_strategiques: ${String(spec.maxStrategiques)}\n`, ids }
}
