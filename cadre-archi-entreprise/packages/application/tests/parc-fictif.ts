import type { Objet } from '@cadre/domaine'
import { monde, objets } from './outils.ts'

// Parc fictif des maquettes 02 et 06 (UX-E10-L4), cohérent avec les règles du serveur : les notes retenues en mode « proposée »
// égalent la note proposée par les critères, les notes forcées en diffèrent, les dates de revue font naître les signaux attendus.
// Aujourd'hui (horloge avancée de 7 jours) : 2026-12-06.

const trace = { provenance: 'saisi', par: 'a.durand', le: '2026-03-18' }
const c = (valeur: string) => ({ valeur, ...trace })
const users = (valeur: number) => ({ valeur, ...trace })
const retenue = (mode: string, proposee: number | null, motif: string | null = null, le = '2026-03-18') => ({ mode, proposee, motif, provenance: 'saisi', par: 'a.durand', le })
const utilise = (cible: string, ...versions: string[]) => ({ type: 'utilise', cible, versions })

export const technologiesFictives = (): Objet[] => [
  objets.technologie({ id: 'TEC-001', titre: 'Node.js', versions: [{ cycle: '22', sortie: '2024-04-24', finSecurite: '2027-04-30', source: 'endoflife' }] }),
  objets.technologie({ id: 'TEC-002', titre: 'PostgreSQL', produitEndoflife: 'postgresql', categorie: 'base_de_donnees', versions: [{ cycle: '15', finSecurite: '2027-11-11', source: 'endoflife' }] }),
  objets.technologie({ id: 'TEC-005', titre: 'Vue', produitEndoflife: 'vue', categorie: 'framework', versions: [{ cycle: '3', sansCalendrier: true, source: 'endoflife' }] }),
  objets.technologie({ id: 'TEC-008', titre: 'Java', produitEndoflife: 'java', categorie: 'socle_execution', versions: [{ cycle: '11', finSecurite: '2027-04-30', source: 'endoflife' }] }),
]

export const applicationsFictives = (): Objet[] => [
  objets.application({
    id: 'APP-001', titre: 'ERP gestion commerciale', domaine: 'Ventes', criticite: 'haute', time: 'migrate', timeJustification: 'Remplacement par le futur ERP',
    criteres: { dette: c('forte'), stabilite: c('mauvaise'), completude: c('insuffisante'), satisfaction: c('moyenne') }, nombreUtilisateurs: users(850),
    santeTechnique: 1, adequationFonctionnelle: 2, retenueSante: retenue('proposee', 1, null, '2025-09-14'), retenueAdequation: retenue('proposee', 2, null, '2025-09-14'), revueNotationLe: '2025-09-14',
  }),
  objets.application({
    id: 'APP-002', titre: 'Portail distributeurs', domaine: 'Ventes', criticite: 'haute', time: 'invest', nature: 'developpement', hebergement: 'cloud',
    criteres: { dette: c('moyenne'), stabilite: c('bonne'), completude: c('partielle'), satisfaction: c('moyenne') }, nombreUtilisateurs: users(1400),
    santeTechnique: 3, adequationFonctionnelle: 3, retenueSante: retenue('forcee', 4, 'Montée de version du socle planifiée en T1 2027 (INI-001)'), retenueAdequation: retenue('proposee', 3),
    revueNotationLe: '2026-03-18', liens: [utilise('TEC-001', '22'), utilise('TEC-002', '15'), utilise('TEC-005', '3')],
  }),
  objets.application({ id: 'APP-003', titre: 'CRM ventes', domaine: 'Ventes', criticite: 'moyenne', time: 'invest', nombreUtilisateurs: users(320), santeTechnique: 4, adequationFonctionnelle: 4, revueNotationLe: '2026-06-02' }),
  objets.application({ id: 'APP-004', titre: "Plateforme d'échanges", domaine: 'Intégration', criticite: 'haute', time: 'invest', santeTechnique: 3, adequationFonctionnelle: 5, revueNotationLe: '2026-03-18' }),
  objets.application({ id: 'APP-005', titre: 'Entrepôt de données', domaine: 'Pilotage', criticite: 'moyenne', time: 'tolerate', nombreUtilisateurs: users(210), santeTechnique: 4, adequationFonctionnelle: 2, revueNotationLe: '2026-01-21' }),
  objets.application({
    id: 'APP-006', titre: 'Facturation clients', domaine: 'Finance', criticite: 'haute', statut: 'a_decommissionner', time: 'eliminate',
    criteres: { dette: c('forte'), completude: c('partielle'), satisfaction: c('mauvaise') }, nombreUtilisateurs: users(2100),
    santeTechnique: 2, adequationFonctionnelle: 2, retenueSante: retenue('forcee', 1, 'Correctifs de sécurité passés'), retenueAdequation: retenue('proposee', 2), revueNotationLe: '2026-03-18',
  }),
  objets.application({
    id: 'APP-007', titre: 'Gestion des contrats', domaine: 'Juridique', criticite: 'moyenne', time: 'migrate', nombreUtilisateurs: users(140),
    santeTechnique: 2, adequationFonctionnelle: 4, revueNotationLe: '2026-03-18', liens: [utilise('TEC-008', '11')],
  }),
  objets.application({ id: 'APP-008', titre: 'Annuaire et SSO', domaine: 'Sécurité', criticite: 'haute', time: 'invest', nombreUtilisateurs: users(3800), santeTechnique: 5, adequationFonctionnelle: 5, revueNotationLe: '2025-11-05' }),
  objets.application({
    id: 'APP-009', titre: 'Application mobile terrain', domaine: 'Ventes', criticite: 'moyenne', time: 'invest', nombreUtilisateurs: users(600),
    criteres: { completude: c('complete'), satisfaction: c('moyenne') },
  }),
  objets.application({ id: 'APP-010', titre: 'GED documentaire', domaine: 'Support', criticite: 'basse', time: 'tolerate', nombreUtilisateurs: users(90) }),
]

/** INI-014 (refonte du module de remises) livrée le 28/11/2026, touche APP-002 ; DEC-016 a posé le TIME d'APP-002. */
export const autresFictifs = (): Objet[] => [
  objets.initiative({ id: 'INI-014', titre: 'Refonte du module de remises', statut: 'cloturee', livreeLe: '2026-11-28', liens: [{ type: 'touche', cible: 'APP-002', nature: 'modifie' }] }),
  objets.adr({ id: 'DEC-016', statut: 'acceptee', dateDecision: '2026-03-18', titre: 'Classement TIME du portail', liens: [{ type: 'modifie', cible: 'APP-002', champ: 'time', valeur: 'invest' }] }),
]

/** Monde en mémoire avec le parc fictif, au 06/12/2026. */
export const mondeParc = async (roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  await m.poser(...technologiesFictives(), ...applicationsFictives(), ...autresFictifs())
  m.horloge.avancer(7 * 86_400)
  return m
}
