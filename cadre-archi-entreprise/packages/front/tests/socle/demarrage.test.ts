import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BarreDemarrage from '~/components/initiatives/BarreDemarrage.vue'
import Tableau from '~/components/socle/Tableau.vue'
import { creerI18n } from '~/i18n/options'
import { cleTriDemarrage, cleTriPriorite, compteRendu, groupesAnnulation, type ResultatDemarrageApi } from '~/utils/demarrage'
import { pastilleModifiable } from '~/utils/edition'
import { formaterChamp } from '~/utils/fiches/format'
import { LISTES } from '~/utils/listes'

// UX-E03-F08 : tableau des initiatives (démarrage, priorité sur place, sélection en masse, colonnes selon les extensions).
const r = (id: string, issue: ResultatDemarrageApi['issue'], avant: string | null, code: ResultatDemarrageApi['code'] = null): ResultatDemarrageApi => ({ id, issue, avant, code })

describe('utils/demarrage', () => {
  it('trie les démarrages chronologiquement, « année suivante » après l’année en cours, vides en bas', () => {
    const cles = ['2026-T3', 'annee_suivante', '2026-T1', null].map((v) => cleTriDemarrage(v, 2026))
    expect(cles[2]).toBeLessThan(cles[0] as number)
    expect(cles[0]).toBeLessThan(cles[1] as number)
    expect(cles[3]).toBeNull()
  })
  it('trie les priorités : P1 classées par rang, P1 non classées, P2, P3', () => {
    expect(cleTriPriorite('p1', 2)).toBeLessThan(cleTriPriorite('p1', null) as number)
    expect(cleTriPriorite('p1', null)).toBeLessThan(cleTriPriorite('p2', null) as number)
    expect(cleTriPriorite('p2', null)).toBeLessThan(cleTriPriorite('p3', null) as number)
  })
  it('rend le compte rendu et regroupe l’annulation par valeur d’avant, sans les refusées', () => {
    const res = [r('INI-001', 'modifiee', null), r('INI-002', 'modifiee', null), r('INI-003', 'modifiee', '2026-T4'), r('INI-004', 'inchangee', null), r('INI-005', 'refusee', null, 'initiative_demarree')]
    expect(compteRendu(res)).toEqual({ modifiees: 3, inchangees: 1, refusees: 1, motifs: ['initiative_demarree'] })
    expect(groupesAnnulation(res)).toEqual([{ demarrage: null, ids: ['INI-001', 'INI-002'] }, { demarrage: '2026-T4', ids: ['INI-003'] }])
  })
})

describe('priorité et démarrage sur place', () => {
  it('priorité : liste P1, P2, P3 par definirPriorite, seulement si le serveur l’annonce', () => {
    expect(pastilleModifiable('initiative', 'priorite', ['titre'], true)).toBeUndefined()
    const p = pastilleModifiable('initiative', 'priorite', ['priorite'], true)
    expect(p?.options).toEqual(['p1', 'p2', 'p3'])
    expect(p?.ecrire({ id: 'INI-001' } as never, 'p2', null)).toEqual({ commande: 'definirPriorite', corps: { id: 'INI-001', priorite: 'p2' } })
  })
  it('démarrage : T1 à T4 et année suivante par definirDemarrage', () => {
    const p = pastilleModifiable('initiative', 'demarrage', ['demarrage'], false)
    expect(p?.options).toEqual(['T1', 'T2', 'T3', 'T4', 'annee_suivante'])
    expect(p?.ecrire({ id: 'INI-001' } as never, 'T2', null)).toEqual({ commande: 'definirDemarrage', corps: { ids: ['INI-001'], demarrage: 'T2' } })
  })
  it('formate le démarrage : trimestre absolu ou année suivante', () => {
    const outils = { t: (c: string) => c, te: () => false, date: String, echeance: (v: string | number) => `ech:${String(v)}`, nombre: String }
    expect(formaterChamp({ cle: 'demarrage', format: 'demarrage', valeur: '2026-T2' }, outils)).toBe('ech:2026-T2')
    expect(formaterChamp({ cle: 'demarrage', format: 'demarrage', valeur: 'annee_suivante' }, outils)).toBe('liste.initiatives.demarrage_annee_suivante')
  })
})

describe('configuration LISTES.initiatives', () => {
  const cols = LISTES['initiatives']?.colonnes ?? []
  it('charge et budget dépendent de leur extension ; dates renommées ; démarrage présent', () => {
    expect(cols.find((c) => c.cle === 'chargeJh')?.extension).toBe('capacite')
    expect(cols.find((c) => c.cle === 'budget')?.extension).toBe('budget')
    expect(cols.map((c) => c.libelle)).toEqual(expect.arrayContaining(['liste.initiatives.col.date_souhaitee', 'liste.initiatives.col.echeance_souhaitee', 'liste.initiatives.col.echeance']))
    expect(cols.some((c) => c.cle === 'demarrage' && c.cellule === 'demarrage')).toBe(true)
    expect(LISTES['initiatives']?.selection).toBe(true)
  })
  it('chaque libellé de colonne existe dans les locales', () => {
    const i18n = creerI18n()
    for (const c of cols) if (c.libelle !== undefined) expect(i18n.global.te(c.libelle), c.libelle).toBe(true)
  })
})

describe('Tableau : tri par valeur et sélection', () => {
  const lignes = [{ id: 'INI-001', prio: 'P3', k: 3 }, { id: 'INI-002', prio: 'P1', k: 1 }, { id: 'INI-003', prio: '', k: null }]
  const monter = (selection: string[] = []) =>
    mount(Tableau, {
      props: { colonnes: [{ cle: 'id', libelle: 'ID' }, { cle: 'prio', libelle: 'Priorité', valeurTri: (l) => l['k'] as number | null }], lignes, cleLigne: 'id', selectionnable: true, selection, etiquetteTout: 'Tout', etiquetteLigne: (l) => `Choisir ${String(l['id'])}` },
      global: { plugins: [creerI18n()], stubs: { EtatVide: true } },
    })
  it('trie sur la valeur de tri, les vides restent en bas dans les deux sens', async () => {
    const w = monter()
    const ids = () => w.findAll('tbody tr').map((tr) => tr.findAll('td')[1]?.text())
    await w.findAll('th button')[1]?.trigger('click')
    expect(ids()).toEqual(['INI-002', 'INI-001', 'INI-003'])
    await w.findAll('th button')[1]?.trigger('click')
    expect(ids()).toEqual(['INI-001', 'INI-002', 'INI-003'])
  })
  it('cases à cocher étiquetées : une ligne, puis tout', async () => {
    const w = monter()
    await w.find('input[aria-label="Choisir INI-002"]').setValue(true)
    expect(w.emitted('update:selection')?.[0]).toEqual([['INI-002']])
    await w.find('input[aria-label="Tout"]').setValue(true)
    expect((w.emitted('update:selection')?.[1]?.[0] as string[]).toSorted()).toEqual(['INI-001', 'INI-002', 'INI-003'])
  })
})

describe('BarreDemarrage', () => {
  const ecrire = vi.fn()
  beforeEach(() => {
    ecrire.mockReset()
    vi.stubGlobal('useApi', () => ({ ecrire }))
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const monter = (ids: string[]) => mount(BarreDemarrage, { props: { ids }, global: { plugins: [creerI18n()] } })

  it('rien à afficher sans initiative cochée', () => {
    expect(monter([]).find('[role="group"]').exists()).toBe(false)
  })
  it('propose T1 à T4 et année suivante, applique, rend le compte rendu et permet d’annuler', async () => {
    ecrire.mockResolvedValueOnce({ resultats: [r('INI-001', 'modifiee', null), r('INI-002', 'modifiee', '2026-T4')] }).mockResolvedValueOnce({ resultats: [] })
    const w = monter(['INI-001', 'INI-002'])
    expect(w.findAll('[role="group"] button').map((b) => b.text()).slice(0, 5)).toEqual(['T1', 'T2', 'T3', 'T4', 'Année suivante'])
    await w.findAll('[role="group"] button')[1]?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/definirDemarrage', 'POST', { ids: ['INI-001', 'INI-002'], demarrage: 'T2' })
    expect(w.find('[role="status"]').text()).toContain('2 initiatives démarrent en T2')
    expect(w.emitted('fait')).toHaveLength(1)
    await w.find('[role="status"] button').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenNthCalledWith(2, 'commandes/definirDemarrage', 'POST', { ids: ['INI-001'], demarrage: null })
    expect(ecrire).toHaveBeenNthCalledWith(3, 'commandes/definirDemarrage', 'POST', { ids: ['INI-002'], demarrage: '2026-T4' })
    expect(w.find('[role="status"]').text()).toContain('rétabli pour 2 initiatives')
  })
  it('dit les refus avec leur motif, jamais muets', async () => {
    ecrire.mockResolvedValueOnce({ resultats: [r('INI-001', 'modifiee', null), r('INI-002', 'refusee', null, 'initiative_demarree')] })
    const w = monter(['INI-001', 'INI-002'])
    await w.findAll('[role="group"] button')[4]?.trigger('click')
    await flushPromises()
    const texte = w.find('[role="status"]').text()
    expect(texte).toContain('1 initiative démarre l\'année suivante')
    expect(texte).toContain('1 initiative refusée')
    expect(texte).toContain('en cours, livrée ou abandonnée')
  })
  it('une erreur d’API est dite et ne propose pas d’annuler', async () => {
    ecrire.mockRejectedValueOnce(new Error('x'))
    const w = monter(['INI-001'])
    await w.findAll('[role="group"] button')[0]?.trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('rien n\'a été modifié')
    expect(w.find('[role="alert"] button').exists()).toBe(false)
  })
})
