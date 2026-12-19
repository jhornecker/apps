import { traduireAncienChemin } from '../../api/src/anciens-chemins.ts'
import { CHEMINS, requeteDeCommande } from '../../api/src/chemins.ts'
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
// Ce test est le seul à connaître à la fois le faux serveur et le vrai : il joue le même scénario sur les deux (garde-fou du cycle maquette).
// Il importe les sources par chemin relatif : la règle depcruise `maquette-isolee` interdit seulement à un paquet de production d'importer la maquette.
import { creerServeur } from '../../api/src/index.ts'
import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire,
  RenduFactice, StockageDocumentsMemoire, ZonePreparationMemoire, NomsPersonnesAnnuaire, CorrespondancePersonnesMemoire, type Utilisateur,
} from '../../application/src/index.ts'
import { OrdreConstruction, ParametragePortefeuillesMemoire } from '../../application/src/index.ts'
import { ParametragePerimetresFichiers, JournalVisitesFichiers, ParametragePortefeuillesFichiers } from '../../adaptateurs/fichiers/src/index.ts'
import { stringify } from 'yaml'
import { EcrivainCsv, EcrivainXlsx, FabriqueGabaritsXlsx, LecteurXlsx } from '../../adaptateurs/xlsx/src/index.ts'
import { LecteurDocumentsFichiers } from '../../adaptateurs/documents/src/index.ts'
import { SortieAgenda, SortieEcheancesInstances, SortieEquipes, SortieFlashProfil } from '../../api/src/sorties.ts'
import { LectureRoadmap, LectureTjm } from '../../application/src/index.ts'
import jeu from '../src/jeu.json'
import { EXTENSIONS_MAQUETTE } from '../src/composition.ts'
import { creerAnnuaireMaquette } from '../src/donnees-utilisateurs.ts'
import { creerFauxServeur } from '../src/serveur.ts'
import { objetsDuJeu } from '../src/jeu-objets.ts'
import { genererSeedsTemporaires } from '../../api/tests/seeds-generes.ts'

type Reponse = { statut: number; corps: unknown }
type RoleJoue = 'architecte' | 'decideur' | 'porteur' | 'lecteur'
type Joueur = (methode: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', chemin: string, corps?: unknown, role?: RoleJoue) => Promise<Reponse>

/** Le paramétrage des portefeuilles de la maquette est le fichier des seeds : le vrai serveur le lit tel quel. */
const FICHIER_PORTEFEUILLES = join(await genererSeedsTemporaires(), 'parametrage', 'portefeuilles.yaml')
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
  decideur: { jeton: 'dec', id: 'd.decideur', roles: ['decideur'] },
  porteur: { jeton: 'por', id: 'p.porteur', roles: ['porteur'] },
  lecteur: { jeton: 'lec', id: 'l.lecteur', roles: ['lecteur'] },
}
/**
 * `equipes` : le vrai serveur de production n'écrit pas encore les équipes dans le fichier `portefeuilles.yaml` (adaptateur à venir) ; le scénario des équipes
 * rejoue donc les vrais use cases et les vraies routes sur le paramétrage en mémoire (même port, autre adaptateur).
 */
const creerVraiServeur = async (equipes = false) => {
  const racine = await mkdtemp(join(tmpdir(), 'cadre-concordance-'))
  racines.push(racine)
  await mkdir(join(racine, 'parametrage'), { recursive: true })
  await copyFile(FICHIER_PORTEFEUILLES, join(racine, 'parametrage', 'portefeuilles.yaml'))
  // Les périmètres du jeu fictif (seeds), posés sur les identifiants des jetons du vrai serveur : le manager est le porteur, le directeur est le lecteur.
  const identifiants: Record<string, string> = { 'm.martin': JETONS.porteur.id, 'k.leroy': JETONS.lecteur.id }
  const declares = (jeu.perimetres as { utilisateurs: { id: string }[] }).utilisateurs.map((u) => ({ ...u, id: identifiants[u.id] ?? u.id }))
  await writeFile(join(racine, 'parametrage', 'perimetres.yaml'), stringify({ utilisateurs: declares }), 'utf8')
  const portefeuilles = equipes ? new ParametragePortefeuillesMemoire(jeu.portefeuilles) : new ParametragePortefeuillesFichiers(racine)
  const horloge = new HorlogeFixe()
  const index = new IndexMemoire()
  // Les instances que les portefeuilles désignent (`instanceLien`) : les objets du jeu fictif, comme dans la maquette.
  const depot = new DepotObjetsMemoire(horloge)
  // Le jeu fictif entier, comme le faux serveur (sans le scénario d'initialisation, qui ne concerne que le faux) : les applications existent des deux côtés.
  for (const o of objetsDuJeu()) {
    await depot.ecrire(o, 'seeds')
    await index.indexer(o)
  }
  const serveur = await creerServeur({
    authentifier: async (jeton) => Object.values(JETONS).find((u) => u.jeton === jeton),
    application: {
      depot, index, horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles, perimetres: new ParametragePerimetresFichiers(racine), visites: new JournalVisitesFichiers(racine), ecrivainPortefeuilles: portefeuilles, ecrivainTjm: portefeuilles, ...(equipes ? { ecrivainEquipes: portefeuilles as ParametragePortefeuillesMemoire } : {}), extensions: EXTENSIONS_MAQUETTE,
      ecrivain: new EcrivainXlsx(), ecrivainCsv: new EcrivainCsv(),
      // Les noms viennent de l'annuaire, comme dans la maquette (un seul registre de personnes).
      nomsPersonnes: new NomsPersonnesAnnuaire(creerAnnuaireMaquette(), new CorrespondancePersonnesMemoire()),
    },
  })
  return serveur
}
const vraiServeur = async (equipes = false): Promise<Joueur> => {
  const serveur = await creerVraiServeur(equipes)
  return async (methodeDemandee, cheminDemande, corpsDemande, role = 'architecte') => {
    // Le scénario parle par nom de commande (`POST /commandes/<nom>`) : le vrai serveur la reçoit sur son chemin par ressource.
    const nom = methodeDemandee === 'POST' && cheminDemande.startsWith('/commandes/') ? cheminDemande.slice('/commandes/'.length) : ''
    const c = nom in CHEMINS ? requeteDeCommande(nom, corpsDemande) : undefined
    const methode = c?.methode ?? methodeDemandee
    const chemin = c?.url ?? cheminDemande
    const corps = c === undefined ? corpsDemande : c.corps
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

/**
 * Flash par profil (LLD flash-profil, lot F1) : la route est celle du vrai serveur des deux côtés. Les chiffres viennent du jeu de chaque serveur (le faux a son
 * scénario d'initialisation) : on compare le statut, le profil, la lecture seule, le périmètre, ce qui reste simulé, la composition (codes des tuiles et des blocs)
 * et la conformité de la sortie à son schéma. Un paramètre `profil` est ignoré : le profil vient des rôles de la session.
 */
const scenarioFlashProfil = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
  const reponses: Record<string, Reponse> = {}
  const forme = (r: Reponse): Reponse => {
    const f = r.corps as { profil: string; lectureSeule: boolean; perimetre: unknown; derniereVisite: string; simule: string[]; tuiles: { code: string }[]; blocs: { code: string; type: string }[] }
    return r.statut !== 200
      ? r
      : { statut: r.statut, corps: { profil: f.profil, lectureSeule: f.lectureSeule, perimetre: f.perimetre, derniereVisite: f.derniereVisite, simule: f.simule, tuiles: f.tuiles.map((t) => t.code), blocs: f.blocs.map((b) => `${b.code}:${b.type}`) } }
  }
  for (const role of ['architecte', 'decideur', 'porteur', 'lecteur'] as const) reponses[`flash_${role}`] = await jouer('GET', '/flash-profil', undefined, role)
  reponses['flash_profil_demande_ignore'] = await jouer('GET', '/flash-profil?profil=directeur_hors_dsi', undefined, 'lecteur')
  const resultat = Object.fromEntries(Object.entries(reponses).map(([k, r]) => [k, forme(r)]))
  // Lot F3 : la visite est notée par POST (tout rôle reconnu, deux fois le même jour sans effet), le GET n'écrit rien ; un corps inconnu est refusé.
  for (const role of ['architecte', 'decideur', 'porteur', 'lecteur'] as const) resultat[`visite_${role}`] = await jouer('POST', '/flash-profil/visite', {}, role)
  resultat['visite_deux_fois'] = await jouer('POST', '/flash-profil/visite', {}, 'architecte')
  resultat['visite_corps_inconnu'] = await jouer('POST', '/flash-profil/visite', { jour: '2020-01-01' }, 'architecte')
  resultat['flash_apres_visite'] = forme(await jouer('GET', '/flash-profil', undefined, 'architecte'))
  return resultat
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
  reponses['ajouter_lot_1'] = await cmd('ajouterLot', { initiative: id, titre: 'Premier lot', livrables: 'Un livrable', dureeTrimestres: 2, demarrage: '2028-T1', equipe: null })
  reponses['ajouter_lot_2'] = await cmd('ajouterLot', { initiative: id, titre: 'Second lot', livrables: null, dureeTrimestres: null, demarrage: null, equipe: null })
  reponses['declarer_dependance'] = await cmd('declarerDependance', { source: `${id}-L2`, cible: `${id}-L1` })
  reponses['dependance_sur_soi_lot'] = await cmd('declarerDependance', { source: `${id}-L1`, cible: `${id}-L1` })
  reponses['dependance_sur_soi_initiative'] = await cmd('declarerDependance', { source: id, cible: id })
  reponses['relire_fiche'] = await jouer('GET', `/objets/${id}`)
  const lots = await jouer('GET', `/objets/${id}/lots`)
  // Les équipes proposées dépendent du registre propre à chaque jeu : seul le reste de la lecture se compare.
  reponses['relire_lots'] = { statut: lots.statut, corps: { ...(lots.corps as object), choixEquipes: [] } }
  // Le faux serveur a déjà ses initiatives du scénario : la nouvelle n'y a pas le même numéro que sur le vrai, et l'empreinte du contenu en dépend. On compare à numéro et empreinte neutralisés.
  return JSON.parse(JSON.stringify(reponses).replaceAll(id, 'INI-NOUVELLE').replace(/"empreinte":"[0-9a-f]+"/g, '"empreinte":"<empreinte>"')) as Record<string, Reponse>
}

/** Matrice des adhérences : la portée est validée par le vrai code des deux côtés ; seuls les refus sont comparés (les données diffèrent par le scénario de la maquette). */
const scenarioAdherences = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
  const reponses: Record<string, Reponse> = {}
  reponses['portee_inconnue'] = await jouer('GET', '/adherences/matrice?portee=nimporte')
  reponses['portee_vide'] = await jouer('GET', '/adherences/matrice?portee=')
  reponses['qualifier_inconnue'] = await jouer('POST', '/commandes/qualifierAdherence', { a: 'INI-998', b: 'INI-999', qualification: 'voisinage', justification: null })
  reponses['matrice_lecteur'] = await jouer('GET', '/adherences/matrice?portee=adherentes', undefined, 'lecteur')
  reponses['ordre_lecteur'] = await jouer('GET', '/adherences/ordre', undefined, 'lecteur')
  return reponses
}

/**
 * Enjeux servis, parc de tags, transformation de tags et export de la liste : refus et droits comparés (les données diffèrent d'un jeu à l'autre :
 * les lectures réussies se comparent sur leur statut et leur forme).
 */
const scenarioEnjeuxTags = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
  const reponses: Record<string, Reponse> = {}
  const transf = (corps: unknown, role?: RoleJoue) => jouer('POST', '/commandes/transformerTags', corps, role)
  reponses['servis_initiative_inconnue'] = await jouer('GET', '/enjeux-servis?initiative=INI-999')
  reponses['servis_id_invalide'] = await jouer('GET', '/enjeux-servis?initiative=pas-un-id')
  reponses['servis_sans_parametre'] = await jouer('GET', '/enjeux-servis')
  reponses['servis_parametre_inconnu'] = { statut: (await jouer('GET', '/enjeux-servis?initiative=INI-001&tri=titre')).statut, corps: null }
  reponses['servis_lecture'] = { statut: (await jouer('GET', '/enjeux-servis?initiative=INI-001')).statut, corps: null }
  reponses['servis_lecteur'] = { statut: (await jouer('GET', '/enjeux-servis?initiative=INI-001', undefined, 'lecteur')).statut, corps: null }
  reponses['parc_type_inconnu'] = await jouer('GET', '/tags/parc?type=application')
  reponses['parc_sans_type'] = await jouer('GET', '/tags/parc')
  reponses['parc_lecture'] = { statut: (await jouer('GET', '/tags/parc?type=initiative')).statut, corps: null }
  reponses['parc_lecteur'] = { statut: (await jouer('GET', '/tags/parc?type=initiative', undefined, 'lecteur')).statut, corps: null }
  reponses['transformer_type_inconnu'] = await transf({ type: 'application', transformation: { type: 'supprimer_valeur', famille: 'Impact', valeur: 'x' } })
  reponses['transformer_transformation_inconnue'] = await transf({ type: 'initiative', transformation: { type: 'vider' } })
  reponses['transformer_champ_inconnu'] = await transf({ type: 'initiative', transformation: { type: 'supprimer_valeur', famille: 'Impact', valeur: 'x' }, autre: 1 })
  reponses['transformer_lecteur'] = await transf({ type: 'initiative', transformation: { type: 'supprimer_valeur', famille: 'Impact', valeur: 'x' } }, 'lecteur')
  reponses['gerer_lien_lecteur'] = await jouer('POST', '/commandes/gererLien', { id: 'INI-001', action: 'ajouter', lien: { type: 'sert', cible: 'ENJ-01' } }, 'lecteur')
  reponses['gerer_lien_couverture'] = await jouer('POST', '/commandes/gererLien', { id: 'INI-001', action: 'ajouter', lien: { type: 'sert', cible: 'ENJ-01', couverture: 'totale' } })
  reponses['export_colonne_inconnue'] = await jouer('POST', '/exports/liste', { type: 'initiative', format: 'csv', colonnes: ['id', 'secret'] })
  reponses['export_format_inconnu'] = await jouer('POST', '/exports/liste', { type: 'initiative', format: 'pdf', colonnes: ['id'] })
  reponses['export_sans_colonnes'] = await jouer('POST', '/exports/liste', { type: 'initiative', format: 'csv' })
  reponses['export_type_inconnu'] = await jouer('POST', '/exports/liste', { type: 'application', format: 'csv', colonnes: ['id'] })
  reponses['export_champ_inconnu'] = await jouer('POST', '/exports/liste', { type: 'initiative', format: 'csv', colonnes: ['id'], lignes: [] })
  for (const [nom, format] of [['csv', 'csv'], ['xlsx', 'xlsx']] as const) {
    const r = await jouer('POST', '/exports/liste', { type: 'initiative', format, colonnes: ['id', 'titre', 'enjeux_servis', 'tag:Impact'] }, 'lecteur')
    const c = r.corps as { type?: string; nom?: string; contenuBase64?: string; taille?: number; lignes?: number } | null
    reponses[`export_${nom}`] = { statut: r.statut, corps: { type: c?.type ?? null, nom: /^initiatives-.*\./.test(c?.nom ?? ''), base64: typeof c?.contenuBase64 === 'string' && (c.taille ?? 0) > 0, lignes: (c?.lignes ?? 0) > 0 } }
  }
  return reponses
}

/**
 * Roadmap : les lectures validées par le vrai code des deux côtés (année hors bornes, paramètre inconnu, exercice absent sans Budget, droit d'un lecteur) et l'export
 * (entrée invalide refusée avant le rendu). Les lectures réussies rendent des données propres à chaque jeu : seul leur statut se compare. Le démarrage d'une initiative
 * (`definirDemarrage`, jouée par le scénario de la maquette) est comparé sur ses refus.
 */
const scenarioRoadmap = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
  const reponses: Record<string, Reponse> = {}
  reponses['annee_hors_bornes'] = await jouer('GET', '/roadmap/vues?annee=1999')
  reponses['annee_illisible'] = await jouer('GET', '/roadmap/vues?annee=abc')
  reponses['non_retenues_invalide'] = await jouer('GET', '/roadmap/vues?nonRetenues=peut-etre')
  reponses['parametre_inconnu'] = await jouer('GET', '/roadmap/vues?tri=titre')
  reponses['lecture'] = await jouer('GET', '/roadmap/vues?annee=2027')
  reponses['lecture_lecteur'] = await jouer('GET', '/roadmap/vues', undefined, 'lecteur')
  reponses['export_annee_hors_bornes'] = await jouer('POST', '/commandes/exporterRoadmap', { annee: 1999 })
  reponses['export_champ_inconnu'] = await jouer('POST', '/commandes/exporterRoadmap', { tri: 'titre' })
  reponses['demarrage_initiative_inconnue'] = await jouer('POST', '/commandes/definirDemarrage', { id: 'INI-999', demarrage: '2027-T1' })
  reponses['demarrage_invalide'] = await jouer('POST', '/commandes/definirDemarrage', { id: 'INI-001', demarrage: '2027-T9' })
  reponses['demarrage_lecteur'] = await jouer('POST', '/commandes/definirDemarrage', { id: 'INI-001', demarrage: '2027-T1' }, 'lecteur')
  return reponses
}

/**
 * Équipes : le registre, l'affectation à une initiative, l'équipe d'un lot et le rattachement d'un ancien texte. Les écritures se comparent sur leurs refus (statut et
 * erreur) ; les lectures réussies rendent des données propres à chaque jeu : seuls leur statut et leur forme se comparent.
 */
const scenarioEquipes = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
  const cmd = (nom: string, corps: unknown, role?: RoleJoue) => jouer('POST', `/commandes/${nom}`, corps, role)
  const refus = (r: Reponse): Reponse => ({ statut: r.statut, corps: (r.corps as { erreur?: unknown } | null)?.erreur ?? null })
  const reponses: Record<string, Reponse> = {}
  const eq = { code: 'essai_eq', libelle: 'Équipe d\'essai', portefeuille: 'digital', personnes: 3 }
  reponses['lire_equipes'] = { statut: (await jouer('GET', '/equipes')).statut, corps: null }
  reponses['lire_equipes_lecteur'] = { statut: (await jouer('GET', '/equipes', undefined, 'lecteur')).statut, corps: null }
  reponses['creer'] = refus(await cmd('creerEquipe', eq))
  reponses['creer_doublon'] = refus(await cmd('creerEquipe', eq))
  reponses['creer_libelle_doublon'] = refus(await cmd('creerEquipe', { ...eq, code: 'autre_code' }))
  reponses['creer_portefeuille_inconnu'] = refus(await cmd('creerEquipe', { libelle: 'Ailleurs', portefeuille: 'inconnu', personnes: 1 }))
  reponses['creer_personnes_negatives'] = refus(await cmd('creerEquipe', { libelle: 'Négative', portefeuille: null, personnes: -1 }))
  reponses['creer_champ_inconnu'] = refus(await cmd('creerEquipe', { libelle: 'Champ', couleur: 'rouge' }))
  reponses['creer_lecteur'] = refus(await cmd('creerEquipe', { libelle: 'Interdite' }, 'lecteur'))
  reponses['modifier'] = refus(await cmd('modifierEquipe', { code: 'essai_eq', personnes: 5 }))
  reponses['modifier_inconnue'] = refus(await cmd('modifierEquipe', { code: 'inconnue', personnes: 1 }))
  reponses['modifier_vide'] = refus(await cmd('modifierEquipe', { code: 'essai_eq' }))
  reponses['modifier_lecteur'] = refus(await cmd('modifierEquipe', { code: 'essai_eq', personnes: 1 }, 'lecteur'))
  reponses['affecter'] = refus(await cmd('affecterEquipeInitiative', { initiative: 'INI-001', equipe: 'essai_eq' }))
  reponses['affecter_equipe_inconnue'] = refus(await cmd('affecterEquipeInitiative', { initiative: 'INI-001', equipe: 'inconnue' }))
  reponses['affecter_initiative_inconnue'] = refus(await cmd('affecterEquipeInitiative', { initiative: 'INI-999', equipe: 'essai_eq' }))
  reponses['affecter_lecteur'] = refus(await cmd('affecterEquipeInitiative', { initiative: 'INI-001', equipe: 'essai_eq' }, 'lecteur'))
  reponses['lot_equipe_inconnue'] = refus(await cmd('ajouterLot', { initiative: 'INI-001', titre: 'Lot d\'essai', equipe: 'inconnue' }))
  reponses['lot_equipe_declaree'] = refus(await cmd('ajouterLot', { initiative: 'INI-001', titre: 'Lot d\'essai', equipe: 'essai_eq' }))
  reponses['lot_charge_negative'] = refus(await cmd('modifierLot', { lot: 'INI-001-L1', chargeJh: -5 }))
  reponses['rattacher_texte_inconnu'] = refus(await cmd('rattacherEquipe', { texte: 'Texte introuvable', equipe: 'essai_eq' }))
  reponses['rattacher_equipe_inconnue'] = refus(await cmd('rattacherEquipe', { texte: 'Facturation', equipe: 'inconnue' }))
  reponses['rattacher_lecteur'] = refus(await cmd('rattacherEquipe', { texte: 'Facturation', equipe: 'essai_eq' }, 'lecteur'))
  reponses['rattacher'] = refus(await cmd('rattacherEquipe', { texte: 'Facturation', equipe: 'essai_eq' }))
  reponses['rattacher_texte_deja_reconnu'] = refus(await cmd('rattacherEquipe', { texte: 'Facturation', equipe: 'essai_eq' }))
  reponses['desactiver'] = refus(await cmd('modifierEquipe', { code: 'essai_eq', active: false }))
  reponses['lot_equipe_desactivee'] = refus(await cmd('ajouterLot', { initiative: 'INI-001', titre: 'Lot refusé', equipe: 'essai_eq' }))
  const apres = await jouer('GET', '/equipes')
  reponses['relire'] = { statut: apres.statut, corps: null }
  const vues = await jouer('GET', '/roadmap/vues?annee=2027')
  reponses['roadmap'] = { statut: vues.statut, corps: null }
  // La forme seule : les deux serveurs rendent le même contrat, avec leurs propres données.
  reponses['forme_equipes'] = { statut: SortieEquipes.safeParse(apres.corps).success ? 200 : 500, corps: null }
  reponses['forme_roadmap'] = { statut: LectureRoadmap.safeParse(vues.corps).success ? 200 : 500, corps: null }
  return reponses
}

/**
 * TJM interne et externe du Paramétrage (UX-E34) : lecture des trois niveaux, écritures (global, portefeuille, équipe), refus (borne, aucun champ, code inconnu, rôle) et
 * valorisation. Les deux serveurs partent du même jeu fictif : les corps se comparent en entier, aussi après les écritures (valeurs résolues et origine).
 */
const scenarioTjm = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
  const cmd = (nom: string, corps: unknown, role?: RoleJoue) => jouer('POST', `/commandes/${nom}`, corps, role)
  const reponses: Record<string, Reponse> = {}
  // Le faux serveur joue le scénario d'initialisation de la maquette (équipes d'exemple) que le vrai ignore : les lectures se comparent sur le global, les portefeuilles,
  // le droit et l'équipe du scénario ; les équipes d'exemple et le compte de leurs surcharges sont propres au faux.
  const lectureTjm = async (role?: RoleJoue): Promise<Reponse> => {
    const r = await jouer('GET', '/daily-rates', undefined, role)
    const c = r.corps as { global?: unknown; portefeuilles?: unknown; modifiable?: unknown; equipes?: { code: string }[]; surcharges?: { portefeuilles?: unknown } } | null
    if (r.statut !== 200 || c === null) return r
    return { statut: r.statut, corps: { global: c.global, portefeuilles: c.portefeuilles, modifiable: c.modifiable, surchargesPortefeuilles: c.surcharges?.portefeuilles, equipe: c.equipes?.find((e) => e.code === 'equipe_tjm') ?? null } }
  }
  reponses['lire'] = await lectureTjm()
  reponses['lire_lecteur'] = await lectureTjm('lecteur')
  reponses['global'] = await cmd('definirTjmGlobal', { interne: 710, externe: 830 })
  reponses['global_zero'] = await cmd('definirTjmGlobal', { interne: 0 })
  reponses['global_decimal'] = await cmd('definirTjmGlobal', { externe: 12.5 })
  reponses['global_vide'] = await cmd('definirTjmGlobal', {})
  reponses['global_champ_inconnu'] = await cmd('definirTjmGlobal', { moyen: 700 })
  reponses['global_lecteur'] = await cmd('definirTjmGlobal', { interne: 700 }, 'lecteur')
  reponses['global_porteur'] = await cmd('definirTjmGlobal', { interne: 700 }, 'porteur')
  reponses['portefeuille'] = await cmd('definirTjmPortefeuille', { code: 'digital', interne: 560, externe: 700 })
  reponses['portefeuille_herite'] = await cmd('definirTjmPortefeuille', { code: 'finance', interne: null })
  reponses['portefeuille_inconnu'] = await cmd('definirTjmPortefeuille', { code: 'inconnu', interne: 560 })
  reponses['portefeuille_vide'] = await cmd('definirTjmPortefeuille', { code: 'digital' })
  reponses['portefeuille_borne'] = await cmd('definirTjmPortefeuille', { code: 'digital', interne: 100_000 })
  reponses['portefeuille_lecteur'] = await cmd('definirTjmPortefeuille', { code: 'digital', interne: 560 }, 'lecteur')
  // L'équipe est créée par la commande existante, puis son TJM s'écrit par le code retourné (ce que fait la fenêtre du front).
  const creee = await cmd('creerEquipe', { libelle: 'Équipe TJM', portefeuille: 'digital', personnes: 3 })
  reponses['equipe_creee'] = { statut: creee.statut, corps: (creee.corps as { code?: unknown } | null)?.code ?? null }
  reponses['equipe'] = await cmd('definirTjmEquipe', { code: 'equipe_tjm', interne: 500, externe: 610 })
  reponses['equipe_inconnue'] = await cmd('definirTjmEquipe', { code: 'inconnue', interne: 500 })
  reponses['equipe_lecteur'] = await cmd('definirTjmEquipe', { code: 'equipe_tjm', interne: 500 }, 'lecteur')
  reponses['relire'] = await lectureTjm()
  reponses['relire_lecteur'] = await lectureTjm('lecteur')
  const complete = await jouer('GET', '/daily-rates')
  reponses['valoriser_global'] = await jouer('GET', '/daily-rates/valuation?jours=120&nature=interne')
  reponses['valoriser_portefeuille'] = await jouer('GET', '/daily-rates/valuation?jours=120&nature=externe&portefeuille=digital')
  reponses['valoriser_equipe'] = await jouer('GET', '/daily-rates/valuation?jours=40.5&nature=interne&equipe=equipe_tjm', undefined, 'lecteur')
  reponses['valoriser_portefeuille_inconnu'] = await jouer('GET', '/daily-rates/valuation?jours=1&nature=interne&portefeuille=inconnu')
  reponses['valoriser_jours_zero'] = await jouer('GET', '/daily-rates/valuation?jours=0&nature=interne')
  reponses['valoriser_nature_inconnue'] = await jouer('GET', '/daily-rates/valuation?jours=5&nature=sous-traitant')
  // La forme seule, contre le contrat de la sortie.
  reponses['forme_lecture'] = { statut: LectureTjm.safeParse(complete.corps).success ? 200 : 500, corps: null }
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

/**
 * Écran Technologies : critères stricts (`position=classee` compris), case « classées » et refus des écritures de version sans droit, joués par le vrai code
 * des deux côtés. Les lectures réussies se comparent par ce qui ne dépend ni de l'horloge ni de la source : filtre, compteur, technologies retenues, geste.
 */
const scenarioTechnologies = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
  const cmd = (nom: string, corps: unknown, role?: RoleJoue) => jouer('POST', `/commandes/${nom}`, corps, role)
  type Ecran = { filtres: { position: string | null }; compteurs: { technologies: number; classees: number }; groupes: { lignes: { technologie: string; position: string | null }[] }[]; gestes: { modifier: unknown } }
  const resume = (r: Reponse): Reponse => {
    if (r.statut !== 200) return r
    const e = r.corps as Ecran
    const lignes = e.groupes.flatMap((g) => g.lignes)
    return { statut: r.statut, corps: { position: e.filtres.position, compteurs: [e.compteurs.technologies, e.compteurs.classees], technologies: [...new Set(lignes.map((l) => l.technologie))].sort(), positionnees: lignes.every((l) => l.position !== null), modifier: e.gestes.modifier } }
  }
  const reponses: Record<string, Reponse> = {}
  reponses['ecran_classee'] = resume(await jouer('GET', '/technologies/ecran?position=classee'))
  reponses['ecran_classee_lecteur'] = resume(await jouer('GET', '/technologies/ecran?position=classee', undefined, 'lecteur'))
  reponses['position_inconnue'] = await jouer('GET', '/technologies/ecran?position=hold')
  reponses['parametre_inconnu'] = await jouer('GET', '/technologies/ecran?ordre=titre')
  reponses['lecteur_refuse_corriger'] = await cmd('enregistrerVersion', { id: 'TEC-001', cycle: '22', dates: { finSecurite: '2030-12-31' }, motif: 'Essai' }, 'lecteur')
  reponses['lecteur_refuse_revenir'] = await cmd('enregistrerVersion', { id: 'TEC-001', cycle: '22', suivreSource: true }, 'lecteur')
  reponses['lecteur_refuse_positionner'] = await cmd('positionnerVersion', { id: 'TEC-001', cycle: '22', position: 'invest' }, 'lecteur')
  return reponses
}

/** Les horloges diffèrent (fixe d'un côté, réglable de l'autre) : les instants ISO sont neutralisés, tout le reste est comparé tel quel. */
const normaliser = (x: unknown): unknown => {
  if (typeof x === 'string') return x.replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g, '<instant>')
  if (Array.isArray(x)) return x.map(normaliser)
  if (x !== null && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, normaliser(v)]))
  return x
}

/**
 * Éditeur de graphe C1/C2 (UX-E22-F05) : lire, enregistrer l'actuel puis la cible avec leur révision, conflit de version, écart servi, retrait de la cible,
 * mise en page proposée (sans assistant : mise en page classique), refus. Joué sur INI-008 (aucun schéma des deux côtés) ; les dates et les pièces jointes,
 * propres à l'horloge et au stockage de chaque serveur, sont neutralisées.
 */
const scenarioEditeurSchema = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
  const chemin = (ini: string): string => `/initiatives/${ini}/schemas/c2`
  const boite = (cle: string, nom: string, type: string, application: string | null, technologies: string, x: number | null, y: number | null) => ({ cle, nom, type, description: '', application, technologies, x, y })
  const actuel = {
    elements: [boite('client', 'Client', 'personne', null, '', 40, 100), boite('web', 'Portail web', 'application', 'APP-002', '', 410, 40), boite('base', 'Base', 'base', null, 'PostgreSQL', 410, 300)],
    relations: [
      { de: 'client', vers: 'web', libelle: 'Commande', technologie: 'HTTPS', mode: null },
      { de: 'web', vers: 'base', libelle: 'Lit et écrit', technologie: 'JDBC', mode: 'api_synchrone' },
      { de: 'web', vers: 'web', libelle: 'Rejeu', technologie: '', mode: 'evenement' },
      { de: 'web', vers: 'web', libelle: 'Rejeu', technologie: '', mode: 'evenement' },
    ],
  }
  const cible = { elements: [...actuel.elements.slice(0, 2), boite('cache', 'Cache', 'base', null, 'Redis', 410, 300)], relations: [actuel.relations[0], { de: 'web', vers: 'cache', libelle: 'Met en cache', technologie: 'Redis', mode: 'batch' }] }
  const sansPieces = (r: Reponse): Reponse => ({ statut: r.statut, corps: r.statut === 200 ? { ...(r.corps as object), pieces: (r.corps as { pieces: unknown[] }).pieces.length } : r.corps })
  const lu = (r: Reponse): Reponse => {
    const c = r.corps as { schema: Record<string, unknown> | null }
    if (r.statut !== 200 || c.schema === null) return r
    const { pptx, fichierSource, ...reste } = c.schema
    return { statut: r.statut, corps: { schema: { ...reste, pptx: pptx !== null, fichierSource: typeof fichierSource } } }
  }
  const reponses: Record<string, Reponse> = {}
  reponses['lire_vide'] = await jouer('GET', chemin('INI-008'))
  reponses['lire_niveau_inconnu'] = await jouer('GET', '/initiatives/INI-008/schemas/c9')
  reponses['enregistrer_actuel'] = sansPieces(await jouer('PATCH', chemin('INI-008'), { face: 'actuel', revision: 0, contenu: actuel }))
  reponses['lire_apres_actuel'] = lu(await jouer('GET', chemin('INI-008')))
  reponses['enregistrer_conflit'] = await jouer('PATCH', chemin('INI-008'), { face: 'actuel', revision: 0, contenu: actuel })
  reponses['enregistrer_cible'] = sansPieces(await jouer('PATCH', chemin('INI-008'), { face: 'cible', revision: 0, contenu: cible }))
  reponses['lire_avec_cible'] = lu(await jouer('GET', chemin('INI-008')))
  reponses['cible_sans_actuel'] = await jouer('PATCH', chemin('INI-009'), { face: 'cible', revision: 0, contenu: cible })
  reponses['application_inconnue'] = await jouer('PATCH', chemin('INI-009'), { face: 'actuel', revision: 0, contenu: { ...actuel, elements: [boite('web', 'Portail', 'application', 'APP-999', '', 10, 10)], relations: [] } })
  reponses['flux_vers_boite_absente'] = await jouer('PATCH', chemin('INI-009'), { face: 'actuel', revision: 0, contenu: { ...actuel, relations: [{ de: 'web', vers: 'absente', libelle: 'x', technologie: '', mode: null }] } })
  reponses['mode_inconnu'] = await jouer('PATCH', chemin('INI-009'), { face: 'actuel', revision: 0, contenu: { ...actuel, relations: [{ de: 'web', vers: 'base', libelle: 'x', technologie: '', mode: 'synchrone' }] } })
  reponses['lecteur_refuse_enregistrer'] = await jouer('PATCH', chemin('INI-008'), { face: 'actuel', revision: 1, contenu: actuel }, 'lecteur')
  reponses['lecteur_lit'] = lu(await jouer('GET', chemin('INI-008'), undefined, 'lecteur'))
  reponses['proposer'] = await jouer('POST', `${chemin('INI-008')}/propose-layout`, { contenu: actuel, consigne: 'Flux de gauche à droite' })
  reponses['proposer_autre'] = await jouer('POST', `${chemin('INI-008')}/propose-layout`, { contenu: actuel, precedente: [{ cle: 'client', x: 40, y: 100 }] })
  reponses['proposer_contenu_invalide'] = await jouer('POST', `${chemin('INI-008')}/propose-layout`, { contenu: { elements: [], relations: [] } })
  reponses['lecteur_refuse_proposer'] = await jouer('POST', `${chemin('INI-008')}/propose-layout`, { contenu: actuel }, 'lecteur')
  // Importer une image ou une diapo : refus identiques (droit, niveau, initiative, entrée). Le succès et le refus « assistant inactif » diffèrent par construction :
  // la maquette tourne sur un assistant simulé (voir `import-simule.ts`), le vrai serveur de ce test n'en a pas.
  const PNG = 'iVBORw0KGgoBAg=='
  reponses['import_lecteur_refuse'] = await jouer('POST', `${chemin('INI-008')}/rebuild-from-file`, { fichier: PNG }, 'lecteur')
  reponses['import_initiative_inconnue'] = await jouer('POST', `${chemin('INI-099')}/rebuild-from-file`, { fichier: PNG })
  reponses['import_niveau_inconnu'] = await jouer('POST', '/initiatives/INI-008/schemas/c9/rebuild-from-file', { fichier: PNG })
  reponses['import_entree_invalide'] = await jouer('POST', `${chemin('INI-008')}/rebuild-from-file`, { fichier: PNG, extra: 1 })
  reponses['import_consigne_trop_longue'] = await jouer('POST', `${chemin('INI-008')}/rebuild-from-file`, { fichier: PNG, consigne: 'x'.repeat(501) })
  reponses['lecteur_refuse_retirer'] = await jouer('DELETE', `${chemin('INI-008')}/target`, undefined, 'lecteur')
  reponses['retirer_cible'] = await jouer('DELETE', `${chemin('INI-008')}/target`)
  reponses['lire_sans_cible'] = lu(await jouer('GET', chemin('INI-008')))
  return JSON.parse(JSON.stringify(reponses).replaceAll(/\d{4}-\d{2}-\d{2}/g, '<date>').replaceAll(/documents\/INI-\d+\/\d+\.md/g, '<chemin>')) as Record<string, Reponse>
}

/**
 * Schéma propre à une application (UX-E22-F08) : lu avec l'onglet technique (`graphe.propres`), enregistré avec sa révision, conflit de version, refus,
 * mise en page proposée (sans assistant : classique) et refus de l'import. Joué sur APP-002 ; dates neutralisées.
 */
const scenarioSchemaApplication = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
  const lire = async (role?: RoleJoue): Promise<Reponse> => {
    const r = await jouer('GET', '/applications/APP-002/adequacy/technical', undefined, role)
    if (r.statut !== 200) return r
    const c = r.corps as { graphe: { propres: unknown }; gestes: { schema: unknown } }
    return { statut: r.statut, corps: { propres: c.graphe.propres, geste: c.gestes.schema } }
  }
  const chemin = '/applications/APP-002/schemas/c2'
  const boite = (cle: string, nom: string, type: string, x: number) => ({ cle, nom, type, description: '', application: null, technologies: '', x, y: 40 })
  const contenu = {
    elements: [boite('client', 'Client', 'personne', 40), boite('portail', 'Portail', 'application', 300), boite('base', 'Base', 'base', 560)],
    relations: [{ de: 'client', vers: 'portail', libelle: 'Commande', technologie: 'HTTPS', mode: 'utilisation' }, { de: 'portail', vers: 'base', libelle: 'Lit', technologie: '', mode: null }],
  }
  const PNG = 'iVBORw0KGgoBAg=='
  const reponses: Record<string, Reponse> = {}
  reponses['lire_avant'] = await lire()
  reponses['lecteur_lit_avant'] = await lire('lecteur')
  reponses['enregistrer'] = await jouer('PATCH', chemin, { revision: 0, contenu })
  reponses['enregistrer_conflit'] = await jouer('PATCH', chemin, { revision: 0, contenu })
  reponses['lire_apres'] = await lire()
  reponses['lecteur_lit_apres'] = await lire('lecteur')
  reponses['lecteur_refuse_enregistrer'] = await jouer('PATCH', chemin, { revision: 1, contenu }, 'lecteur')
  reponses['contenu_invalide'] = await jouer('PATCH', chemin, { revision: 1, contenu: { elements: [boite('client', 'Client', 'personne', 40)], relations: [] } })
  reponses['application_inconnue'] = await jouer('PATCH', '/applications/APP-999/schemas/c2', { revision: 0, contenu })
  reponses['niveau_inconnu'] = await jouer('PATCH', '/applications/APP-002/schemas/c9', { revision: 0, contenu })
  reponses['entree_invalide'] = await jouer('PATCH', chemin, { revision: 1, contenu, face: 'cible' })
  reponses['proposer'] = await jouer('POST', `${chemin}/propose-layout`, { contenu, consigne: 'De gauche à droite' })
  reponses['lecteur_refuse_proposer'] = await jouer('POST', `${chemin}/propose-layout`, { contenu }, 'lecteur')
  reponses['import_lecteur_refuse'] = await jouer('POST', `${chemin}/rebuild-from-file`, { fichier: PNG }, 'lecteur')
  reponses['import_application_inconnue'] = await jouer('POST', '/applications/APP-999/schemas/c2/rebuild-from-file', { fichier: PNG })
  reponses['import_entree_invalide'] = await jouer('POST', `${chemin}/rebuild-from-file`, { fichier: PNG, extra: 1 })
  reponses['enregistrer_suivant'] = await jouer('PATCH', chemin, { revision: 1, contenu: { ...contenu, relations: [] } })
  reponses['lire_fin'] = await lire()
  return JSON.parse(JSON.stringify(reponses).replaceAll(/\d{4}-\d{2}-\d{2}/g, '<date>')) as Record<string, Reponse>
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
    expect((vrai['relire_lots']?.corps as { lots: unknown[] }).lots).toHaveLength(3)
  })

  it('éditeur de graphe C1/C2 : mêmes lectures, mêmes enregistrements (actuel, cible), même conflit de version, mêmes refus et même mise en page proposée', async () => {
    const faux = await scenarioEditeurSchema(fauxServeur())
    const vrai = await scenarioEditeurSchema(await vraiServeur())
    expect(Object.keys(faux)).toEqual(Object.keys(vrai))
    for (const etape of Object.keys(vrai)) expect(normaliser(faux[etape]), etape).toEqual(normaliser(vrai[etape]))
    expect(vrai['lire_vide']).toMatchObject({ statut: 200, corps: { schema: null } })
    expect(vrai['enregistrer_actuel']).toMatchObject({ statut: 200, corps: { revision: 1 } })
    const apres = (vrai['lire_apres_actuel']?.corps as { schema: { revision: number; cible: unknown; ecart: unknown; source: { elements: { x: number }[] } } }).schema
    expect(apres).toMatchObject({ revision: 1, cible: null, ecart: null })
    expect(apres.source.elements[1]?.x).toBe(410)
    expect(vrai['enregistrer_conflit']).toMatchObject({ statut: 409, corps: { erreur: { code: 'conflit_version', revision: 1 } } })
    expect(vrai['enregistrer_cible']).toMatchObject({ statut: 200, corps: { revision: 1 } })
    const avecCible = (vrai['lire_avec_cible']?.corps as { schema: { cible: { revision: number }; ecart: { boitesAjoutees: { nom: string }[]; boitesRetirees: { nom: string }[] } } }).schema
    expect(avecCible.cible.revision).toBe(1)
    expect(avecCible.ecart.boitesAjoutees.map((b) => b.nom)).toEqual(['Cache'])
    expect(avecCible.ecart.boitesRetirees.map((b) => b.nom)).toEqual(['Base'])
    expect(vrai['cible_sans_actuel']).toMatchObject({ statut: 400, corps: { erreur: { code: 'validation', detail: 'schema_absent' } } })
    expect(vrai['application_inconnue']).toMatchObject({ statut: 400, corps: { erreur: { detail: 'application_inconnue' } } })
    expect(vrai['mode_inconnu']?.statut).toBe(400)
    expect(vrai['lecteur_refuse_enregistrer']?.statut).toBe(403)
    expect(vrai['proposer']).toMatchObject({ statut: 200, corps: { degrade: true } })
    expect(vrai['proposer_contenu_invalide']?.statut).toBe(400)
    expect(vrai['lire_sans_cible']?.corps).toMatchObject({ schema: { cible: null, ecart: null } })
  })

  it('schémas C1/C2 de la fiche application (UX-E22-F06) : mêmes boîtes liées, mêmes technologies, mêmes modes et même disposition sur les deux serveurs', async () => {
    const lire = async (jouer: Joueur): Promise<Reponse> => jouer('GET', '/applications/APP-002/adequacy/technical')
    const faux = await lire(fauxServeur())
    const vrai = await lire(await vraiServeur())
    expect(vrai.statut).toBe(200)
    const schemas = (r: Reponse) => (r.corps as { graphe: { schemas: { c1: { noeuds: { cle: string; application: string | null; technologies: string }[]; liens: { mode: string | null }[] } | null; c2: unknown } } }).graphe.schemas
    expect(faux.statut).toBe(200)
    expect(normaliser(schemas(faux))).toEqual(normaliser(schemas(vrai)))
    const c1 = schemas(vrai).c1
    expect(c1?.noeuds.find((n) => n.application === 'APP-002')?.technologies).toBe('vue · node · postgresql')
    expect(c1?.noeuds.filter((n) => n.application !== null).length).toBeGreaterThanOrEqual(2)
    expect(c1?.liens.some((l) => l.mode !== null)).toBe(true)
  })

  it('schéma propre à une application (UX-E22-F08) : mêmes lectures, même enregistrement, même conflit, mêmes refus, même mise en page proposée', async () => {
    const faux = await scenarioSchemaApplication(fauxServeur())
    const vrai = await scenarioSchemaApplication(await vraiServeur())
    expect(Object.keys(faux)).toEqual(Object.keys(vrai))
    for (const etape of Object.keys(vrai)) expect(normaliser(faux[etape]), etape).toEqual(normaliser(vrai[etape]))
    expect(vrai['lire_avant']).toMatchObject({ statut: 200, corps: { propres: { c1: null, c2: null }, geste: { permis: true } } })
    expect(vrai['lecteur_lit_avant']).toMatchObject({ statut: 200, corps: { geste: { permis: false } } })
    expect(vrai['enregistrer']).toMatchObject({ statut: 200, corps: { revision: 1, source: { origine: 'manuel', genese: { origine: 'faits' } } } })
    expect(vrai['enregistrer_conflit']).toMatchObject({ statut: 409, corps: { erreur: { code: 'conflit_version', revision: 1 } } })
    expect(vrai['lire_apres']).toMatchObject({ statut: 200, corps: { propres: { c1: null, c2: { revision: 1, fluxAbsents: [] } } } })
    expect(vrai['lecteur_lit_apres']).toMatchObject({ statut: 200, corps: { propres: { c2: { revision: 1 } } } })
    expect(vrai['lecteur_refuse_enregistrer']?.statut).toBe(403)
    expect(vrai['contenu_invalide']?.statut).toBe(400)
    expect(vrai['application_inconnue']?.statut).toBe(404)
    expect(vrai['niveau_inconnu']?.statut).toBe(400)
    expect(vrai['entree_invalide']?.statut).toBe(400)
    expect(vrai['proposer']).toMatchObject({ statut: 200, corps: { degrade: true } })
    expect(vrai['lecteur_refuse_proposer']?.statut).toBe(403)
    expect(vrai['import_lecteur_refuse']?.statut).toBe(403)
    expect(vrai['import_application_inconnue']?.statut).toBe(404)
    expect(vrai['enregistrer_suivant']).toMatchObject({ statut: 200, corps: { revision: 2 } })
    expect(vrai['lire_fin']).toMatchObject({ corps: { propres: { c2: { revision: 2, derniereVersion: { genese: { origine: 'faits' }, origine: 'manuel' } } } } })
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

  it('mêmes refus et mêmes droits pour les lectures et l\'export de la Roadmap', async () => {
    const faux = await scenarioRoadmap(fauxServeur())
    const vrai = await scenarioRoadmap(await vraiServeur())
    expect(Object.keys(faux)).toEqual(Object.keys(vrai))
    for (const etape of Object.keys(vrai)) expect(normaliser(etape === 'lecture' || etape === 'lecture_lecteur' ? faux[etape]?.statut : faux[etape]), etape).toEqual(normaliser(etape === 'lecture' || etape === 'lecture_lecteur' ? vrai[etape]?.statut : vrai[etape]))
    expect(vrai['annee_hors_bornes']?.statut).toBe(400)
    expect(vrai['annee_illisible']?.statut).toBe(400)
    expect(vrai['non_retenues_invalide']?.statut).toBe(400)
    expect(vrai['parametre_inconnu']?.statut).toBe(400)
    expect(vrai['lecture']?.statut).toBe(200)
    expect(vrai['lecture_lecteur']?.statut).toBe(200)
    expect(vrai['export_annee_hors_bornes']?.statut).toBe(400)
    expect(vrai['demarrage_initiative_inconnue']?.statut).toBe(404)
    expect(vrai['demarrage_invalide']?.statut).toBe(400)
    expect(vrai['demarrage_lecteur']?.statut).toBe(403)
  })

  it('mêmes refus et mêmes droits pour les équipes (registre, affectation, équipe d\'un lot, rattachement)', async () => {
    const faux = await scenarioEquipes(fauxServeur())
    const vrai = await scenarioEquipes(await vraiServeur(true))
    expect(Object.keys(faux)).toEqual(Object.keys(vrai))
    for (const etape of Object.keys(vrai)) expect(normaliser(faux[etape]), etape).toEqual(normaliser(vrai[etape]))
    expect(vrai['creer']?.statut).toBe(200)
    expect(vrai['creer_doublon']).toMatchObject({ statut: 400, corps: { code: 'validation', detail: 'code_en_double' } })
    expect(vrai['creer_portefeuille_inconnu']).toMatchObject({ statut: 400, corps: { detail: 'portefeuille_inconnu' } })
    expect(vrai['creer_lecteur']?.statut).toBe(403)
    expect(vrai['modifier']?.statut).toBe(200)
    expect(vrai['modifier_inconnue']?.statut).toBe(404)
    expect(vrai['affecter']?.statut).toBe(200)
    expect(vrai['affecter_equipe_inconnue']).toMatchObject({ statut: 400, corps: { detail: 'equipe_inconnue' } })
    expect(vrai['affecter_lecteur']?.statut).toBe(403)
    expect(vrai['lot_equipe_inconnue']).toMatchObject({ statut: 400, corps: { detail: 'equipe_inconnue' } })
    expect(vrai['lot_equipe_declaree']?.statut).toBe(200)
    expect(vrai['lot_equipe_desactivee']?.statut).toBe(400)
    expect(vrai['rattacher']?.statut).toBe(200)
    expect(vrai['rattacher_texte_deja_reconnu']?.statut).toBe(400)
    expect(vrai['forme_equipes']?.statut).toBe(200)
    expect(vrai['forme_roadmap']?.statut).toBe(200)
  })

  it('mêmes lectures, mêmes écritures et mêmes refus pour les TJM du Paramétrage (global, portefeuille, équipe, valorisation)', async () => {
    const faux = await scenarioTjm(fauxServeur())
    const vrai = await scenarioTjm(await vraiServeur(true))
    expect(Object.keys(faux)).toEqual(Object.keys(vrai))
    for (const etape of Object.keys(vrai)) expect(normaliser(faux[etape]), etape).toEqual(normaliser(vrai[etape]))
    expect(vrai['lire']?.statut).toBe(200)
    expect(vrai['lire']?.corps).toMatchObject({ modifiable: true })
    expect(vrai['lire_lecteur']?.corps).toMatchObject({ modifiable: false })
    expect(vrai['global']?.statut).toBe(200)
    expect(vrai['global_zero']?.statut).toBe(400)
    expect(vrai['global_vide']).toMatchObject({ statut: 400, corps: { erreur: { detail: 'aucun_champ' } } })
    expect(vrai['global_lecteur']?.statut).toBe(403)
    expect(vrai['global_porteur']?.statut).toBe(403)
    expect(vrai['portefeuille']?.statut).toBe(200)
    expect(vrai['portefeuille_inconnu']?.statut).toBe(404)
    expect(vrai['equipe']?.statut).toBe(200)
    expect(vrai['equipe_inconnue']?.statut).toBe(404)
    expect(vrai['relire']?.corps).toMatchObject({ global: { interne: 710, externe: 830 }, equipe: { propre: { interne: 500, externe: 610 } } })
    expect(vrai['valoriser_equipe']?.corps).toMatchObject({ montant: 20_250, tjm: { valeur: 500, origine: 'equipe' } })
    expect(vrai['valoriser_portefeuille_inconnu']?.statut).toBe(400)
    expect(vrai['forme_lecture']?.statut).toBe(200)
  })

  it('mêmes refus et mêmes droits pour la portée de la matrice des adhérences', async () => {
    const faux = await scenarioAdherences(fauxServeur())
    const vrai = await scenarioAdherences(await vraiServeur())
    expect(Object.keys(faux)).toEqual(Object.keys(vrai))
    // Les lectures réussies rendent des données propres à chaque jeu : seul leur statut se compare (et la forme de l'ordre, contre son contrat).
    const lectures = new Set(['matrice_lecteur', 'ordre_lecteur'])
    for (const etape of Object.keys(vrai)) expect(normaliser(lectures.has(etape) ? faux[etape]?.statut : faux[etape]), etape).toEqual(normaliser(lectures.has(etape) ? vrai[etape]?.statut : vrai[etape]))
    expect(vrai['portee_inconnue']?.statut).toBe(400)
    expect(vrai['qualifier_inconnue']?.statut).toBe(404)
    expect(vrai['matrice_lecteur']?.statut).toBe(200)
    expect(vrai['ordre_lecteur']?.statut).toBe(200)
    for (const r of [faux['ordre_lecteur'], vrai['ordre_lecteur']]) expect(OrdreConstruction.safeParse(r?.corps).success).toBe(true)
  })

  it('Flash par profil : même profil, même périmètre, même composition et sortie conforme sur les deux serveurs', async () => {
    const brut = { faux: {} as Record<string, Reponse>, vrai: {} as Record<string, Reponse> }
    const capter = (cible: Record<string, Reponse>, jouer: Joueur): Joueur => async (m, c, corps, role) => {
      const r = await jouer(m, c, corps, role)
      cible[`${role ?? 'architecte'}${c}`] = r
      return r
    }
    const faux = await scenarioFlashProfil(capter(brut.faux, fauxServeur()))
    const vrai = await scenarioFlashProfil(capter(brut.vrai, await vraiServeur()))
    expect(Object.keys(faux)).toEqual(Object.keys(vrai))
    for (const etape of Object.keys(vrai)) expect(normaliser(faux[etape]), etape).toEqual(normaliser(vrai[etape]))
    const profils: Record<string, string> = { flash_architecte: 'architecte', flash_decideur: 'gouvernance_dsi', flash_porteur: 'manager_portfolio', flash_lecteur: 'directeur_hors_dsi', flash_profil_demande_ignore: 'directeur_hors_dsi' }
    const perimetres: Record<string, unknown> = {
      flash_architecte: { type: 'si', libelle: '' }, flash_decideur: { type: 'si', libelle: '' }, flash_porteur: { type: 'portefeuille', libelle: 'Digital' },
      flash_lecteur: { type: 'direction', libelle: 'Direction commerciale' }, flash_profil_demande_ignore: { type: 'direction', libelle: 'Direction commerciale' },
    }
    for (const [etape, profil] of Object.entries(profils)) expect(vrai[etape], etape).toMatchObject({ statut: 200, corps: { profil, perimetre: perimetres[etape], simule: [] } })
    for (const role of ['architecte', 'decideur', 'porteur', 'lecteur']) expect(vrai[`visite_${role}`], role).toMatchObject({ statut: 200, corps: { jour: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) as unknown } })
    expect(vrai['visite_corps_inconnu']).toMatchObject({ statut: 400 })
    expect(vrai['flash_apres_visite']?.corps).toEqual(vrai['flash_architecte']?.corps)
    for (const serveur of [brut.faux, brut.vrai]) for (const [cle, r] of Object.entries(serveur)) if (cle.includes('flash-profil') && !cle.includes('visite')) expect(SortieFlashProfil.safeParse(r.corps).success, cle).toBe(true)
  })

  it('Périmètres du Flash : mêmes droits et mêmes refus sur les deux serveurs (architecte seulement)', async () => {
    const scenario = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
      const statut = async (m: 'GET' | 'PUT', c: string, corps?: unknown, role?: RoleJoue): Promise<Reponse> => ({ statut: (await jouer(m, c, corps, role)).statut, corps: null })
      return {
        lire: await statut('GET', '/parametrage/perimetres'),
        lire_lecteur: await statut('GET', '/parametrage/perimetres', undefined, 'lecteur'),
        lire_decideur: await statut('GET', '/parametrage/perimetres', undefined, 'decideur'),
        definir: await statut('PUT', '/parametrage/perimetres/c.bernard', { directions: ['Direction financière'] }),
        definir_lecteur: await statut('PUT', '/parametrage/perimetres/c.bernard', { directions: ['Direction financière'] }, 'lecteur'),
        definir_porteur: await statut('PUT', '/parametrage/perimetres/c.bernard', { portefeuilles: ['finance'] }, 'porteur'),
        definir_corps_inconnu: await statut('PUT', '/parametrage/perimetres/c.bernard', { autre: 1 }),
        definir_portefeuille_invalide: await statut('PUT', '/parametrage/perimetres/c.bernard', { portefeuilles: ['Pas Bon'] }),
        definir_direction_vide: await statut('PUT', '/parametrage/perimetres/c.bernard', { directions: [''] }),
        definir_identifiant_invalide: await statut('PUT', '/parametrage/perimetres/a%20b', { directions: ['X'] }),
      }
    }
    const faux = await scenario(fauxServeur())
    const vrai = await scenario(await vraiServeur())
    expect(vrai).toEqual(faux)
    expect(vrai).toMatchObject({ lire: { statut: 200 }, lire_lecteur: { statut: 403 }, lire_decideur: { statut: 403 }, definir: { statut: 200 }, definir_lecteur: { statut: 403 }, definir_porteur: { statut: 403 } })
    for (const e of ['definir_corps_inconnu', 'definir_portefeuille_invalide', 'definir_direction_vide', 'definir_identifiant_invalide']) expect(vrai[e]?.statut, e).toBe(400)
  })

  it('mêmes refus, mêmes droits et même forme pour les enjeux servis, le parc de tags, la transformation de tags et l\'export de la liste', async () => {
    const faux = await scenarioEnjeuxTags(fauxServeur())
    const vrai = await scenarioEnjeuxTags(await vraiServeur())
    expect(Object.keys(faux)).toEqual(Object.keys(vrai))
    for (const etape of Object.keys(vrai)) expect(normaliser(faux[etape]), etape).toEqual(normaliser(vrai[etape]))
    for (const etape of ['servis_lecture', 'servis_lecteur', 'parc_lecture', 'parc_lecteur']) expect(vrai[etape]?.statut, etape).toBe(200)
    expect(vrai['servis_initiative_inconnue']?.statut).toBe(404)
    expect(vrai['transformer_lecteur']?.statut).toBe(403)
    for (const etape of ['transformer_type_inconnu', 'export_colonne_inconnue', 'export_format_inconnu', 'export_sans_colonnes']) expect(vrai[etape]?.statut, etape).toBe(400)
    expect(vrai['export_csv']).toMatchObject({ statut: 200, corps: { type: 'text/csv; charset=utf-8', nom: true, base64: true, lignes: true } })
    expect(vrai['export_xlsx']).toMatchObject({ statut: 200, corps: { base64: true } })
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

  it('mêmes critères, même case « classées » et mêmes refus pour l\'écran Technologies', async () => {
    const faux = await scenarioTechnologies(fauxServeur())
    const vrai = await scenarioTechnologies(await vraiServeur())
    expect(Object.keys(faux)).toEqual(Object.keys(vrai))
    for (const etape of Object.keys(vrai)) expect(normaliser(faux[etape]), etape).toEqual(normaliser(vrai[etape]))
    const classee = vrai['ecran_classee']?.corps as { position: string; compteurs: number[]; technologies: string[]; positionnees: boolean; modifier: unknown }
    expect(classee.position).toBe('classee')
    expect(classee.technologies).toHaveLength(classee.compteurs[1] ?? -1)
    expect(classee.positionnees).toBe(true)
    expect(classee.modifier).toEqual({ permis: true, raison: null })
    expect((vrai['ecran_classee_lecteur']?.corps as { modifier: unknown }).modifier).toEqual({ permis: false, raison: 'role' })
    for (const etape of ['position_inconnue', 'parametre_inconnu']) expect(vrai[etape]?.statut, etape).toBe(400)
    for (const etape of ['lecteur_refuse_corriger', 'lecteur_refuse_revenir', 'lecteur_refuse_positionner']) expect(vrai[etape]).toMatchObject({ statut: 403, corps: { erreur: { code: 'non_autorise' } } })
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

/**
 * Budget ventilé CAPEX / OPEX (UX-E04-F21) : la saisie en lignes et la synthèse de l'annuelle, sur un exercice neuf (2040) créé des deux côtés, donc sans
 * rapport avec le scénario de la maquette. Statut, code d'erreur et corps de la synthèse sont comparés tels quels (instants neutralisés).
 */
const scenarioBudgetVentile = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
  const cmd = (nom: string, corps: unknown, role?: RoleJoue) => jouer('POST', `/commandes/${nom}`, corps, role)
  const id = 'EXE-2040'
  const lignes = [{ libelle: 'Projets', nature: 'capex', montant: 4_000_000 }, { libelle: null, nature: 'opex', montant: 2_500_000 }]
  /** L'écriture réussie est comparée par ce qui compte (l'objet entier porte des instants et une empreinte propres à chaque serveur). */
  const resume = (r: Reponse): Reponse => {
    const o = r.corps as { ventilation?: boolean; enveloppe?: number | null; enveloppeLignes?: unknown[]; portefeuilles?: { portefeuille: string; enveloppe: number | null; enveloppeLignes: unknown[] }[] } | null
    return r.statut === 200 ? { statut: 200, corps: { ventilation: o?.ventilation, enveloppe: o?.enveloppe, enveloppeLignes: o?.enveloppeLignes, portefeuilles: o?.portefeuilles } } : r
  }
  /**
   * Les reliquats engagés dépendent des initiatives et du run de chaque jeu (le scénario de la maquette en pose que le vrai serveur n'a pas) : la synthèse se
   * compare par sa **forme** (nuls, états, clés), les montants par la relation au disponible lu sur le même serveur (assertions plus bas).
   */
  const forme = (r: Reponse): Reponse => {
    const v = (r.corps as { bandeau?: { ventilation: unknown } } | null)?.bandeau?.ventilation
    const gabarit = (x: unknown): unknown => (typeof x === 'number' ? '<n>' : Array.isArray(x) ? x.map(gabarit) : x !== null && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, gabarit(y)])) : x)
    return r.statut === 200 ? { statut: 200, corps: { ventilation: gabarit(v) } } : r
  }
  const reponses: Record<string, Reponse> = {}
  reponses['creer'] = { statut: (await cmd('creerExercice', { annee: 2040, titre: 'Budget 2040' })).statut, corps: null }
  reponses['lignes_et_total'] = await cmd('definirParametresExercice', { id, enveloppe: 1, enveloppeLignes: lignes })
  reponses['ligne_negative'] = await cmd('definirParametresExercice', { id, enveloppeLignes: [{ montant: -1 }] })
  reponses['nature_inconnue'] = await cmd('definirParametresExercice', { id, enveloppeLignes: [{ nature: 'autre', montant: 1 }] })
  reponses['ventilation_texte'] = await cmd('definirParametresExercice', { id, ventilation: 'oui' })
  reponses['trop_de_lignes'] = await cmd('definirParametresExercice', { id, enveloppeLignes: Array.from({ length: 21 }, () => ({ montant: 1 })) })
  reponses['lecteur_refuse'] = await cmd('definirParametresExercice', { id, ventilation: true }, 'lecteur')
  reponses['portefeuille_lignes_et_total'] = await cmd('definirParametresPortefeuilleExercice', { id, portefeuille: 'digital', enveloppe: 1, enveloppeLignes: lignes })
  reponses['portefeuille_inconnu'] = await cmd('definirParametresPortefeuilleExercice', { id, portefeuille: 'inconnu', enveloppeLignes: lignes })
  reponses['option_et_lignes'] = resume(await cmd('definirParametresExercice', { id, ventilation: true, enveloppeLignes: lignes, fraisStructure: 500_000, runExistant: 1_000_000 }))
  reponses['portefeuille_lignes'] = resume(await cmd('definirParametresPortefeuilleExercice', { id, portefeuille: 'digital', enveloppeLignes: [{ nature: 'capex', montant: 700_000 }, { nature: 'opex', montant: 300_000 }] }))
  // L'écran Paramètres lit l'exercice : option, lignes et total viennent du serveur (les compléments de capacité dépendent des équipes propres à chaque jeu).
  const lu = await jouer('GET', `/budget/exercices/${id}`, undefined, 'lecteur')
  const l = lu.corps as { exercice: { ventilation: boolean; enveloppe: number | null; enveloppeLignes: unknown[]; portefeuilles: unknown[] }; synthese: { detail: unknown } }
  reponses['lecture_exercice'] = { statut: lu.statut, corps: { ventilation: l.exercice.ventilation, enveloppe: l.exercice.enveloppe, enveloppeLignes: l.exercice.enveloppeLignes, portefeuilles: l.exercice.portefeuilles } }
  reponses['reliquats'] = { statut: lu.statut, corps: l.synthese.detail }
  reponses['annuelle_ouverture'] = { statut: (await cmd('ouvrirCampagne', { exercice: id, nature: 'annuelle' })).statut, corps: null }
  const lireSynthese = (role: RoleJoue, periode = 'A') => jouer('GET', `/budget/campagnes/${id}-${periode}/synthese`, undefined, role)
  const annuelle = await lireSynthese('lecteur')
  reponses['synthese_annuelle'] = forme(annuelle)
  // Les montants de l'annuelle, bruts : lus par l'appelant pour vérifier la relation au disponible du serveur qui les a rendus.
  reponses['montants_annuelle'] = { statut: annuelle.statut, corps: (annuelle.corps as { bandeau: { ventilation: unknown } }).bandeau.ventilation }
  reponses['synthese_non_ventile'] = (await cmd('definirParametresExercice', { id, ventilation: false })).statut === 200 ? forme(await lireSynthese('porteur')) : { statut: 0, corps: null }
  reponses['retrait_lignes_par_total'] = resume(await cmd('definirParametresExercice', { id, enveloppe: 6_000_000 }))
  reponses['synthese_apres_total'] = forme(await lireSynthese('decideur'))
  reponses['periode_ouverture'] = { statut: (await cmd('ouvrirCampagne', { exercice: id, nature: 'periode', debut: 1, dureeTrimestres: 2, portefeuilles: ['digital'] })).statut, corps: null }
  reponses['synthese_periode'] = forme(await lireSynthese('lecteur', 'S1'))
  return reponses
}

/** Routes manuelles du faux serveur : réponse simulée validée contre la forme du vrai serveur (ou, pour le BFF, son contrat). */
type Socle = { methode: 'GET' | 'POST'; chemin: string; schema: (vrai: unknown) => z.ZodType }
/** Forme d'une réponse du vrai serveur : tout ce que la maquette renvoie doit exister chez lui, avec le même type ; les listes simulées vides sont admises. */
const formeDe = (vrai: unknown): z.ZodType => {
  if (Array.isArray(vrai)) return z.array(vrai.length > 0 ? formeDe(vrai[0]) : z.unknown())
  if (vrai !== null && typeof vrai === 'object') return z.object(Object.fromEntries(Object.entries(vrai).map(([k, v]) => [k, formeDe(v)]))).partial().strict()
  return vrai === null ? z.null() : z.custom((x) => typeof x === typeof vrai)
}
const ROUTES_SOCLE: Socle[] = [
  { methode: 'GET', chemin: '/api/me', schema: formeDe },
  { methode: 'GET', chemin: '/api/chat/etat', schema: formeDe },
  // BFF du front : le vrai serveur de l'API ne les porte pas ; leur contrat est celui que lit le front (`utils/session.ts`, `useSession`).
  { methode: 'GET', chemin: '/auth/session', schema: () => z.object({ connecte: z.boolean(), csrf: z.string(), utilisateur: z.object({ nom: z.string() }) }).strict() },
  { methode: 'POST', chemin: '/auth/deconnexion', schema: () => z.object({ redirection: z.string() }).strict() },
]
describe('budget ventilé CAPEX / OPEX sur les deux serveurs (UX-E04-F21)', () => {
  it('mêmes refus, mêmes droits et même synthèse annuelle ventilée, option activée, désactivée, total seul, campagne de période', async () => {
    const faux = await scenarioBudgetVentile(fauxServeur())
    const vrai = await scenarioBudgetVentile(await vraiServeur())
    expect(Object.keys(faux)).toEqual(Object.keys(vrai))
    const aComparer = Object.keys(vrai).filter((e) => e !== 'reliquats' && e !== 'montants_annuelle')
    for (const etape of aComparer) expect(normaliser(faux[etape]), etape).toEqual(normaliser(vrai[etape]))
    // Garde-fou du garde-fou : le scénario joue bien les cas voulus sur le vrai serveur.
    expect(vrai['lignes_et_total']).toMatchObject({ statut: 400, corps: { erreur: { code: 'validation', chemin: 'enveloppe', detail: 'champs_exclusifs' } } })
    expect(vrai['ligne_negative']?.statut).toBe(400)
    expect(vrai['trop_de_lignes']?.statut).toBe(400)
    expect(vrai['lecteur_refuse']?.statut).toBe(403)
    expect(vrai['option_et_lignes']).toMatchObject({ statut: 200, corps: { ventilation: true, enveloppe: 6_500_000 } })
    const ventilation = (r: Reponse | undefined) => (r?.corps as { ventilation: unknown }).ventilation
    // Mêmes relations sur chaque serveur : budget = enveloppe 6 500 000 − frais 500 000 − run 1 000 000 − reliquats (arrondi au millier) ;
    // CAPEX + OPEX = budget ; CAPEX au plus les lignes CAPEX (4 000 000).
    for (const [nom, r] of [['faux', faux], ['vrai', vrai]] as const) {
      const reliquats = (r['reliquats']?.corps as { reliquatsEngages: number }).reliquatsEngages
      const v = r['montants_annuelle']?.corps as { budget: { total: number; capex: number; opex: number }; retenus: { total: number }; reste: { etat: string; total: number } }
      expect(v.budget.total, nom).toBe(Math.round((6_500_000 - 500_000 - 1_000_000 - reliquats) / 1000) * 1000)
      expect(v.budget.capex + v.budget.opex, nom).toBe(v.budget.total)
      expect(v.budget.capex, nom).toBeLessThanOrEqual(4_000_000)
      // Les retenus et projetées de 2040 viennent des initiatives de chaque jeu ; Budget − Retenus = Reste, sur le même serveur.
      expect(v.reste, nom).toMatchObject({ etat: 'dedans', total: v.budget.total - v.retenus.total })
    }
    expect(ventilation(vrai['synthese_annuelle'])).toMatchObject({ budget: { total: '<n>', capex: '<n>', opex: '<n>' }, reste: { etat: 'dedans', total: '<n>' }, nonRetenues: { nombre: '<n>', nonChiffrees: '<n>' } })
    expect(ventilation(vrai['synthese_non_ventile'])).toMatchObject({ budget: { total: '<n>', capex: null, opex: null }, retenus: { capex: null, opex: null }, reste: { capex: null, opex: null } })
    expect(ventilation(vrai['synthese_apres_total'])).toMatchObject({ budget: { total: '<n>', capex: null, opex: null } })
    expect(ventilation(vrai['synthese_periode'])).toBeNull()
  })
})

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
const ROUTES_REJOUEES = ['GET /api/portefeuilles', 'POST /api/commandes/creerPortefeuille', 'POST /api/commandes/modifierPortefeuille', 'POST /api/commandes/creerInitiative', 'POST /api/commandes/ajouterLot', 'POST /api/commandes/declarerDependance', 'POST /api/commandes/noterValeur', 'POST /api/commandes/rattacherInitiative', 'GET /api/adherences/matrice', 'GET /api/adherences/ordre', 'POST /api/commandes/qualifierAdherence', 'POST /api/commandes/lierInitiative', 'GET /api/roadmap/vues', 'POST /api/commandes/exporterRoadmap', 'POST /api/commandes/definirDemarrage', 'POST /api/commandes/definirPriorite', 'GET /api/enjeux/arbre', 'GET /api/flash-profil', 'POST /api/flash-profil/visite', 'POST /api/commandes/creerEnjeu', 'POST /api/commandes/ajouterResultatCle', 'POST /api/commandes/modifierResultatCle', 'POST /api/commandes/deprecierResultatCle', 'POST /api/commandes/deprecierEnjeu', 'POST /api/commandes/retablirEnjeu', 'POST /api/commandes/supprimerEnjeu', 'GET /api/stakes/:id/deprecation/preview', 'GET /api/enjeux-servis', 'GET /api/tags/parc', 'POST /api/commandes/transformerTags', 'POST /api/exports/liste', 'POST /api/commandes/gererLien', 'POST /api/commandes/analyserJeuDonnees', 'POST /api/commandes/chargerJeuDonnees'].map((r) => {
  // Une commande est rejouée sur son chemin par ressource (gabarit de la table des chemins).
  const c = /^POST \/api\/commandes\/(\w+)$/.exec(r)
  const cible = c?.[1] === undefined ? undefined : CHEMINS[c[1]]
  if (cible !== undefined) return `${cible.methode} /api${cible.chemin}`
  const [methode = '', chemin = ''] = r.split(' ')
  return `${methode} /api${traduireAncienChemin(chemin.slice('/api'.length))}`
})

/**
 * Routes prévues que le vrai serveur ne porte pas encore : exclues de la concordance, faute de vrai côté à comparer, chacune avec sa raison.
 * Aucune route n'est plus simulée : le Flash par profil, les enjeux servis, le parc de tags, la transformation de tags, l'export de la liste et le chargement d'un jeu de données sont portés par le vrai serveur.
 */
const ROUTES_PREVUES_SANS_VRAI_SERVEUR: Record<string, string> = {}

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

/** Séance du comité de mise en production (UX-E37) : la fiche de passage, le marquage, l'ajout d'entrée et leurs refus, joués sur les deux serveurs. */
describe('séance du comité de mise en production sur les deux serveurs (UX-E37)', () => {
  /** Une commande réussie renvoie l'initiative, que la maquette a enrichie : on compare alors le statut seul ; un refus se compare en entier. */
  const masquer = (v: unknown, seance: string): unknown =>
    JSON.parse(JSON.stringify(v).replaceAll(seance, 'SEANCE').replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, 'DATE'))
  const normaliser = (r: Reponse, seance: string): unknown => masquer(r.statut < 400 ? { statut: r.statut } : { statut: r.statut, corps: r.corps }, seance)

  /** Les listes `inscriptibles` et les documents dépendent des scénarios d'initialisation de la maquette : on compare la séance, ses versions et les compteurs. */
  const lireSeance = async (jouer: Joueur, chemin: string, seance: string): Promise<unknown> => {
    const r = await jouer('GET', chemin)
    const { seance: s, releases, compteurs } = r.corps as { seance: unknown; releases: unknown; compteurs?: unknown }
    return masquer({ statut: r.statut, corps: { seance: s, releases, compteurs } }, seance)
  }

  const jouerSeance = async (jouer: Joueur): Promise<Record<string, unknown>> => {
    const cmd = (nom: string, corps: unknown, role?: RoleJoue) => jouer('POST', `/commandes/${nom}`, corps, role)
    const reponses: Record<string, unknown> = {}
    const cree = await cmd('planifierRevue', { typeInstance: 'comite_mep', date: '2027-05-18', dureeMin: 60, membres: [], titre: 'Comité de concordance' })
    const seance = (cree.corps as { id: string }).id
    // Ces deux commandes renvoient l'initiative, que les scénarios d'initialisation de la maquette ont enrichie (lots, notes) : seul le statut se compare.
    reponses['release'] = (await cmd('ajouterRelease', { initiative: 'INI-002', version: 'v9.9', prevue: '2027-05-25', reelle: null })).statut
    reponses['inscrire'] = (await cmd('inscrireRelease', { release: 'INI-002-R1', seance })).statut
    reponses['lire_vide'] = await lireSeance(jouer, `/instances/${seance}/production-releases`, seance)
    const marquer = { release: 'INI-002-R1', seance, point: 'perimetre_version', etat: 'fait', note: 'Vérifié' }
    reponses['marquer'] = normaliser(await cmd('marquerPointPassage', marquer), seance)
    reponses['marquer_inconnu'] = normaliser(await cmd('marquerPointPassage', { ...marquer, point: 'inconnu' }), seance)
    reponses['marquer_invalide'] = normaliser(await cmd('marquerPointPassage', { ...marquer, point: 'Pas Bon' }), seance)
    reponses['marquer_lecteur'] = normaliser(await cmd('marquerPointPassage', marquer, 'lecteur'), seance)
    reponses['entree'] = normaliser(await cmd('ajouterEntreePassage', { release: 'INI-002-R1', seance, rubrique: 'contenu', libelle: 'Vérifier le plan de bascule' }), seance)
    reponses['entree_vide'] = normaliser(await cmd('ajouterEntreePassage', { release: 'INI-002-R1', seance, rubrique: 'contenu', libelle: '' }), seance)
    reponses['retirer_inconnue'] = normaliser(await cmd('retirerEntreePassage', { release: 'INI-002-R1', seance, entree: 'aj_9' }), seance)
    reponses['lire_apres'] = await lireSeance(jouer, `/instances/${seance}/production-releases`, seance)
    reponses['onglet'] = await lireSeance(jouer, '/objects/INI-002/production-releases', seance)
    return reponses
  }

  it('mêmes statuts, mêmes corps pour la fiche, le marquage, l\'ajout d\'entrée et les refus', async () => {
    const faux = await jouerSeance(fauxServeur())
    const vrai = await jouerSeance(await vraiServeur())
    expect(faux).toEqual(vrai)
    expect((faux['marquer'] as { statut: number }).statut).toBe(200)
    expect((faux['marquer_lecteur'] as { statut: number }).statut).toBe(403)
    expect((faux['marquer_inconnu'] as { statut: number }).statut).toBeGreaterThanOrEqual(400)
  })
})
