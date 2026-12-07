import { ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// Portefeuille fictif de la valeur (UX-E08-L2) : les initiatives, coûts et notes des maquettes `docs/maquettes/valeur/` (écrans 1, 2 et 4 ; K€ × 1 000), cohérents
// avec les règles du serveur. Sert aux tests de l'application et génère les données des tests front (`valeur-fixtures.test.ts`, `cout-valeur-fixtures.test.ts`).

const K = 1_000
export const PORTEFEUILLES_VALEUR = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'dig', libelle: 'Digital' }, { code: 'fin', libelle: 'Finance' }, { code: 'dat', libelle: 'Data' }] })
const sous = (k: number) => [{ libelle: null, montant: k * K, nature: 'capex', source: 'interne' }]
type Notes = readonly [number | null, number | null, number | null, number | null]
const wsjf = ([valeurMetier, urgence, reductionRisque, effetLevier]: Notes, taille: number | null = null) => ({ valeurMetier, urgence, reductionRisque, taille, effetLevier })
const initiative = (id: string, titre: string, portefeuille: string, priorite: string, cout: number, duree: number, notes: Notes | null, s: object) =>
  objets.initiative({ id, titre, portefeuille, priorite, statut: 'en_instruction', sousEnveloppes: sous(cout), dureeTrimestres: duree, wsjf: notes === null ? null : wsjf(notes, 3), ...s })
const retenue = (campagne: string, demarrage: string) => ({ statutBudget: 'engagee', demarrage, campagneRetenue: campagne })
const projetee = (souhait: string) => ({ statutBudget: 'qualifiee', demarrage: null, dateSouhaitee: souhait })

export const initiativesValeur = () => [
  initiative('INI-001', 'Portail self-service distributeurs', 'dig', 'p1', 3_100, 4, [4, 3, 2, 5], {
    ...retenue('EXE-2027-T1', '2027-T1'),
    valeur: { nature: ['cout_evite', 'qualitatif'], valeurAttendue: 'Image : un seul accès pour les clients, fin des trois portails. Environ 400 k€ par an de support évité à partir de 2028.' },
  }),
  initiative('INI-009', 'Refonte de la facturation', 'fin', 'p1', 1_600, 4, [4, 5, 4, 2], retenue('EXE-2027-S1', '2027-T1')),
  initiative('INI-006', 'Référentiel client unique', 'dat', 'p2', 1_400, 2, [4, 3, 3, 4], retenue('EXE-2027-T1', '2027-T1')),
  initiative('INI-012', 'Signature électronique des contrats', 'dig', 'p2', 900, 2, [2, 3, 2, 2], retenue('EXE-2027-T1', '2027-T1')),
  initiative('INI-015', 'Tableau de bord du risque', 'dat', 'p3', 400, 2, [4, 3, 3, 2], retenue('EXE-2027-T1', '2027-T2')),
  initiative('INI-018', 'Mobilité des équipes terrain', 'dig', 'p3', 520, 2, [3, 2, 1, 2], retenue('EXE-2027-T1', '2027-T3')),
  initiative('INI-020', 'Socle data lake', 'dat', 'p3', 600, 3, [3, 4, 3, 4], projetee('2027-T2')),
  initiative('INI-022', 'GED des pièces comptables', 'fin', 'p3', 300, 2, [3, 2, 2, 1], projetee('2027-T3')),
  initiative('INI-024', 'Assistant conversationnel client', 'dig', 'p3', 210, 2, null, projetee('2027-T4')),
  objets.initiative({ id: 'INI-031', titre: 'Espace documentaire partenaires', portefeuille: 'dig', statut: 'en_instruction' }),
]

export const exerciceValeur = () => objets.exercice({
  enveloppe: 22_500 * K, fraisStructure: 5_000 * K, runExistant: 7_500 * K,
  portefeuilles: [
    { portefeuille: 'dig', enveloppe: 4_000 * K, tj: null, capaciteEtp: 3 },
    { portefeuille: 'fin', enveloppe: 2_400 * K, tj: null, capaciteEtp: 1 },
    { portefeuille: 'dat', enveloppe: 2_400 * K, tj: null, capaciteEtp: 2 },
  ],
  campagnes: [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }, { periode: 't1', portefeuilles: ['dig', 'dat'], etat: 'en_cours' }, { periode: 's1', portefeuilles: ['fin'], etat: 'en_cours' }],
})

/** Le monde fictif, pour un rôle ; extensions Architecture et Budget actives. */
export const mondeValeur = async (roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  await m.poser(exerciceValeur(), ...initiativesValeur())
  return { ...m, deps: { ...m.deps, extensions: ['architecture', 'budget'] as const, portefeuilles: PORTEFEUILLES_VALEUR } }
}
