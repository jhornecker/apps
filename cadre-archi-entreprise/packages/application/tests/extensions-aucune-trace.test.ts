import { CLES_BUDGET_DECISION, CLES_BUDGET_INITIATIVE, CLES_CAPACITE_INITIATIVE, CLES_CAPACITE_LOT, CLES_CAPACITE_SCENARIO, type Cliche, type Extension, type ExerciceId, type IniId, type InstanceId, type Result, type ScnId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  acterSnapshot, importerTranscription, ouvrirExerciceSuivant, composerUseCases, masquerExtensions, ParametragePortefeuillesMemoire, prendreSnapshot, SourceTranscriptionsMemoire,
  sourcesApplication, versOctets, type DepsApplication,
} from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

/**
 * Test de propriété de « extension inactive, aucune trace » : un référentiel dont TOUS les objets portent des valeurs d'extension
 * (initiatives, lots, scénarios, clichés, décision d'arbitrage, exercice), lu extensions inactives par CHAQUE use case de lecture de la
 * composition. Aucune sortie, parcourue récursivement, ne contient une clé d'extension ni un objet de type réservé. La sortie est celle
 * que voit l'appelant : valeur du use case passée par le point unique de masquage (`masquerExtensions`, appelé par l'API et le chat/MCP).
 */

const TOUTES: readonly Extension[] = ['architecture', 'capacite', 'budget']
const CLES = new Set<string>([...CLES_CAPACITE_INITIATIVE, ...CLES_CAPACITE_LOT, ...CLES_CAPACITE_SCENARIO, ...CLES_BUDGET_INITIATIVE, ...CLES_BUDGET_DECISION])
const EXE = 'EXE-2027' as ExerciceId
const INI = 'INI-001' as IniId
const SCN = 'SCN-001' as ScnId
const REV = 'INS-01' as InstanceId
const PTF = new ParametragePortefeuillesMemoire({
  portefeuilles: [{ code: 'digital', libelle: 'Digital' }],
  parametresCaf: { devNominal: 3, devMax: 5 },
  equipesTransverses: [{ code: 'archi', capaciteJTrimestre: 110, mode: 'pourcentage', valeurs: { simple: 10, moyenne: 15, complexe: 20 } }],
})
const sous = [{ montant: 480_000, nature: 'capex' as const, source: 'interne' as const }]
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}

/** Initiative qui porte toutes les clés d'extension, avec deux lots chiffrés. */
const initiative = (id: string, surcharge: object = {}) =>
  objets.initiative({
    id, portefeuille: 'digital', statut: 'en_instruction', titre: `Initiative ${id}`, dateSouhaitee: '2027-T1',
    taille: 'L', chargeJh: 300, confiance: 'moyenne', accompagnementPct: 20,
    chargeTransverse: [{ equipe: 'archi', pourcentage: 10, jours: null, justification: 'Cadrage' }],
    sousEnveloppes: sous, coutTotalAlloue: 400_000, run: { annuel: 50_000, debut: 'livraison', nature: 'licences' }, demarrage: '2027-T1',
    etalement: { exercice: EXE, build: 300_000 }, statutBudget: 'qualifiee', transversesPct: { archi: 5 }, annotationArbitrage: 'Note d’arbitrage',
    compteurLots: 2,
    lots: [
      { id: `${id}-L1`, titre: 'Socle', statut: 'a_planifier', dureeTrimestres: 2, taille: 'M', chargeJh: 100, confiance: 'haute' },
      { id: `${id}-L2`, titre: 'Déploiement', statut: 'a_planifier', dureeTrimestres: 1, taille: 'S', chargeJh: 40, confiance: 'faible' },
    ],
    ...surcharge,
  })

/** Le référentiel : budget et capacité sont actifs le temps de le construire, puis le même dépôt est relu extensions inactives. */
const monter = async () => {
  const m = monde(['architecte'])
  await m.poser(
    objets.exercice({ portefeuilles: [{ portefeuille: 'digital', enveloppe: 900_000, tj: null, capaciteEtp: 3 }], transverses: [{ code: 'pmo', libelle: null, pourcentage: 2, capaciteEtp: 1.5, active: true }], campagnes: [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }] }),
    initiative('INI-001'), initiative('INI-002', { dateSouhaitee: '2027-T2', campagneRetenue: 'EXE-2027-A', resteAFaire: { exercice: EXE, arrete: '2026-T4', passe: [] } }),
    objets.scenario({
      id: SCN, portefeuille: 'digital', statut: 'brouillon',
      placements: [{ lot: 'INI-001-L1', debut: '2027-T1', duree: 2 }, { lot: 'INI-001-L2', debut: '2027-T3', duree: 1 }, { lot: 'INI-002-L1', debut: '2027-T2', duree: 2 }],
      squads: [{ code: 'D3', debut: '2027-01', fin: '2027-12', gabarit: null, pretePar: null, decision: null }],
    }),
    objets.scenario({
      id: 'SCN-002', portefeuille: 'digital', statut: 'brouillon', placements: [{ lot: 'INI-001-L1', debut: '2027-T2', duree: 2 }],
      squads: [{ code: 'D4', debut: '2027-04', fin: '2028-03', gabarit: null, pretePar: null, decision: null }],
    }),
    objets.revue({ id: REV, typeInstance: 'comite_portefeuille', organe: null, titre: 'Comité', date: '2027-01-12' }),
    objets.application(), objets.technologie(), objets.regle(), objets.enjeu(), objets.gap(), objets.adr(),
    objets.evaluation({ graphe: { elements: [{ cle: 'a', type: 'conteneur', nom: 'A' }, { cle: 'b', type: 'conteneur', nom: 'B' }], echanges: [{ cle: 'x', de: 'a', vers: 'b', mode: 'batch', libelle: 'X' }] } }),
  )
  const actives = { ...m.deps, extensions: TOUTES, portefeuilles: PTF }
  m.horloge.avancer(60)
  const photo = ok(await prendreSnapshot(actives)({ exercice: EXE, nom: 'Photo' }))
  m.horloge.avancer(60)
  ok(await acterSnapshot(actives)({ id: photo.id, seance: REV, titre: 'Arbitrage' }))
  m.horloge.avancer(60)
  const libre = ok(await prendreSnapshot(actives)({ exercice: EXE, nom: 'Libre' }))
  // Un cliché de plus qui porte un verdict de capacité (extension Capacité active à sa prise).
  const cliche = await m.deps.cliches.lire(photo.id)
  if (cliche === undefined) throw new Error('cliché')
  const avecVerdict: Cliche = { ...cliche, id: 'CLI-2026-90' as Cliche['id'], nature: 'manuel', officiel: false, restaure: null, verdicts: [{ portefeuille: 'digital', verdict: 'ne_rentre_pas' }] }
  ok(await m.deps.cliches.ajouter(avecVerdict))
  // Une seconde version de l'initiative : l'historique et la comparaison de versions ont quelque chose à lire.
  m.horloge.avancer(60)
  await m.poser(initiative('INI-001', { titre: 'Initiative INI-001 révisée', taille: 'XL', coutTotalAlloue: 350_000 }))
  return { m, photo: photo.id as string, libre: libre.id as string }
}

type Cas = ReturnType<typeof composerUseCases>
type Lanceur = (c: Cas) => Promise<Result<unknown, unknown>> | Result<unknown, unknown>
const SELECTION = { selection: [{ portefeuille: 'digital', choix: 'souhaite' as const }] }

/** Verbes des use cases de lecture : tout le reste de la composition doit être un verbe d'écriture connu (voir le garde). */
const LECTURE = /^(lire|lister|comparer|preparer|previsualiser|chercher|rechercher|consulter|obtenir|exporter(Capacite|Roadmap|Referentiel|NotationParc)$|telecharger|alertes|apercu|flash$|matrice|carte|decisionsEnAttente$)/
const ECRITURE = /^(creer|cloturer|positionner|synchroniser|definir|ajouter|retirer|retenir|modifier|changer|supprimer|rattacher|lier|evaluer|classer|renseigner|repondre|envoyer|joindre|decider|desinscrire|inscrire|soumettre|remplacer|proposer|planifier|valider|clore|gerer|redi?ger|accepter|ouvrir|lever|mettre|importer|extraire|arbitrer|corriger|fusionner|rejeter|configurer|generer|regenerer|qualifier|enregistrer|placer|prendre|restaurer|reviser|rouvrir|reprendre|acter|appliquer|reindexer|abandonner|reactiver|declarer|noter|demander|marquer|annuler|confirmer|deposer|supprimer|lancer|trancher|ecarter)/

/**
 * Entrées plausibles des use cases de lecture. Un use case de lecture de la composition absent de cette table fait échouer le test.
 * `null` : non appelé, avec sa raison.
 */
const ENTREES = (photo: string, libre: string): Record<string, Lanceur | string> => ({
  lireFiche: (c) => c.lireFiche({ id: INI }),
  listerObjets: (c) => c.listerObjets({ type: 'initiative' }),
  rechercher: (c) => c.rechercher({ texte: 'Initiative' }),
  chercherReferences: (c) => c.chercherReferences({ texte: 'INI', types: ['initiative', 'decision', 'instance'] }),
  flash: (c) => c.flash(),
  matriceGaps: (c) => c.matriceGaps(),
  carteCapacites: (c) => c.carteCapacites(),
  matriceTime: (c) => c.matriceTime(),
  lireNotationApplication: (c) => c.lireNotationApplication({ id: objets.application().id }),
  lireSeuilsNotation: (c) => c.lireSeuilsNotation(),
  lireNotationParc: (c) => c.lireNotationParc(),
  lireCarteTime: (c) => c.lireCarteTime(),
  lireOngletNotation: (c) => c.lireOngletNotation({ id: objets.application().id }),
  apercuNotation: (c) => c.apercuNotation({ id: objets.application().id }),
  lireSyntheseNotation: (c) => c.lireSyntheseNotation({ id: objets.application().id }),
  lireCatalogueTechnologies: (c) => c.lireCatalogueTechnologies(),
  lireTechnologie: (c) => c.lireTechnologie({ id: 'TEC-001' }),
  lireCorrespondancesStack: (c) => c.lireCorrespondancesStack({ id: objets.application().id }),
  lireSynchronisationTechnologies: (c) => c.lireSynchronisationTechnologies(),
  lireEcranTechnologies: (c) => c.lireEcranTechnologies({}),
  rechercherProduitsEndoflife: (c) => c.rechercherProduitsEndoflife({ nom: 'Node.js', q: 'nod' }),
  lireEcranSeuils: (c) => c.lireEcranSeuils(),
  apercuSeuilsNotation: (c) => c.apercuSeuilsNotation({}),
  lireNoteArchitecture: (c) => c.lireNoteArchitecture({ id: objets.application().id }),
  lireEvaluation: (c) => c.lireEvaluation({ id: 'EVA-001' }),
  listerEvaluations: (c) => c.listerEvaluations({ application: objets.application().id }),
  lireOngletEvaluations: (c) => c.lireOngletEvaluations({ id: objets.application().id }),
  telechargerSchemaEvaluation: (c) => c.telechargerSchemaEvaluation({ id: 'EVA-001', niveau: 'c2' }),
  decisionsEnAttente: (c) => c.decisionsEnAttente({ groupe: 'instance' }),
  lirePortefeuilles: (c) => c.lirePortefeuilles(),
  alertesInitiative: (c) => c.alertesInitiative({ id: INI }),
  listerLots: (c) => c.listerLots({}),
  lireLotsInitiative: (c) => c.lireLotsInitiative({ id: INI }),
  lireDependancesInitiative: (c) => c.lireDependancesInitiative({ id: INI }),
  lireDependancesNonTenues: (c) => c.lireDependancesNonTenues({}),
  lireAdherences: (c) => c.lireAdherences({}),
  lireParametrageAdherences: (c) => c.lireParametrageAdherences(),
  lireMatriceAdherences: (c) => c.lireMatriceAdherences({}),
  lirePriorisation: (c) => c.lirePriorisation({ portefeuille: 'digital' }),
  listerScenarios: (c) => c.listerScenarios({}),
  lireScenario: (c) => c.lireScenario({ id: SCN }),
  lirePlanification: (c) => c.lirePlanification({ scenario: SCN }),
  lireRoadmap: (c) => c.lireRoadmap(SELECTION),
  lireRoadmapVues: (c) => c.lireRoadmapVues(SELECTION),
  listerCompositions: (c) => c.listerCompositions(),
  listerCliches: (c) => c.listerCliches(),
  lireCliche: (c) => c.lireCliche({ id: 'CLI-2026-90' }),
  comparerAvecCliche: (c) => c.comparerAvecCliche({ id: 'CLI-2026-90', ...SELECTION }),
  lireValidation: (c) => c.lireValidation({ id: INI }),
  apercuValeur: (c) => c.apercuValeur({ id: INI }),
  lireAlertesDecision: (c) => c.lireAlertesDecision({ id: 'ADR-001' as never }),
  lireGestesDecision: (c) => c.lireGestesDecision({ id: 'ADR-001' as never }),
  lireAgenda: (c) => c.lireAgenda({}),
  lireExtensions: (c) => c.lireExtensions(),
  listerVersions: (c) => c.listerVersions({ id: INI }),
  comparerVersions: async (c) => {
    const v = ok(await c.listerVersions({ id: INI }))
    return c.comparerVersions({ id: INI, refA: v[0]?.ref ?? '', refB: v[v.length - 1]?.ref ?? '' })
  },
  lireHistoriqueObjet: (c) => c.lireHistoriqueObjet({ id: INI }),
  lireSchema: (c) => c.lireSchema({ initiative: INI, niveau: 'c1' }),
  lireJurisprudence: (c) => c.lireJurisprudence({ id: 'ADR-001' as never }),
  lireInvitationRevue: (c) => c.lireInvitationRevue({ revue: REV }),
  lireTranscriptionRevue: (c) => c.lireTranscriptionRevue({ revue: REV }),
  lirePropositionsRevue: (c) => c.lirePropositionsRevue({ revue: REV }),
  lireReglagesNotifications: (c) => c.lireReglagesNotifications(),
  lirePreferencesNotifications: (c) => c.lirePreferencesNotifications(),
  lireLicence: (c) => c.lireLicence(),
  lireSante: (c) => c.lireSante({}),
  // Extension Capacité et Budget : gardées par `exiger…` (réponse `extension_inactive`) ; l'appel avec les extensions actives prouve l'entrée.
  lireParametresCapacite: (c) => c.lireParametresCapacite(),
  lireCapacite: (c) => c.lireCapacite({ scenario: SCN }),
  comparerCapacite: (c) => c.comparerCapacite({ scenarios: [SCN, 'SCN-002'] }),
  lireLissage: (c) => c.lireLissage({ scenario: SCN }),
  lireTransverse: (c) => c.lireTransverse({ scenario: SCN }),
  lireCapacitaireSquads: (c) => c.lireCapacitaireSquads({ scenario: SCN }),
  lireCapacitaireRoadmap: (c) => c.lireCapacitaireRoadmap(SELECTION),
  listerExercices: (c) => c.listerExercices(),
  lireExercice: (c) => c.lireExercice({ id: EXE }),
  lireMontantsInitiative: (c) => c.lireMontantsInitiative({ id: INI, exercice: EXE }),
  listerMontantsExercice: (c) => c.listerMontantsExercice({ exercice: EXE }),
  lireRoadmapCampagne: (c) => c.lireRoadmapCampagne({ exercice: EXE }),
  lireRoadmapBudget: (c) => c.lireRoadmapBudget({ exercice: EXE }),
  lireRoadmapCapacitaire: (c) => c.lireRoadmapCapacitaire({ exercice: EXE }),
  previsualiserPassageExercice: (c) => c.previsualiserPassageExercice({ exercice: EXE }),
  previsualiserArbitrage: (c) => c.previsualiserArbitrage({ id: INI, exercice: EXE, coutTotal: 1 }),
  lireFicheArbitrage: (c) => c.lireFicheArbitrage({ id: INI, exercice: EXE }),
  listerSynthesesCampagnes: (c) => c.listerSynthesesCampagnes({ exercice: EXE }),
  lireGrilleCampagne: (c) => c.lireGrilleCampagne({ campagne: 'EXE-2027-A' }),
  lireSyntheseCampagne: (c) => c.lireSyntheseCampagne({ campagne: 'EXE-2027-A' }),
  lireCoutValeurCampagne: (c) => c.lireCoutValeurCampagne({ campagne: 'EXE-2027-A' }),
  previsualiserCloture: (c) => c.previsualiserCloture({ campagne: 'EXE-2027-A' }),
  previsualiserOuvertureCampagne: (c) => c.previsualiserOuvertureCampagne({ exercice: EXE, nature: 'periode', debut: 2 }),
  previsualiserResteAFaire: (c) => c.previsualiserResteAFaire({ id: 'INI-002' as IniId, exercice: EXE }),
  listerHistoriqueExercice: (c) => c.listerHistoriqueExercice({ exercice: EXE }),
  listerSnapshots: (c) => c.listerSnapshots({ exercice: EXE }),
  comparerSnapshot: (c) => c.comparerSnapshot({ id: photo }),
  listerCampagnes: (c) => c.listerCampagnes({ exercice: EXE }),
  listerRepriseEngagees: (c) => c.listerRepriseEngagees({ exercice: EXE }),
  previsualiserActe: (c) => c.previsualiserActe({ id: libre }),
  listerArbitragesBudgetaires: (c) => c.listerArbitragesBudgetaires({ exercice: EXE }),
  exporterCapacite: 'classeur xlsx (octets) via un port d\'écriture de classeur : non JSON ; ses données viennent de lireCapacite, couvert',
  exporterNotationParc: 'classeur xlsx (octets) : non JSON ; ses données viennent de lireNotationParc, couvert',
  previsualiserImportNotation: 'sortie = analyse d\'un classeur fourni par l\'appelant (octets), aucune donnée des extensions',
  previsualiserImportCapacite: 'sortie = analyse d\'un classeur fourni par l\'appelant (octets), aucune donnée du référentiel',
  // Hors référentiel ou sans objet d'extension.
  lireEtatChat: 'état du chat (fournisseur, limites) : aucune donnée du référentiel',
  listerConversations: 'conversations de l\'utilisateur : le chat masque lui-même les sorties d\'outils (registre)',
  lireConversation: 'idem listerConversations',
  telechargerPieceJointe: 'octets d\'un fichier joint : aucun objet JSON',
  exporterReferentiel: 'archive d\'export (octets) via un port d\'export : non JSON',
  exporterRoadmap: 'classeur xlsx (octets) : non JSON ; ses données viennent de lireRoadmapVues, couvert',
  preparerDossierPorte: 'génère un document via le port de rendu à partir d\'un dossier : octets',
  obtenirGabarit: 'gabarit d\'import vide (octets)',
  listerLotsImport: 'lots d\'import déposés par l\'appelant : aucun objet du référentiel',
  lireLotImport: 'idem listerLotsImport',
  lireFournisseursTranscription: 'liste des fournisseurs configurés : aucun objet du référentiel',
  consulterConnaissance: 'base de connaissance externe (port) : aucun objet du référentiel',
})

/** Homonymes légitimes : clé de même nom qu'une clé d'extension mais sans donnée d'extension (à justifier ici). */
const HOMONYMES: Readonly<Record<string, readonly string[]>> = {
  // `demarrage` du lot = date souhaitée de l'initiative (planification), pas le trimestre de démarrage arbitré du budget.
  lireLotsInitiative: ['demarrage'],
  // `confiance` d'un élément ou d'un échange du graphe d'évaluation (UX-E10-F07) : confiance dans la source, pas celle du chiffrage.
  lireEvaluation: ['confiance'],
}

/** Parcourt une valeur JSON et relève chaque clé d'extension et chaque objet de type réservé. */
const fuites = (valeur: unknown, chemin = '$'): string[] => {
  if (valeur instanceof Uint8Array || valeur === null || typeof valeur !== 'object') return []
  if (Array.isArray(valeur)) return valeur.flatMap((v, i) => fuites(v, `${chemin}[${i}]`))
  const o = valeur as Record<string, unknown>
  const trouvees: string[] = []
  for (const [k, v] of Object.entries(o)) {
    if (CLES.has(k)) trouvees.push(`${chemin}.${k}`)
    trouvees.push(...fuites(v, `${chemin}.${k}`))
  }
  if (o['type'] === 'exercice') trouvees.push(`${chemin} (type exercice)`)
  if (o['type'] === 'decision' && (o['typeDecision'] === 'arbitrage_budgetaire' || 'arbitrageBudgetaire' in o)) trouvees.push(`${chemin} (décision arbitrage_budgetaire)`)
  if (o['typeDecision'] === 'arbitrage_budgetaire') trouvees.push(`${chemin} (typeDecision arbitrage_budgetaire)`)
  return trouvees
}

const composer = (m: Monde, extensions: readonly Extension[] | undefined): Cas =>
  composerUseCases({ ...m.deps, portefeuilles: PTF, ...(extensions === undefined ? {} : { extensions }) } as DepsApplication)

describe('extensions inactives : aucune trace dans la sortie d\'aucune lecture', () => {
  it('garde : chaque use case de la composition est classé lecture ou écriture (un nouveau verbe force le classement)', async () => {
    const { m, photo, libre } = await monter()
    const noms = Object.keys(composer(m, undefined))
    const inconnus = noms.filter((n) => !LECTURE.test(n) && !ECRITURE.test(n))
    expect(inconnus, 'use cases ni lecture ni écriture : les classer dans LECTURE ou ECRITURE').toEqual([])
    const lectures = noms.filter((n) => LECTURE.test(n))
    expect(lectures.filter((n) => !(n in ENTREES(photo, libre))), 'lectures sans entrée plausible dans ENTREES').toEqual([])
    expect(Object.keys(ENTREES(photo, libre)).filter((n) => !noms.includes(n)), 'entrées pour un use case qui n\'existe plus').toEqual([])
  })

  it('le test n\'est pas vide : extensions actives, la fiche et la roadmap portent bien les clés d\'extension', async () => {
    const { m } = await monter()
    const cas = composer(m, TOUTES)
    expect(fuites(ok(await cas.lireFiche({ id: INI }))).length).toBeGreaterThan(5)
    expect(fuites(ok(await cas.lireScenario({ id: SCN }))).length).toBeGreaterThan(0)
    expect(fuites(ok(await cas.lireFiche({ id: EXE }))).length).toBeGreaterThan(0)
  })

  it('chaque lecture : entrée plausible (prouvée extensions actives), puis aucune fuite extensions inactives', async () => {
    const { m, photo, libre } = await monter()
    const actives = composer(m, TOUTES)
    const inactives = composer(m, undefined)
    const nonAppeles: string[] = []
    const lectures = Object.keys(inactives).filter((n) => LECTURE.test(n))
    for (const nom of lectures) {
      const entree = ENTREES(photo, libre)[nom]
      if (typeof entree !== 'function') {
        nonAppeles.push(nom)
        continue
      }
      // Preuve que l'entrée est plausible : la lecture réussit extensions actives.
      const avec = await entree(actives)
      expect(avec.ok, `${nom} échoue avec toutes les extensions : ${JSON.stringify(avec)}`).toBe(true)
      const sans = await entree(inactives)
      if (!sans.ok) {
        expect(['extension_inactive', 'objet_introuvable'], `${nom} : ${JSON.stringify(sans)}`).toContain((sans.erreur as { code: string }).code)
        continue
      }
      expect(fuites(masquerExtensions(sans.valeur, ['architecture'])).filter((f) => !(HOMONYMES[nom] ?? []).some((h) => f.endsWith(`.${h}`))), nom).toEqual([])
    }
    expect(nonAppeles.length).toBeGreaterThan(0)
  })

  it('un cliché pris avec les extensions ne montre ni verdict de capacité ni contenu budget, extensions inactives', async () => {
    const { m } = await monter()
    const lu = ok(await composer(m, undefined).lireCliche({ id: 'CLI-2026-90' }))
    expect(lu.verdicts).toEqual([])
    expect(lu.budget).toBeNull()
    const compare = ok(await composer(m, undefined).comparerAvecCliche({ id: 'CLI-2026-90', ...SELECTION }))
    expect(JSON.stringify(compare)).not.toContain('ne_rentre_pas')
    // Capacité active, Budget inactif : le verdict reste lisible.
    expect(ok(await composer(m, ['architecture', 'capacite']).lireCliche({ id: 'CLI-2026-90' })).verdicts).toHaveLength(1)
  })

  // Budget actif, Capacité inactive : l'exercice et ses lectures ne montrent aucun ETP (le passage d'exercice les recopie, il ne les montre pas).
  const ETP = new Set(['capaciteEtp', 'poolEtp', 'chargeEtp'])
  const fuitesEtp = (valeur: unknown, chemin = '$'): string[] => {
    if (valeur instanceof Uint8Array || valeur === null || typeof valeur !== 'object') return []
    if (Array.isArray(valeur)) return valeur.flatMap((v, i) => fuitesEtp(v, `${chemin}[${i}]`))
    return Object.entries(valeur as Record<string, unknown>).flatMap(([k, v]) => (ETP.has(k) && v !== null && v !== undefined ? [`${chemin}.${k}`] : fuitesEtp(v, `${chemin}.${k}`)))
  }

  it('Budget actif, Capacité inactive : aucune lecture ne montre d\'ETP', async () => {
    const { m, photo, libre } = await monter()
    const actives = composer(m, TOUTES)
    const budgetSeul = composer(m, ['architecture', 'budget'])
    expect(fuitesEtp(ok(await actives.previsualiserPassageExercice({ exercice: EXE }))).length, 'le test n\'est pas vide').toBeGreaterThan(0)
    for (const [nom, entree] of Object.entries(ENTREES(photo, libre))) {
      if (typeof entree !== 'function' || !/(Exercice|Roadmap|Budget|Montants|Snapshot|Cliche|Arbitrage|Passage|Campagne|Fiche)/.test(nom)) continue
      const sans = await entree(budgetSeul)
      if (!sans.ok) continue
      expect(fuitesEtp(masquerExtensions(sans.valeur, ['architecture', 'budget'])), nom).toEqual([])
    }
  })

  it('Budget actif, Capacité inactive : la commande de passage ne montre pas d\'ETP dans sa sortie, N+1 les garde', async () => {
    const { m } = await monter()
    const r = ok(await ouvrirExerciceSuivant({ ...m.deps, extensions: ['architecture', 'budget'] as const, portefeuilles: PTF })({ exercice: EXE, titre: 'Budget 2028' }))
    expect(fuitesEtp(masquerExtensions(r, ['architecture', 'budget']))).toEqual([])
    const suivant = await m.depot.lire('EXE-2028' as never)
    expect(suivant.ok && JSON.stringify(suivant.valeur)).toContain('"capaciteEtp":3')
  })

  it('Architecture inactive : l\'assistant de notation ne lit ni NC ni transcription de revue d\'architecture (audit M2)', async () => {
    const m = monde(['architecte'])
    const revue = objets.revue({ statut: 'ordre_du_jour_valide' })
    await m.poser(objets.application(), revue, objets.nc({ liens: [{ type: 'concerne', cible: 'APP-001' }] }))
    const lue = { reference: 'r-1', intervenants: ['Alice Martin'], segments: [{ locuteur: 'Alice Martin', debut: '00:00:05', texte: 'APP-001 : le couplage par fichier reste.' }] }
    const deps = { ...m.deps, extensions: TOUTES, transcriptions: { manuel: new SourceTranscriptionsMemoire('manuel', lue) } }
    ok(await importerTranscription(deps)({ revue: revue.id as InstanceId, fournisseur: 'manuel', fichier: { nom: 'seance.vtt', contenu: versOctets('x') } }))
    const lire = async (extensions: readonly Extension[]) => {
      const lu = await m.depot.lire(objets.application().id)
      if (!lu.ok || lu.valeur.type !== 'application') throw new Error('application')
      return sourcesApplication({ ...m.deps, extensions }, lu.valeur, '2026-12-07')
    }
    const avec = await lire(TOUTES)
    expect(avec.sources.map((x) => x.nature), 'le test n\'est pas vide').toEqual(['fiche', 'transcription'])
    expect(avec.donnees[0]?.contenu).toContain('NC-001')
    const sans = await lire(['capacite', 'budget'])
    expect(sans.sources.map((x) => x.nature)).toEqual(['fiche'])
    expect(sans.donnees.map((d) => d.contenu).join('\n')).not.toMatch(/NC-001|Non-conformités|NC proposées|couplage/)
  })
})
