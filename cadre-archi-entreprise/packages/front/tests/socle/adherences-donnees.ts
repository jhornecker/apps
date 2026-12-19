import { mount } from '@vue/test-utils'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import Pill from '~/components/socle/Pill.vue'
import { creerI18n } from '~/i18n/options'
import { unites, type AdherenceApi, type MatriceAdherencesApi } from '~/utils/adherences'

/** Données et aides communes aux tests de la matrice et de la popup des adhérences. */
export const i18n = creerI18n()
export const adh = (surcharge: Partial<AdherenceApi> = {}): AdherenceApi => ({
  a: 'INI-001', b: 'INI-002', lotA: 'INI-001-L1', lotB: 'INI-002', signaux: [{ code: 'meme_application', poids: 4, elements: ['APP-001'] }], score: 4, eleve: false, etat: 'proposee', qualification: null,
  nouveauxSignaux: [], parLots: [{ a: 'INI-001-L1', b: 'INI-002', score: 4, eleve: false, signaux: [] }], aTitre: 'Portail', bTitre: 'ERP', aPortefeuille: 'digital', bPortefeuille: 'finance',
  entrePortefeuilles: true, qualifiee: null, conflitOuvert: false, statutDecision: null, ...surcharge,
})
export const matrice = (surcharge: Partial<MatriceAdherencesApi> = {}): MatriceAdherencesApi => ({
  seuil: 4, assistantActif: true, total: 3, filtreObligatoire: false, limite: 150, portefeuilles: ['digital', 'finance'], origines: ['metier'],
  initiatives: [
    { id: 'INI-001', titre: 'Portail', statut: 'en_instruction', portefeuille: 'digital', origine: 'metier', priorite: 'p3', periode: { debut: '2027-T1', fin: '2027-T2' }, scoreCumule: 4, lots: [{ id: 'INI-001-L1', titre: 'Socle', statut: 'a_planifier' }, { id: 'INI-001-L2', titre: 'Abandonné', statut: 'abandonne' }] },
    { id: 'INI-003', titre: 'Data', statut: 'en_instruction', portefeuille: 'digital', origine: 'metier', priorite: 'p3', periode: null, scoreCumule: 0, lots: [] },
    { id: 'INI-002', titre: 'ERP', statut: 'en_instruction', portefeuille: 'finance', origine: 'metier', priorite: 'p3', periode: { debut: '2028-T1', fin: '2028-T1' }, scoreCumule: 4, lots: [] },
  ],
  adherences: [adh()],
  dependances: [{ source: 'INI-003', sourceInitiative: 'INI-003', cible: 'INI-001', cibleResolue: 'INI-001-L1', cibleInitiative: 'INI-001', criticite: 'bloquante', nature: 'fin_debut', etat: 'non_tenue', nonTenue: true, conflitPriorite: false, justification: null, livrableAttendu: null, aConfirmer: false }],
  conflitsPriorite: [],
  arbitragesOuverts: [],
  bandeau: { nonQualifiees: 1, dependancesNonTenues: 1, conflitsOuverts: 0, plusAdherentes: [{ id: 'INI-001', titre: 'Portail', score: 4 }] },
  ...surcharge,
})
export const stubs = { IdLink: { props: ['id', 'titre'], template: '<a class="id">{{ id }}{{ titre ? " " + titre : "" }}</a>' }, Chargement: true, Erreur: true }
export const monter = (composant: object, props: object, plus: object = {}) => mount(composant, { props, global: { plugins: [i18n], components: { Carte, Pill, EtatVide }, stubs, ...plus } })
export const unite = (m: MatriceAdherencesApi, id: string, mode: 'initiatives' | 'lots' = 'initiatives') => {
  const u = unites(m, mode).find((x) => x.id === id)
  if (u === undefined) throw new Error(id)
  return u
}
