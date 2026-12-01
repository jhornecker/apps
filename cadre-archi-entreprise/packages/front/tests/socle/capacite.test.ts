import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ParametrageCapacite from '~/components/capacite/ParametrageCapacite.vue'
import TaillesCharges from '~/components/capacite/TaillesCharges.vue'
import { creerI18n } from '~/i18n/options'
import { couleurVerdict, type ParametresCapaciteApi, type SaisieInitiativeApi } from '~/utils/capacite'

const i18n = creerI18n()
const Carte = { props: ['titre'], template: '<section><h2>{{ titre }}</h2><slot /></section>' }
const EtatVide = { props: ['titre', 'texte'], template: '<p>{{ texte }}</p>' }
const IdLink = { props: ['id', 'titre'], template: '<a>{{ id }} {{ titre }}</a>' }
const Pill = { props: ['libelle'], template: '<span class="pill">{{ libelle }}</span>' }
const global = { plugins: [i18n], components: { Carte, EtatVide, IdLink, Pill } }

const PARAMETRES = { devNominal: 3, devMax: 5, engagementMinMois: 12, seuilOccupationNouvelleSquad: 0.7, joursProductifsTrimestre: 55, focalisation: 0.8, toleranceRetardTrimestres: 1, taillesJh: { XS: 20, S: 60, M: 150, L: 400, XL: 1000 } }
const DONNEES: ParametresCapaciteApi = {
  parametres: PARAMETRES,
  portefeuilles: [{
    code: 'digital', libelle: 'Digital', enveloppeSquads: 3, accompagnementPct: 20,
    gabarits: [{ code: 'squad_digital', libelle: null, nominal: { lead: 1, dev: 3, qa: 1 }, coutAnnuel: 900000, coutExtensionPersonneAn: 110000, effectifNominal: 5, effectifEtendu: 7, cafNominalJh: 220, cafEtendueJh: 308, parametresEffectifs: { ...PARAMETRES, devMax: 4 } }],
  }],
  equipesTransverses: [], erreur: null,
}

describe('ParametrageCapacite (F01)', () => {
  it('affiche les paramètres, l\'enveloppe, les gabarits avec leur CAF calculée par le serveur et leurs surcharges', () => {
    const w = mount(ParametrageCapacite, { props: { donnees: DONNEES, portefeuille: 'digital', libelle: 'Digital' }, global })
    const t = w.text()
    expect(t).toContain('Enveloppe : 3 squads')
    expect(t).toContain('Accompagnement par défaut : 20 %')
    expect(t).toContain('1 lead, 3 dev, 1 QA')
    expect(t).toMatch(/220\s*\/\s*308/)
    expect(t).toContain('Dev par squad (extension maximale)')
    expect(t).not.toContain('devMax')
    expect(t).toMatch(/Dev par squad \(nominal\)\s*3/)
    expect(t).toMatch(/XL1\D000/)
  })
  it('portefeuille sans gabarit : état vide qui dit ce que fait le calcul ; fichier invalide signalé', () => {
    const w = mount(ParametrageCapacite, { props: { donnees: { ...DONNEES, erreur: 'parametres_caf.devMax : invalide' }, portefeuille: 'finance', libelle: 'Finance' }, global })
    expect(w.text()).toContain('Aucun gabarit paramétré')
    expect(w.text()).toContain('Enveloppe de squads non renseignée')
    expect(w.find('[role="alert"]').text()).toContain('dernier paramétrage valide')
  })
})

const SAISIES: SaisieInitiativeApi[] = [
  { id: 'INI-001', titre: 'Portail', statut: 'en_instruction', priorite: 'p1', taille: 'M', chargeJh: null, confiance: 'haute', accompagnementPct: 20, modifiable: true, lots: [
    { id: 'INI-001-L1', titre: 'Souscription', statut: 'a_planifier', taille: 'S', chargeJh: null, confiance: null },
    { id: 'INI-001-L2', titre: 'Prévoyance', statut: 'a_planifier', taille: null, chargeJh: null, confiance: null },
  ] },
  { id: 'INI-002', titre: 'Autre', statut: 'cloturee', priorite: 'p3', taille: null, chargeJh: null, confiance: null, accompagnementPct: null, modifiable: false, lots: [] },
]
const LOTS = [
  { cle: 'INI-001-L1', initiative: 'INI-001', titreInitiative: 'Portail', titreLot: 'Souscription', statut: 'a_planifier', priorite: 'p1', chargeJh: 60, confiance: 'haute', placement: null },
  { cle: 'INI-001-L2', initiative: 'INI-001', titreInitiative: 'Portail', titreLot: 'Prévoyance', statut: 'a_planifier', priorite: 'p1', chargeJh: null, confiance: null, placement: null },
  { cle: 'INI-002', initiative: 'INI-002', titreInitiative: 'Autre', titreLot: null, statut: 'a_planifier', priorite: 'p3', chargeJh: null, confiance: null, placement: null },
]

describe('TaillesCharges (F02)', () => {
  it('liste initiatives et lots, la charge retenue vient du serveur, un lot sans taille est « non chiffré »', () => {
    const w = mount(TaillesCharges, { props: { saisies: SAISIES, lots: LOTS, occupe: false }, global })
    expect(w.text()).toContain('INI-001-L1')
    expect(w.text()).toContain('60')
    expect(w.findAll('.pill').map((p) => p.text())).toEqual(['Non chiffré', 'Non chiffré'])
    expect(w.text()).toContain('1 lots chiffrés, 2 non chiffrés')
  })
  it('un changement de taille émet la commande ; une initiative en lecture seule n\'a aucun contrôle actif', async () => {
    const w = mount(TaillesCharges, { props: { saisies: SAISIES, lots: LOTS, occupe: false }, global })
    const taille = w.get('select[aria-label="Taille INI-001"]')
    await taille.setValue('L')
    expect(w.emitted('initiative')).toEqual([['INI-001', { taille: 'L' }]])
    await w.get('input[aria-label="Charge (j/h) INI-001-L1"]').setValue('250')
    expect(w.emitted('lot')).toEqual([['INI-001-L1', { chargeJh: 250 }]])
    await w.get('input[aria-label="Accompagnement (%) INI-001"]').setValue('')
    expect(w.emitted('initiative')?.[1]).toEqual(['INI-001', { accompagnementPct: null }])
    expect(w.get('select[aria-label="Taille INI-002"]').attributes('disabled')).toBeDefined()
  })
  it('les contrôles sont inactifs pendant une écriture', () => {
    const w = mount(TaillesCharges, { props: { saisies: SAISIES, lots: LOTS, occupe: true }, global })
    expect(w.findAll('select, input').every((c) => c.attributes('disabled') !== undefined)).toBe(true)
  })
})

describe('couleurs du verdict', () => {
  it('vert, orange, rouge selon l\'état, par les couleurs de statut du thème', () => {
    expect([couleurVerdict('nominal'), couleurVerdict('etendu'), couleurVerdict('ne_rentre_pas')]).toEqual(['conforme', 'attente', 'ecart'])
  })
})
