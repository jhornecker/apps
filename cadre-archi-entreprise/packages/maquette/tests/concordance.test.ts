import { copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Objet } from '@cadre/domaine'
import { afterEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
// Ce test est le seul à connaître à la fois le faux serveur et le vrai : il joue le même scénario sur les deux (garde-fou du cycle maquette).
// Il importe les sources par chemin relatif : la règle depcruise `maquette-isolee` interdit seulement à un paquet de production d'importer la maquette.
import { creerServeur } from '../../api/src/index.ts'
import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire,
  RenduFactice, StockageDocumentsMemoire, ZonePreparationMemoire, type Utilisateur,
} from '../../application/src/index.ts'
import { ParametragePortefeuillesFichiers } from '../../adaptateurs/fichiers/src/index.ts'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '../../adaptateurs/xlsx/src/index.ts'
import { LecteurDocumentsFichiers } from '../../adaptateurs/documents/src/index.ts'
import { SortieAgenda, SortieEcheancesInstances } from '../../api/src/sorties.ts'
import jeu from '../src/jeu.json'
import { EXTENSIONS_MAQUETTE } from '../src/composition.ts'
import { creerFauxServeur } from '../src/serveur.ts'

type Reponse = { statut: number; corps: unknown }
type RoleJoue = 'architecte' | 'lecteur'
type Joueur = (methode: 'GET' | 'POST', chemin: string, corps?: unknown, role?: RoleJoue) => Promise<Reponse>

/** Le paramétrage des portefeuilles de la maquette est le fichier des seeds : le vrai serveur le lit tel quel. */
const FICHIER_PORTEFEUILLES = fileURLToPath(new URL('../../../seeds/referentiel/parametrage/portefeuilles.yaml', import.meta.url))
const NB_PORTEFEUILLES = (jeu.portefeuilles as { portefeuilles: unknown[] }).portefeuilles.length

const fauxServeur = (s = creerFauxServeur()): Joueur => {
  return async (methode, chemin, corps, role = 'architecte') => {
    s.definirRole(role)
    try {
      return { statut: 200, corps: await s.fetcher(`/api${chemin}`, { method: methode, ...(corps === undefined ? {} : { body: corps }) }) }
    } catch (e) {
      const { statusCode, data } = e as { statusCode: number; data: unknown }
      return { statut: statusCode, corps: data }
    } finally {
      s.definirRole('architecte')
    }
  }
}

const racines: string[] = []
/** Le vrai serveur lit le rôle de l'appelant dans l'en-tête `authorization` (jeton fictif) ; le jeu fictif de la maquette est chargé dans ses adaptateurs en mémoire. */
const JETONS: Record<RoleJoue, Utilisateur & { jeton: string }> = {
  architecte: { jeton: 'arch', id: 'a.durand', roles: ['architecte'] },
  lecteur: { jeton: 'lec', id: 'l.lecteur', roles: ['lecteur'] },
}
const creerVraiServeur = async () => {
  const racine = await mkdtemp(join(tmpdir(), 'cadre-concordance-'))
  racines.push(racine)
  await mkdir(join(racine, 'parametrage'), { recursive: true })
  await copyFile(FICHIER_PORTEFEUILLES, join(racine, 'parametrage', 'portefeuilles.yaml'))
  const portefeuilles = new ParametragePortefeuillesFichiers(racine)
  const horloge = new HorlogeFixe()
  const index = new IndexMemoire()
  // Les instances que les portefeuilles désignent (`instanceLien`) : les objets du jeu fictif, comme dans la maquette.
  const depot = new DepotObjetsMemoire(horloge)
  // Le jeu fictif entier, comme le faux serveur (sans le scénario d'initialisation, qui ne concerne que le faux) : les applications existent des deux côtés.
  for (const o of jeu.objets as unknown as Objet[]) {
    await depot.ecrire(o, 'seeds')
    await index.indexer(o)
  }
  const serveur = await creerServeur({
    authentifier: async (jeton) => Object.values(JETONS).find((u) => u.jeton === jeton),
    application: {
      depot, index, horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles, ecrivainPortefeuilles: portefeuilles, extensions: EXTENSIONS_MAQUETTE,
    },
  })
  return serveur
}
const vraiServeur = async (): Promise<Joueur> => {
  const serveur = await creerVraiServeur()
  return async (methode, chemin, corps, role = 'architecte') => {
    const r = await serveur.inject({ method: methode, url: chemin, headers: { authorization: `Bearer ${JETONS[role].jeton}` }, ...(corps === undefined ? {} : { payload: corps as object }) })
    return { statut: r.statusCode, corps: r.json() }
  }
}

afterEach(async () => {
  await Promise.all(racines.map((r) => rm(r, { recursive: true, force: true })))
  racines.length = 0
})

/** Le même scénario, joué sur chaque serveur : lire, créer, créer un doublon, modifier, modifier un code inconnu, relire. */
const scenario = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
  const cmd = (nom: string, corps: unknown, role?: RoleJoue) => jouer('POST', `/commandes/${nom}`, corps, role)
  const essai = { code: 'essai', libelle: 'Essai', proprietaire: 'Responsable fictif', instance: 'INS-01', plafondP1: 2 }
  const reponses: Record<string, Reponse> = {}
  reponses['lire'] = await jouer('GET', '/portefeuilles')
  reponses['creer'] = await cmd('creerPortefeuille', essai)
  reponses['creer_doublon'] = await cmd('creerPortefeuille', essai)
  reponses['creer_code_invalide'] = await cmd('creerPortefeuille', { ...essai, code: 'Pas Bon' })
  reponses['modifier'] = await cmd('modifierPortefeuille', { code: 'data', libelle: 'Données', proprietaire: null, instance: 'INS-02', plafondP1: 7 })
  reponses['modifier_inconnu'] = await cmd('modifierPortefeuille', { ...essai, code: 'inconnu' })
  reponses['modifier_plafond_negatif'] = await cmd('modifierPortefeuille', { ...essai, plafondP1: -1 })
  reponses['relire'] = await jouer('GET', '/portefeuilles')
  // Applications. APP-006 n'est touchée par aucun scénario d'initialisation de la maquette (qui ne joue que sur le faux serveur) : son état de départ est le même des deux côtés.
  const nouvelle = { id: 'APP-900', titre: 'Nouvelle appli', statut: 'actuelle', nature: 'saas', hebergement: 'cloud', criticite: 'haute' }
  reponses['app_lire_liste'] = await jouer('GET', '/objets?type=application')
  reponses['app_lire_fiche'] = await jouer('GET', '/objets/APP-006')
  reponses['app_lire_fiche_inconnue'] = await jouer('GET', '/objets/APP-999')
  reponses['app_creer'] = await cmd('mettreAJourApplication', nouvelle)
  reponses['app_modifier'] = await cmd('mettreAJourApplication', { id: 'APP-900', titre: 'Autre titre', version: '2.0', stack: ['Node'] })
  reponses['app_modifier_note_refusee'] = await cmd('mettreAJourApplication', { id: 'APP-006', santeTechnique: 2 })
  reponses['app_modifier_champ_inconnu'] = await cmd('mettreAJourApplication', { id: 'APP-006', inconnu: 1 })
  reponses['app_relire_fiche'] = await jouer('GET', '/objets/APP-900')
  reponses['app_historique'] = await jouer('GET', '/objets/APP-900/historique')
  reponses['app_lecteur_lit_fiche'] = await jouer('GET', '/objets/APP-006', undefined, 'lecteur')
  reponses['app_lecteur_refuse_modifier'] = await cmd('mettreAJourApplication', { id: 'APP-006', titre: 'Interdit' }, 'lecteur')
  reponses['app_lecteur_refuse_creer'] = await cmd('mettreAJourApplication', { ...nouvelle, id: 'APP-901' }, 'lecteur')
  reponses['app_lecteur_refuse_portefeuille'] = await cmd('creerPortefeuille', { ...essai, code: 'lecteur' }, 'lecteur')
  return reponses
}

/** Refus des écrans Initiatives et Lots, indépendants des données : la même entrée donne le même statut, le même code et le même corps sur les deux serveurs. */
const scenarioInitiatives = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
  const cmd = (nom: string, corps: unknown, role?: RoleJoue) => jouer('POST', `/commandes/${nom}`, corps, role)
  const reponses: Record<string, Reponse> = {}
  reponses['creer_categorie_inconnue'] = await cmd('creerInitiative', { titre: 'Essai', categorie: 'nimporte' })
  reponses['creer_titre_vide'] = await cmd('creerInitiative', { titre: '', categorie: 'evolution' })
  reponses['lot_initiative_inconnue'] = await cmd('ajouterLot', { initiative: 'INI-999', titre: 'Lot', livrables: null, dureeTrimestres: null, demarrage: null, equipe: null })
  reponses['lot_entree_inconnue'] = await cmd('ajouterLot', { initiative: 'INI-999', titre: 'Lot', autre: 1 })
  reponses['dependance_sur_soi'] = await cmd('declarerDependance', { source: 'INI-999-L1', cible: 'INI-999-L1' })
  reponses['valeur_hors_echelle'] = await cmd('noterValeur', { id: 'INI-999', valeurMetier: 9, urgence: null, reductionRisque: null, effetLevier: null, taille: null })
  reponses['rattacher_inconnue'] = await cmd('rattacherInitiative', { id: 'INI-999', portefeuille: 'digital', origine: null, dateSouhaitee: null })
  reponses['fiche_inconnue'] = await jouer('GET', '/objets/INI-999')
  // Un rôle sans droit est refusé avant toute absence d'adaptateur (le faux serveur n'a pas de rendu, le vrai en a un factice).
  reponses['lecteur_refuse_generer_dossier'] = await cmd('genererDossier', { initiative: 'INI-001', format: 'pptx' }, 'lecteur')
  // Parcours réussi : créer une initiative, y ajouter deux lots, les lier, relire la fiche et les lots, puis refuser une dépendance sur soi.
  const creee = await cmd('creerInitiative', { titre: 'Initiative d\'essai', categorie: 'evolution' })
  reponses['creer_initiative'] = creee
  const id = (creee.corps as { id?: string }).id ?? 'INI-ABSENTE'
  reponses['ajouter_lot_1'] = await cmd('ajouterLot', { initiative: id, titre: 'Premier lot', livrables: 'Un livrable', dureeTrimestres: 2, demarrage: '2028-T1', equipe: 'Équipe essai' })
  reponses['ajouter_lot_2'] = await cmd('ajouterLot', { initiative: id, titre: 'Second lot', livrables: null, dureeTrimestres: null, demarrage: null, equipe: null })
  reponses['declarer_dependance'] = await cmd('declarerDependance', { source: `${id}-L2`, cible: `${id}-L1` })
  reponses['dependance_sur_soi_lot'] = await cmd('declarerDependance', { source: `${id}-L1`, cible: `${id}-L1` })
  reponses['dependance_sur_soi_initiative'] = await cmd('declarerDependance', { source: id, cible: id })
  reponses['relire_fiche'] = await jouer('GET', `/objets/${id}`)
  reponses['relire_lots'] = await jouer('GET', `/objets/${id}/lots`)
  return reponses
}

/** Matrice des adhérences : la portée est validée par le vrai code des deux côtés ; seuls les refus sont comparés (les données diffèrent par le scénario de la maquette). */
const scenarioAdherences = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
  const reponses: Record<string, Reponse> = {}
  reponses['portee_inconnue'] = await jouer('GET', '/adherences/matrice?portee=nimporte')
  reponses['portee_vide'] = await jouer('GET', '/adherences/matrice?portee=')
  reponses['qualifier_inconnue'] = await jouer('POST', '/commandes/qualifierAdherence', { a: 'INI-998', b: 'INI-999', qualification: 'voisinage', justification: null })
  reponses['matrice_lecteur'] = await jouer('GET', '/adherences/matrice?portee=adherentes', undefined, 'lecteur')
  return reponses
}

/** Matrice des gaps : colonnes, portée et filtres sont validés par le vrai code des deux côtés ; les refus se comparent tels quels, les lectures réussies par leur statut seul (les jeux diffèrent). */
const scenarioGaps = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
  const reponses: Record<string, Reponse> = {}
  reponses['colonnes_inconnues'] = await jouer('GET', '/matrice-gaps?colonnes=nimporte')
  reponses['portee_inconnue'] = await jouer('GET', '/matrice-gaps?portee=nimporte')
  reponses['parametre_inconnu'] = await jouer('GET', '/matrice-gaps?tri=titre')
  reponses['statut_inconnu'] = await jouer('GET', '/matrice-gaps?statuts=brouillon,nimporte')
  reponses['priorite_inconnue'] = await jouer('GET', '/matrice-gaps?priorites=p9')
  reponses['portefeuille_invalide'] = await jouer('GET', '/matrice-gaps?portefeuilles=Mauvais%20Code')
  reponses['tout_voir'] = await jouer('GET', '/matrice-gaps?colonnes=toutes')
  reponses['non_traites'] = await jouer('GET', '/matrice-gaps?portee=non_traites&colonnes=toutes')
  reponses['filtres'] = await jouer('GET', '/matrice-gaps?portefeuilles=digital,finance&statuts=en_instruction,brouillon&priorites=p1,p2')
  reponses['lecteur_filtre'] = await jouer('GET', '/matrice-gaps?portee=non_traites', undefined, 'lecteur')
  return reponses
}

/** Les horloges diffèrent (fixe d'un côté, réglable de l'autre) : les instants ISO sont neutralisés, tout le reste est comparé tel quel. */
const normaliser = (x: unknown): unknown => {
  if (typeof x === 'string') return x.replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g, '<instant>')
  if (Array.isArray(x)) return x.map(normaliser)
  if (x !== null && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, normaliser(v)]))
  return x
}

describe('concordance du faux serveur de la maquette et du vrai serveur', () => {
  it('mêmes refus pour les écritures des écrans Initiatives et Lots', async () => {
    const faux = await scenarioInitiatives(fauxServeur())
    const vrai = await scenarioInitiatives(await vraiServeur())
    expect(Object.keys(faux)).toEqual(Object.keys(vrai))
    for (const etape of Object.keys(vrai)) expect(normaliser(faux[etape]), etape).toEqual(normaliser(vrai[etape]))
    expect(vrai['creer_categorie_inconnue']?.statut).toBe(400)
    expect(vrai['lot_initiative_inconnue']?.statut).toBe(404)
    expect(vrai['lecteur_refuse_generer_dossier']).toMatchObject({ statut: 403, corps: { erreur: { code: 'non_autorise', usecase: 'genererDossier' } } })
    expect(vrai['creer_initiative']?.statut).toBe(200)
    expect(vrai['ajouter_lot_1']?.statut).toBe(200)
    expect(vrai['ajouter_lot_2']?.statut).toBe(200)
    expect(vrai['declarer_dependance']?.statut).toBe(200)
    expect(vrai['dependance_sur_soi_lot']?.statut).toBe(422)
    expect(vrai['dependance_sur_soi_initiative']?.statut).toBe(422)
    expect(vrai['relire_fiche']?.statut).toBe(200)
    expect((vrai['relire_lots']?.corps as { lots: unknown[] }).lots).toHaveLength(2)
  })

  it('même statut d\'orpheline fourni par le serveur sur la fiche d\'une capacité, avant et après rattachement', async () => {
    const lireHierarchie = async (jouer: Joueur, id: string, role?: RoleJoue) => (await jouer('GET', `/objets/${id}`, undefined, role)).corps as { hierarchie: { orpheline: boolean; ancetres: unknown[] } }
    const jouerSur = async (jouer: Joueur) => {
      const avant = { orpheline: await lireHierarchie(jouer, 'CAP-47'), rattachee: await lireHierarchie(jouer, 'CAP-26'), zone: await lireHierarchie(jouer, 'CAP-01'), lecteur: await lireHierarchie(jouer, 'CAP-47', 'lecteur') }
      await jouer('POST', '/commandes/rattacherCapacite', { id: 'CAP-47', parent: 'CAP-01' })
      return { avant, apres: await lireHierarchie(jouer, 'CAP-47') }
    }
    const faux = await jouerSur(fauxServeur())
    const vrai = await jouerSur(await vraiServeur())
    expect(normaliser(faux)).toEqual(normaliser(vrai))
    expect(vrai.avant.orpheline.hierarchie.orpheline).toBe(true)
    expect(vrai.avant.rattachee.hierarchie.orpheline).toBe(false)
    expect(vrai.avant.zone.hierarchie.orpheline).toBe(false)
    expect(vrai.avant.lecteur.hierarchie.orpheline).toBe(true)
    expect(vrai.apres.hierarchie.orpheline).toBe(false)
  })

  it('mêmes refus et mêmes droits pour la portée de la matrice des adhérences', async () => {
    const faux = await scenarioAdherences(fauxServeur())
    const vrai = await scenarioAdherences(await vraiServeur())
    expect(Object.keys(faux)).toEqual(Object.keys(vrai))
    // La lecture réussie rend des données propres à chaque jeu : seul son statut se compare.
    for (const etape of Object.keys(vrai)) expect(normaliser(etape === 'matrice_lecteur' ? faux[etape]?.statut : faux[etape]), etape).toEqual(normaliser(etape === 'matrice_lecteur' ? vrai[etape]?.statut : vrai[etape]))
    expect(vrai['portee_inconnue']?.statut).toBe(400)
    expect(vrai['qualifier_inconnue']?.statut).toBe(404)
    expect(vrai['matrice_lecteur']?.statut).toBe(200)
  })

  it('mêmes refus et mêmes statuts pour les colonnes, la portée et les filtres de la matrice des gaps', async () => {
    const faux = await scenarioGaps(fauxServeur())
    const vrai = await scenarioGaps(await vraiServeur())
    expect(Object.keys(faux)).toEqual(Object.keys(vrai))
    const lectures = ['tout_voir', 'non_traites', 'filtres', 'lecteur_filtre']
    for (const etape of Object.keys(vrai)) expect(normaliser(lectures.includes(etape) ? faux[etape]?.statut : faux[etape]), etape).toEqual(normaliser(lectures.includes(etape) ? vrai[etape]?.statut : vrai[etape]))
    for (const etape of ['colonnes_inconnues', 'portee_inconnue', 'parametre_inconnu', 'statut_inconnu', 'priorite_inconnue', 'portefeuille_invalide']) expect(vrai[etape]?.statut, etape).toBe(400)
    for (const etape of lectures) expect(vrai[etape]?.statut, etape).toBe(200)
    // Les deux serveurs servent la même forme enrichie (sans initiative, portefeuille et priorité des colonnes, choix de portefeuille, total)
    for (const r of [faux, vrai]) {
      const m = r['tout_voir']?.corps as { groupes: { gaps: { sansInitiative: boolean }[] }[]; initiatives: { portefeuille: unknown; priorite: unknown }[]; portefeuilles: unknown[]; totalInitiatives: number }
      expect(typeof m.groupes[0]?.gaps[0]?.sansInitiative).toBe('boolean')
      expect(m.initiatives.length).toBe(m.totalInitiatives)
      expect(m.initiatives[0]).toHaveProperty('priorite')
      expect(m.portefeuilles.length).toBeGreaterThan(0)
    }
  })

  it('même statut, même code d\'erreur, même corps pour le scénario des portefeuilles et des applications', async () => {
    const faux = await scenario(fauxServeur())
    const vrai = await scenario(await vraiServeur())
    expect(Object.keys(faux)).toEqual(Object.keys(vrai))
    for (const etape of Object.keys(vrai)) expect(normaliser(faux[etape]), etape).toEqual(normaliser(vrai[etape]))
    // Garde-fou du garde-fou : le scénario joue bien les cas voulus sur le vrai serveur.
    expect(vrai['creer']?.statut).toBe(200)
    expect(vrai['creer_doublon']).toMatchObject({ statut: 400, corps: { erreur: { code: 'validation', chemin: 'code', detail: 'code_en_double' } } })
    expect(vrai['modifier_inconnu']).toMatchObject({ statut: 404, corps: { erreur: { code: 'objet_introuvable' } } })
    expect((vrai['relire']?.corps as { portefeuilles: unknown[] }).portefeuilles).toHaveLength(NB_PORTEFEUILLES + 1)
    expect(vrai['app_lire_fiche']).toMatchObject({ statut: 200, corps: { objet: { id: 'APP-006' } } })
    expect(vrai['app_creer']?.statut).toBe(200)
    expect(vrai['app_modifier']?.statut).toBe(200)
    expect(vrai['app_modifier_note_refusee']).toMatchObject({ statut: 400, corps: { erreur: { detail: 'modifier_par_retenir_notes' } } })
    expect(vrai['app_lecteur_lit_fiche']?.statut).toBe(200)
    expect(vrai['app_lecteur_refuse_modifier']?.statut).toBe(403)
    expect(vrai['app_lecteur_refuse_creer']?.statut).toBe(403)
  })
})

/** Routes manuelles du faux serveur : réponse simulée validée contre la forme du vrai serveur (ou, pour le BFF, son contrat). */
type Socle = { methode: 'GET' | 'POST'; chemin: string; schema: (vrai: unknown) => z.ZodType }
/** Forme d'une réponse du vrai serveur : tout ce que la maquette renvoie doit exister chez lui, avec le même type ; les listes simulées vides sont admises. */
const formeDe = (vrai: unknown): z.ZodType => {
  if (Array.isArray(vrai)) return z.array(vrai.length > 0 ? formeDe(vrai[0]) : z.unknown())
  if (vrai !== null && typeof vrai === 'object') return z.object(Object.fromEntries(Object.entries(vrai).map(([k, v]) => [k, formeDe(v)]))).partial().strict()
  return vrai === null ? z.null() : z.custom((x) => typeof x === typeof vrai)
}
const ROUTES_SOCLE: Socle[] = [
  { methode: 'GET', chemin: '/api/moi', schema: formeDe },
  { methode: 'GET', chemin: '/api/chat/etat', schema: formeDe },
  // BFF du front : le vrai serveur de l'API ne les porte pas ; leur contrat est celui que lit le front (`utils/session.ts`, `useSession`).
  { methode: 'GET', chemin: '/auth/session', schema: () => z.object({ connecte: z.boolean(), csrf: z.string(), utilisateur: z.object({ nom: z.string() }) }).strict() },
  { methode: 'POST', chemin: '/auth/deconnexion', schema: () => z.object({ redirection: z.string() }).strict() },
]
describe('lectures de l\'écran Instances sur les deux serveurs', () => {
  it('l\'agenda et les échéances ont la forme de leur schéma de sortie, et le même refus pour un type d\'instance inconnu sur les deux', async () => {
    const faux = fauxServeur()
    const vrai = await vraiServeur()
    for (const [chemin, schema] of [['/agenda', SortieAgenda], ['/agenda/echeances', SortieEcheancesInstances]] as const) {
      for (const [nom, joueur] of [['faux', faux], ['vrai', vrai]] as const) {
        const r = await joueur('GET', chemin, undefined, 'lecteur')
        expect(r.statut, `${nom} ${chemin}`).toBe(200)
        expect(schema.safeParse(r.corps).success, `${nom} ${chemin}`).toBe(true)
      }
    }
    const f = (await faux('GET', '/agenda/echeances')).corps as { horizonJours: number; seances: unknown[] }
    const v = (await vrai('GET', '/agenda/echeances')).corps as { horizonJours: number; seances: unknown[] }
    expect(f.horizonJours).toBe(v.horizonJours)
    const refusFaux = await faux('GET', '/agenda?typeInstance=inconnu', undefined, 'lecteur')
    const refusVrai = await vrai('GET', '/agenda?typeInstance=inconnu', undefined, 'lecteur')
    expect(refusVrai.statut).toBeGreaterThanOrEqual(400)
    expect(refusFaux.statut).toBe(refusVrai.statut)
    expect(refusFaux.corps).toEqual(refusVrai.corps)
  })
})

/** Routes jouées dans le scénario : servies par le vrai code de l'API, elles sont de plus comparées réponse par réponse au vrai serveur. */
const ROUTES_REJOUEES = ['GET /api/portefeuilles', 'POST /api/commandes/creerPortefeuille', 'POST /api/commandes/modifierPortefeuille', 'POST /api/commandes/creerInitiative', 'POST /api/commandes/ajouterLot', 'POST /api/commandes/declarerDependance', 'POST /api/commandes/noterValeur', 'POST /api/commandes/rattacherInitiative', 'GET /api/adherences/matrice', 'POST /api/commandes/qualifierAdherence', 'POST /api/commandes/lierInitiative']

/**
 * Routes prévues que le vrai serveur ne porte pas encore : exclues de la concordance, faute de vrai côté à comparer. Leur réponse statique est
 * vérifiée contre le schéma de sortie de `@cadre/application` (tests/adherences.test.ts). À retirer d'ici quand le calcul serveur existera.
 */
const ROUTES_PREVUES_SANS_VRAI_SERVEUR: Record<string, string> = {
  'GET /api/adherences/ordre': 'ordre de construction : exemple statique, le calcul serveur est à écrire (le contrat OrdreConstruction existe déjà)',
}

/** Routes manuelles sans couverture : ni validées comme socle, ni exclues avec une raison écrite. */
const nonCouvertes = (manuelles: string[]): string[] => manuelles.filter((r) => !ROUTES_SOCLE.some((s) => `${s.methode} ${s.chemin}` === r) && !(r in ROUTES_PREVUES_SANS_VRAI_SERVEUR))

/**
 * Comment la couverture s'applique à ce faux serveur : il n'a presque plus de route à lui. Toute route `/api/*` est enregistrée par le vrai code de
 * `@cadre/api` (mêmes entrées, mêmes sorties, mêmes use cases), donc elle ne peut pas s'écarter ; le test exige qu'elle existe bien sur le vrai serveur
 * et que le scénario des portefeuilles soit identique sur les deux. Seules les routes manuelles (BFF, identité, assistant absent) peuvent dériver :
 * chacune doit être validée contre le vrai serveur ou son contrat.
 */
describe('couverture des routes du faux serveur', () => {
  it('chaque route manuelle est validée contre le vrai serveur ou son contrat', async () => {
    expect(nonCouvertes((await creerFauxServeur().routes()).manuelles)).toEqual([])
  })

  it('une route prévue exclue n\'existe vraiment pas encore sur le vrai serveur (sinon, la comparer)', async () => {
    const vrai = await creerVraiServeur()
    for (const r of Object.keys(ROUTES_PREVUES_SANS_VRAI_SERVEUR)) {
      const [methode = '', chemin = ''] = r.split(' ')
      expect(vrai.hasRoute({ method: methode as 'GET' | 'POST', url: chemin.slice('/api'.length) }), r).toBe(false)
      expect(Object.values(ROUTES_PREVUES_SANS_VRAI_SERVEUR).every((raison) => raison.length > 10)).toBe(true)
    }
  })

  it('une route manuelle ajoutée sans couverture est détectée', () => {
    expect(nonCouvertes(['GET /api/nouvelle'])).toEqual(['GET /api/nouvelle'])
  })

  it('chaque route servie depuis l\'API existe sur le vrai serveur, et le scénario ne joue que des routes servies', async () => {
    const { reelles } = await creerFauxServeur().routes()
    expect(reelles.length).toBeGreaterThan(100)
    const vrai = await creerVraiServeur()
    const manquantes = reelles.filter((r) => {
      const [methode = '', chemin = ''] = r.split(' ')
      return !vrai.hasRoute({ method: methode as 'GET' | 'POST', url: chemin.slice('/api'.length) })
    })
    expect(manquantes).toEqual([])
    for (const r of ROUTES_REJOUEES) expect(reelles, r).toContain(r)
  })

  it.each(ROUTES_SOCLE.map((r) => [`${r.methode} ${r.chemin}`, r] as const))('socle %s : réponse simulée conforme', async (_nom, r) => {
    const s = creerFauxServeur()
    const simulee = await s.fetcher(r.chemin, { method: r.methode })
    const vraie = r.chemin.startsWith('/api/') ? (await (await vraiServeur())(r.methode, r.chemin.slice(4))).corps : null
    const verdict = r.schema(vraie).safeParse(simulee)
    expect(verdict.success, JSON.stringify(verdict.error?.issues)).toBe(true)
  })
})
