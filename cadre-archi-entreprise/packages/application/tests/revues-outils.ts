import { DecisionId, InstanceId, IniId, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT } from '@cadre/domaine'
import { IdentiteMemoire } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// Données fictives des tests de revues d'engagement (UX-E21-R4) : une initiative en réalisation, une séance de comité d'investissement, des identités d'appoint.

export const INI = IniId.parse('INI-001')
export const SEANCE = InstanceId.parse('INS-01')
export const SEANCE_2 = InstanceId.parse('INS-02')
export const decisionId = (id: string) => DecisionId.parse(id)
export const PORTEUR = 'p.martin'

/** Initiative fictive : en avant-projet (porte B possible), porteur `p.martin`, deux lots. */
export const initiative = (surcharge: object = {}) =>
  objets.initiative({
    statut: 'en_instruction', validation: 'avant_projet', porteur: PORTEUR, wsjf: { valeurMetier: 4, urgence: 3, reductionRisque: 3, taille: 3, effetLevier: 4 },
    lots: [{ id: 'INI-001-L1', titre: 'Socle', statut: 'a_planifier' }, { id: 'INI-001-L2', titre: 'Portail', statut: 'a_planifier' }], compteurLots: 2,
    ...surcharge,
  })

/**
 * Paramétrage où la porte B garde un attendu **à déclarer à la main** (`note_comite`) : le défaut n'en a plus (tout se calcule), mais un client peut en ajouter ;
 * c'est ce qu'exercent les tests de `renseignerAttenduRevue`.
 */
type LecteurPortefeuilles = { lire(): Promise<{ parametrage: typeof PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT; erreur: string | null; source: 'fichier' | 'defaut' }> }
export const avecAttenduManuel = <D extends object>(deps: D): D => {
  const origine = (deps as { portefeuilles?: LecteurPortefeuilles }).portefeuilles
  const lu = async () => origine?.lire() ?? { parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, erreur: null, source: 'defaut' as const }
  return {
    ...deps,
    portefeuilles: {
      ...origine,
      lire: async () => {
        const e = await lu()
        const p = e.parametrage
        return { ...e, parametrage: { ...p, portes: { ...p.portes, b: { ...p.portes.b, attendus: [...p.portes.b.attendus, 'note_comite'] } } } }
      },
    },
  }
}

/** Séance fictive du comité d'investissement. */
export const seance = (id: string = SEANCE, date = '2027-01-26', surcharge: object = {}) =>
  objets.revue({ id, typeInstance: 'comite_investissement', organe: null, date, titre: `Comité ${id}`, ...surcharge })

/** Monde en mémoire avec l'initiative et deux séances. */
export const mondeRevues = async (roles: Parameters<typeof monde>[0] = ['architecte'], id = 'a.durand', ini: object = {}): Promise<Monde> => {
  const m = monde(roles, id)
  await m.poser(initiative(ini), seance(), seance(SEANCE_2, '2027-03-02'))
  return m
}

/** Comme `mondeRevues`, avec la porte B qui garde un attendu à déclarer à la main. */
export const mondeRevuesManuel = async (...a: Parameters<typeof mondeRevues>): Promise<Monde> => {
  const m = await mondeRevues(...a)
  Object.assign(m.deps, avecAttenduManuel(m.deps))
  return m
}

/** Mêmes dépendances, autre identité : prépare un état (revue, décision soumise) avec les droits qu'il faut, sans toucher à l'identité du test. */
export const commeAdmin = (m: Monde) => ({ ...m.deps, identite: IdentiteMemoire.avecRoles('admin.setup', 'architecte', 'decideur') })
export const commeDecideur = (m: Monde, id = 'd.leroy') => ({ ...m.deps, identite: IdentiteMemoire.avecRoles(id, 'decideur') })

/** Relit l'initiative et sa revue dans l'index. */
export const revuesDe = async (m: Monde) => {
  const o = await m.index.lire(INI)
  return o?.type === 'initiative' ? o : undefined
}

/** Une revue brute (avant sa mise dans l'initiative) : porte A ou B ouverte, par défaut. */
export const revueBrute = (surcharge: object = {}) => ({ id: 'INI-001-E1', type: 'b', creeLe: '2026-11-20', creePar: 'a.durand', ...surcharge })

/** Initiative chiffrée (300 k€ alloués, 6 trimestres) pour les tests avec l'extension Budget. */
export const BUDGET = {
  sousEnveloppes: [{ libelle: null, montant: 300_000, nature: 'capex', source: 'interne' }], coutTotalAlloue: 300_000, dureeTrimestres: 6, demarrage: '2027-T1',
}

/** Monde avec l'extension Budget et l'exercice 2027 (les montants sont lus et contrôlés). */
export const mondeBudget = async (roles: Parameters<typeof monde>[0] = ['architecte'], id = 'a.durand', ini: object = {}): Promise<Monde> => {
  const m = await mondeRevues(roles, id, { ...BUDGET, ...ini })
  await m.poser(objets.exercice())
  Object.assign(m.deps, { extensions: ['budget'] })
  return m
}
