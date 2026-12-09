import { Objet, type Cliche, type Role } from '@cadre/domaine'
import {
  ParametragePortefeuillesMemoire,
  DepotDocumentsFigesMemoire,
  DepotObjetsMemoire,
  HorlogeFixe,
  IdentiteMemoire,
  FabriqueGabaritsMemoire,
  IndexMemoire,
  JournalAccesMemoire,
  LecteurClasseurMemoire,
  LecteurDocumentsMemoire,
  ZonePreparationMemoire,
  StockageDocumentsMemoire,
  JournalEnvoisMemoire,
  NotificationMemoire,
  ParametrageNotificationsMemoire,
  RenduFactice,
} from '../src/index.ts'

const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand' }

/** Objets fictifs valides ; chaque fabrique accepte des surcharges. */
export const objets = {
  initiative: (surcharge: object = {}) =>
    Objet.parse({ ...communs, id: 'INI-001', type: 'initiative', statut: 'brouillon', categorie: 'evolution', titre: 'Portail distributeur', ...surcharge }),
  regle: (surcharge: object = {}) =>
    Objet.parse({
      ...communs, id: 'REG-SAAS-02', type: 'regle', statut: 'active', famille: 'saas', niveau: 'standard_technique',
      force: 'obligatoire', verification: 'entretien', critere: 'Clause de réversibilité', origine: 'architecte', titre: 'Réversibilité SaaS', ...surcharge,
    }),
  application: (surcharge: object = {}) =>
    Objet.parse({ ...communs, id: 'APP-001', type: 'application', statut: 'actuelle', nature: 'progiciel', hebergement: 'on_premise', criticite: 'haute', titre: 'Gestion des contrats', ...surcharge }),
  capacite: (surcharge: object = {}) =>
    Objet.parse({ ...communs, id: 'CAP-01', type: 'capacite', statut: 'active', niveau: 'zone', titre: 'Frontaux et distribution', ...surcharge }),
  enjeu: (surcharge: object = {}) =>
    Objet.parse({ ...communs, id: 'ENJ-02', type: 'enjeu', statut: 'valide', origine: 'sdsi', titre: 'Distribution et partenaires', ...surcharge }),
  gap: (surcharge: object = {}) =>
    Objet.parse({ ...communs, id: 'G-03', type: 'gap', statut: 'ouvert', priorite: 'haute', etatActuel: 'a', etatCible: 'b', titre: 'Souscription manuelle', ...surcharge }),
  adr: (surcharge: object = {}) =>
    Objet.parse({ ...communs, id: 'ADR-001', type: 'decision', typeDecision: 'adr', statut: 'brouillon', decideur: 'DSI', titre: 'Choix du SaaS', ...surcharge }),
  revue: (surcharge: object = {}) =>
    Objet.parse({ ...communs, id: 'REV-2026-12', type: 'instance', statut: 'planifiee', typeInstance: 'revue_architecture', organe: 'design_authority', date: '2026-12-03', dureeMin: 90, titre: 'Design authority de décembre', ...surcharge }),
  exercice: (surcharge: object = {}) =>
    Objet.parse({ ...communs, id: 'EXE-2027', type: 'exercice', statut: 'ouvert', annee: 2027, titre: 'Budget 2027', enveloppe: 7_200_000, fraisStructure: 1_500_000, runExistant: 2_600_000, ...surcharge }),
  technologie: (surcharge: object = {}) =>
    Objet.parse({
      ...communs, id: 'TEC-001', type: 'technologie', statut: 'active', titre: 'Node.js', categorie: 'socle_execution', produitEndoflife: 'nodejs',
      versions: [{ cycle: '22', sortie: '2024-04-24', finSecurite: '2027-04-30', source: 'endoflife' }], ...surcharge,
    }),
  nc: (surcharge: object = {}) =>
    Objet.parse({
      ...communs, id: 'NC-001', type: 'nc', statut: 'ouverte', gravite: 'majeure', source: 'instruction', titre: 'Pas de clause de réversibilité',
      liens: [{ type: 'viole', cible: 'REG-SAAS-02' }, { type: 'concerne', cible: 'INI-001' }], ...surcharge,
    }),
  evaluation: (surcharge: object = {}) =>
    Objet.parse({ ...communs, id: 'EVA-001', type: 'evaluation', statut: 'brouillon', titre: 'Évaluation de Gestion des contrats', liens: [{ type: 'porte_sur', cible: 'APP-001' }], ...surcharge }),
}

export type Monde = ReturnType<typeof monde>

/** Adaptateurs en mémoire, utilisateur courant avec les rôles donnés. */
export const monde = (roles: readonly Role[] = ['architecte'], id = 'a.durand') => {
  const horloge = new HorlogeFixe()
  const depot = new DepotObjetsMemoire(horloge)
  const index = new IndexMemoire()
  const journal = new JournalAccesMemoire()
  const documents = new StockageDocumentsMemoire()
  const identite = IdentiteMemoire.avecRoles(id, ...roles)
  const preparation = new ZonePreparationMemoire()
  const notification = new NotificationMemoire()
  const parametrage = new ParametrageNotificationsMemoire()
  const envois = new JournalEnvoisMemoire()
  const courrier = { lienBase: 'https://cadre.exemple.fr', langue: 'fr' }
  const rendu = new RenduFactice()
  const deps = {
    rendu, depot, index, horloge, journal, identite, documents, preparation, lecteur: new LecteurClasseurMemoire(), lecteurDocuments: new LecteurDocumentsMemoire(), gabarits: new FabriqueGabaritsMemoire(),
    notification, parametrage, envois, courrier,
    cliches: new DepotDocumentsFigesMemoire<Cliche>(),
  }
  const poser = async (...liste: Objet[]): Promise<void> => {
    for (const o of liste) {
      await depot.ecrire(o, 'a.durand')
      await index.indexer(o)
    }
  }
  return { deps, depot, index, journal, horloge, documents, identite, poser, preparation, rendu, notification, parametrage, envois }
}

/** Équipes déclarées pour les tests : les deps du monde et le paramétrage en mémoire (lecture et écriture). */
export const avecEquipes = (m: Monde, equipes: readonly { code: string, libelle: string, portefeuille?: string | null, personnes?: number, active?: boolean }[], portefeuilles: readonly { code: string, libelle: string }[] = [{ code: 'digital', libelle: 'Digital' }, { code: 'data', libelle: 'Data' }]) => {
  const pf = new ParametragePortefeuillesMemoire({ portefeuilles, origines: [], equipes })
  return { ...m.deps, portefeuilles: pf, ecrivainEquipes: pf, ecrivainPortefeuilles: pf }
}
