import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import AlertesRattachement from '~/components/fiches/AlertesRattachement.vue'
import FormulaireEdition from '~/components/fiches/FormulaireEdition.vue'
import ListeObjets from '~/components/socle/ListeObjets.vue'
import PastilleOrigine from '~/components/socle/PastilleOrigine.vue'
import Carte from '~/components/socle/Carte.vue'
import Pill from '~/components/socle/Pill.vue'
import { creerI18n } from '~/i18n/options'
import { configurationDe } from '~/utils/fiches/configuration'
import { construireFiche } from '~/utils/fiches/construire'
import { formaterChamp } from '~/utils/fiches/format'
import { LISTES } from '~/utils/listes'
import { libellePortefeuille, NB_TEINTES_ORIGINE, teinteOrigine, type ParametrageApi } from '~/utils/parametrage'
import type { FicheApi } from '~/utils/fiches/types'

const PARAM: ParametrageApi = {
  origines: ['metier', 'architecture', 'technique', 'modernisation', 'reglementaire'],
  portefeuilles: [{ code: 'digital', libelle: 'Digital', proprietaire: null, instance: null, plafondP1: 5, tjmInterne: null, tjmExterne: null }, { code: 'finance', libelle: 'Finance', proprietaire: null, instance: null, plafondP1: null, tjmInterne: null, tjmExterne: null }],
  erreur: null, source: 'fichier',
}
const i18n = creerI18n()

describe('utilitaires de paramétrage', () => {
  it('libellé du portefeuille ; le code lui-même s\'il n\'est plus paramétré', () => {
    expect(libellePortefeuille(PARAM, 'digital')).toBe('Digital')
    expect(libellePortefeuille(PARAM, 'data')).toBe('data')
  })
  it('teinte d\'origine : le rang dans le paramétrage (stable) ; neutre (0) si absente ou inconnue', () => {
    expect(PARAM.origines.map((o) => teinteOrigine(PARAM.origines, o))).toEqual([1, 2, 3, 4, 5])
    expect(teinteOrigine(PARAM.origines, 'sport')).toBe(0)
    expect(teinteOrigine(PARAM.origines, null)).toBe(0)
    expect(teinteOrigine(PARAM.origines, undefined)).toBe(0)
    const longue = Array.from({ length: 9 }, (_, i) => `o${String(i)}`)
    expect(longue.map((o) => teinteOrigine(longue, o))).toEqual([1, 2, 3, 4, 5, 6, 1, 2, 3])
    expect(NB_TEINTES_ORIGINE).toBe(6)
  })
})

describe('formats portefeuille et origine', () => {
  const o = { t: (c: string) => c, te: (c: string) => c === 'code.origine.metier', date: String, echeance: (v: string | number) => `ech:${String(v)}`, nombre: String }
  it('portefeuille : libellé paramétré, sinon le code', () => {
    expect(formaterChamp({ cle: 'portefeuille', format: 'portefeuille', valeur: 'digital' }, { ...o, portefeuille: (c) => (c === 'digital' ? 'Digital' : c) })).toBe('Digital')
    expect(formaterChamp({ cle: 'portefeuille', format: 'portefeuille', valeur: 'x' }, o)).toBe('x')
  })
  it('origine : traduite, sinon le code ; date souhaitée en trimestre', () => {
    expect(formaterChamp({ cle: 'origine', format: 'origine', valeur: 'metier' }, o)).toBe('code.origine.metier')
    expect(formaterChamp({ cle: 'origine', format: 'origine', valeur: 'sport' }, o)).toBe('sport')
    expect(formaterChamp({ cle: 'dateSouhaitee', format: 'echeance', valeur: '2027-T3' }, o)).toBe('ech:2027-T3')
  })
})

describe('configuration', () => {
  it('la fiche d\'une initiative affiche portefeuille et origine (le calendrier vient du serveur) ; vides, ils ne sont pas listés', () => {
    const fiche: FicheApi = { objet: { id: 'INI-001', type: 'initiative', titre: 'P', statut: 'brouillon', portefeuille: 'digital', origine: 'metier' }, sortants: [], entrants: [] }
    const v = construireFiche(fiche)
    expect(v.attributs.map((a) => a.cle).slice(0, 3)).toEqual(['portefeuille', 'origine'])
    const sans = construireFiche({ ...fiche, objet: { ...fiche.objet, portefeuille: null, origine: null, dateSouhaitee: null } })
    expect(sans.attributs.map((a) => a.cle)).not.toContain('portefeuille')
    expect(configurationDe('initiative').attributs.length).toBeGreaterThan(3)
  })
  it('la liste des initiatives filtre par portefeuille et origine (options du paramétrage)', () => {
    expect(LISTES['initiatives']?.filtres.filter((f) => f.kind === 'parametre').map((f) => f.cle)).toEqual(['portefeuille', 'origine'])
    expect(LISTES['initiatives']?.colonnes.map((c) => c.cle)).toEqual(expect.arrayContaining(['portefeuille', 'origine', 'dateSouhaitee']))
  })
})

describe('PastilleOrigine', () => {
  it('affiche le libellé traduit et la teinte du rang de l\'origine', () => {
    const w = mount(PastilleOrigine, { props: { code: 'technique', origines: PARAM.origines }, global: { plugins: [i18n] } })
    expect(w.text()).toBe('Technique')
    expect(w.classes()).toContain('origine--3')
  })
  it('une origine inconnue garde son code et la teinte neutre ; aucune couleur en dur', () => {
    const w = mount(PastilleOrigine, { props: { code: 'sport', origines: PARAM.origines }, global: { plugins: [i18n] } })
    expect(w.text()).toBe('sport')
    expect(w.classes()).toContain('origine--0')
  })
})

describe('AlertesRattachement', () => {
  beforeEach(() => { vi.stubGlobal('useApi', () => ({ lire: async () => ({ alertes: ['portefeuille_manquant', 'origine_inconnue'] }) })) })
  afterEach(() => { vi.unstubAllGlobals() })
  it('signale « à rattacher » et un code inconnu, en texte traduit', async () => {
    const w = mount(AlertesRattachement, { props: { id: 'INI-001' }, global: { plugins: [i18n], components: { Pill } } })
    await flushPromises()
    expect(w.findAll('li')).toHaveLength(2)
    expect(w.text()).toContain('à rattacher')
    expect(w.text()).toContain('origine')
  })
  it('sans alerte, rien n\'est affiché ; une lecture en échec n\'affiche rien et ne casse pas', async () => {
    vi.stubGlobal('useApi', () => ({ lire: async () => { throw new Error('x') } }))
    const w = mount(AlertesRattachement, { props: { id: 'INI-001' }, global: { plugins: [i18n], components: { Pill } } })
    await flushPromises()
    expect(w.find('ul').exists()).toBe(false)
  })
})

describe('liste des initiatives : filtres paramétrés', () => {
  const lire = vi.fn(async () => [])
  beforeEach(() => {
    vi.stubGlobal('useApi', () => ({ lire }))
    vi.stubGlobal('useParametrage', () => ({ parametrage: ref(PARAM), charger: async () => undefined, libelle: (c: string) => libellePortefeuille(PARAM, c) }))
    vi.stubGlobal('useFormat', () => ({ date: String, echeance: String, nombre: String }))
    vi.stubGlobal('useI18nStatut', () => ({ libelleStatut: (_t: string, s: string) => s }))
    vi.stubGlobal('useSession', () => ({ etat: ref({ roles: ['architecte'] }) }))
    vi.stubGlobal('useRoute', () => ({ query: {}, path: '/' }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals(); lire.mockClear() })
  const monter = () => mount(ListeObjets, { props: { rubrique: 'initiatives' }, global: { plugins: [i18n], components: { Carte }, stubs: { Chargement: true, Erreur: true, Tableau: true, EtatVide: true, FormulaireCommande: true } } })

  it('propose les portefeuilles (libellés du paramétrage) et les origines (traduites)', async () => {
    const w = monter()
    await flushPromises()
    const options = w.findAll('select').map((s) => s.findAll('option').map((o) => o.text()))
    expect(options.some((o) => o.includes('Tous les portefeuilles') && o.includes('Digital') && o.includes('Finance'))).toBe(true)
    expect(options.some((o) => o.includes('Toutes les origines') && o.includes('Métier') && o.includes('Réglementaire'))).toBe(true)
    w.unmount()
  })
  it('un filtre choisi part dans la requête de liste', async () => {
    const w = monter()
    await flushPromises()
    const select = w.findAll('select').find((s) => s.findAll('option').some((o) => o.text() === 'Digital'))
    await select?.setValue('digital')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith(expect.stringContaining('portefeuille=digital'))
    w.unmount()
  })
  it('signale un paramétrage invalide sans bloquer la liste', async () => {
    vi.stubGlobal('useParametrage', () => ({ parametrage: ref({ ...PARAM, erreur: 'portefeuilles.0.code' }), charger: async () => undefined, libelle: (c: string) => c }))
    const w = monter()
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('portefeuilles.0.code')
    w.unmount()
  })
})

describe('FormulaireEdition : portefeuille et origine', () => {
  beforeEach(() => {
    vi.stubGlobal('useApi', () => ({ lire: async () => ({}), ecrire: vi.fn(async () => ({})) }))
    vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => PARAM), charger: async () => undefined, libelle: (c: string) => c }))
    vi.stubGlobal('useFormat', () => ({ date: String }))
    vi.stubGlobal('useSession', () => ({ etat: ref({ roles: ['architecte'] }) }))
    vi.stubGlobal('computed', computed)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  it('un choix paramétré propose les codes du paramétrage, plus la valeur actuelle si elle n\'y est plus', () => {
    const fiche = construireFiche({
      objet: { id: 'INI-001', type: 'initiative', titre: 'P', statut: 'brouillon', portefeuille: 'data', origine: 'metier', dateSouhaitee: null, creePar: 'a', creeLe: '2026-11-20', modifiePar: 'a', modifieLe: '2026-11-28' },
      sortants: [], entrants: [], modifiable: ['titre', 'portefeuille', 'origine'], empreinte: 'e',
    })
    const w = mount(FormulaireEdition, { props: { fiche }, global: { plugins: [i18n], components: { Carte } } })
    const portefeuille = w.findAll('#e-portefeuille option').map((o) => o.text())
    expect(portefeuille).toEqual(expect.arrayContaining(['Digital', 'Finance', 'data']))
    expect(w.findAll('#e-origine option').map((o) => o.text())).toEqual(expect.arrayContaining(['Métier', 'Réglementaire']))
    expect(w.find('.calendrier-ailleurs').exists()).toBe(true)
    w.unmount()
  })
})
