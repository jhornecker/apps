import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import GrilleArbitrage from '~/components/budget/GrilleArbitrage.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import Pill from '~/components/socle/Pill.vue'
import { creerI18n } from '~/i18n/options'
import {
  chaineDeCriteres, classesLigne, cochables, CRITERES_PAR_DEFAUT, criteresDeRequete, lignesTableau, nombreFiltres, requeteDeCriteres, selectionConservee, type GrilleApi,
} from '~/utils/grille'
import { teintePortefeuille } from '~/utils/roadmap'
import { fixerMode } from '../cookies'
import { LIBELLES_PORTEFEUILLES } from './budget-fixtures'
import { grille, ligneGrille } from './campagne-fixtures'

/** Un élément attendu : son absence est l'échec du test (pas de `!`). */
const el = <T>(x: T | undefined): T => {
  if (x === undefined) throw new Error('élément absent')
  return x
}
const net = (texte: string): string => texte.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()
const libelle = (c: string): string => LIBELLES_PORTEFEUILLES[c] ?? c
const global = { plugins: [creerI18n()], components: { EtatVide, Pill }, stubs: { IdLink: { props: ['id'], template: '<a class="id">{{ id }}</a>' } } }

describe('utils/grille : rien qu\'un rangement', () => {
  it('la ligne de flottaison vient juste avant la ligne que le serveur désigne ; l\'ordre reçu est conservé', () => {
    const l = lignesTableau(grille().blocs, 'classique')
    expect(l.map((x) => x['_type'] === 'ligne' ? x['initiative'] : x['_type'])).toEqual(['INI-003', 'INI-001', 'flottaison', 'INI-002', 'INI-004'])
  })
  it('affichage par portefeuille : l\'en-tête de bloc ouvre le bloc ; classique : aucun en-tête', () => {
    const g = grille({ affichage: 'portefeuille' })
    expect(lignesTableau(g.blocs, 'portefeuille')[0]?.['_type']).toBe('entete')
    expect(lignesTableau(g.blocs, 'classique').some((x) => x['_type'] === 'entete')).toBe(false)
  })
  it('R1 : l\'en-tête de bloc porte `entete-portefeuille teinte-N`, N de teintePortefeuille (rang dans les portefeuilles de l\'exercice)', () => {
    const g = grille({ affichage: 'portefeuille' })
    const entetes = lignesTableau(g.blocs, 'portefeuille').filter((x) => x['_type'] === 'entete')
    expect(entetes.length).toBeGreaterThan(0)
    for (const e of entetes) {
      const code = (e['bloc'] as { portefeuille: string | null }).portefeuille ?? ''
      expect(classesLigne(e as never, new Set(), g.options.portefeuilles)).toBe(`entete-portefeuille teinte-${String(teintePortefeuille(g.options.portefeuilles, code))}`)
    }
  })
  it('pas de flottaison quand tout tient (le serveur n\'en annonce pas)', () => {
    const g = grille()
    const sans = [{ ...el(g.blocs[0]), flottaison: null }]
    expect(lignesTableau(sans, 'classique').some((x) => x['_type'] === 'flottaison')).toBe(false)
  })
  it('critères ↔ URL : défaut omis, valeurs inconnues ramenées au défaut, aller-retour exact', () => {
    expect(requeteDeCriteres(CRITERES_PAR_DEFAUT)).toEqual({})
    expect(chaineDeCriteres(CRITERES_PAR_DEFAUT)).toBe('')
    const c = { affichage: 'portefeuille', ordre: 'arbitrage', tri: { colonne: 'total', sens: 'desc' }, portefeuille: 'data', priorites: ['p1', 'non_retenue'], planification: 'a_placer' } as const
    expect(criteresDeRequete(requeteDeCriteres(c))).toEqual(c)
    expect(chaineDeCriteres(c)).toBe('?affichage=portefeuille&ordre=arbitrage&tri=total%3Adesc&portefeuille=data&priorites=p1%2Cnon_retenue&planification=a_placer')
    expect(criteresDeRequete({ affichage: 'x', ordre: 'y', tri: 'colonne:asc', priorites: 'p9,p1', planification: 'z' })).toEqual({ ...CRITERES_PAR_DEFAUT, priorites: ['p1'] })
    expect(criteresDeRequete({ tri: 'total' }).tri).toBeNull()
    expect(nombreFiltres(c)).toBe(3)
    expect(nombreFiltres(CRITERES_PAR_DEFAUT)).toBe(0)
  })
  it('sélection : jamais un reliquat ni une ligne non modifiable ; conservée seulement pour les lignes encore affichées', () => {
    const g = grille()
    expect(cochables(g.blocs)).toEqual(['INI-001', 'INI-002'])
    expect([...selectionConservee(new Set(['INI-001', 'INI-009']), g.blocs)]).toEqual(['INI-001'])
  })
})

describe('GrilleArbitrage (F05)', () => {
  const api = { lire: vi.fn(), ecrire: vi.fn() }
  beforeEach(() => {
    document.body.innerHTML = ''
    api.ecrire.mockReset().mockResolvedValue({ appliquees: [], refusees: [] })
    vi.stubGlobal('useApi', () => api)
  })
  const monter = (opts: { mode?: 'lecture' | 'edition'; grille?: GrilleApi } = {}) => {
    fixerMode(opts.mode ?? 'lecture')
    return mount(GrilleArbitrage, { props: { grille: opts.grille ?? grille(), libelle }, global, attachTo: document.body })
  }
  const lignes = (w: ReturnType<typeof monter>) => w.findAll('tbody tr')
  const cocher = async (w: ReturnType<typeof monter>, id: string) => w.get(`[data-testid="cocher-${id}"]`).setValue(true)

  it('lignes dans l\'ordre du serveur : reliquat en tête, flottaison avant INI-002, non retenue en dernier', () => {
    const l = lignes(monter())
    expect(l).toHaveLength(5)
    expect(l.map((r) => r.find('.id').exists() ? r.get('.id').text() : 'flottaison')).toEqual(['INI-003', 'INI-001', 'flottaison', 'INI-002', 'INI-004'])
    const flottaison = el(l[2])
    expect(flottaison.classes()).toContain('flottaison')
    expect(flottaison.find('td[colspan="13"]').exists()).toBe(true)
    expect(net(flottaison.text())).toContain('Ligne de flottaison : le cumul (1 000) dépasse le disponible (2 205)')
    expect(net(flottaison.text())).toContain('provisoire')
  })
  it('cumul : le reliquat est « hors cumul », la non retenue « — », une ligne non datée est en italique', () => {
    const l = lignes(monter())
    const cumul = (r: (typeof l)[number]) => net(r.findAll('td')[9]?.text() ?? '')
    expect(cumul(el(l[0]))).toBe('hors cumul')
    expect(cumul(el(l[1]))).toBe('400')
    expect(cumul(el(l[3]))).toBe('1 000')
    expect(el(l[3]).find('td:nth-child(10) .provisoire').exists()).toBe(true)
    expect(cumul(el(l[4]))).toBe('—')
    expect(el(l[3]).classes()).toContain('provisoire')
    expect(el(l[0]).classes()).toContain('reliquat')
    expect(el(l[4]).classes()).toEqual(expect.arrayContaining(['non-retenue', 'modifiee']))
  })
  it('en-têtes sur deux lignes : groupes Identité, Planification, Budget, Enveloppe totale ; colonnes triables sauf le cumul', () => {
    const w = monter()
    expect(w.findAll('thead tr.groupes th').map((t) => [net(t.text()), t.attributes('colspan')])).toEqual([['Identité', '5'], ['Planification', '2'], ['Budget de l\'exercice', '3'], ['Enveloppe totale', '2'], ['', '1']])
    const triables = w.findAll('thead th button.tri').map((b) => net(b.text()))
    expect(triables).toEqual(['ID', 'Initiative', 'Ptf', 'Prio', 'Démarrage', 'Durée', 'Build', 'Total', 'Coût total', 'Report'])
  })
  it('le clic sur un en-tête demande le tri au serveur (aucun tri local) ; la note rappelle que le cumul suit', async () => {
    const w = monter()
    const avant = lignes(w).map((r) => r.text())
    await w.findAll('thead th button.tri').find((b) => net(b.text()) === 'Total')?.trigger('click')
    expect(w.emitted('criteres')).toEqual([[{ ...grille().criteres, tri: { colonne: 'total', sens: 'asc' } }]])
    expect(lignes(w).map((r) => r.text())).toEqual(avant)
    const trie = monter({ grille: { ...grille(), criteres: { ...grille().criteres, tri: { colonne: 'total', sens: 'desc' } } } })
    expect(net(trie.get('[data-testid="note-tri"]').text())).toContain('le cumul et la ligne de flottaison suivent cet ordre')
    expect(trie.findAll('thead th').find((t) => net(t.text()).startsWith('Total'))?.attributes('aria-sort')).toBe('descending')
    await trie.get('[data-testid="note-tri"] button').trigger('click')
    expect(trie.emitted('criteres')?.[0]?.[0]).toMatchObject({ tri: null })
  })
  it('alertes de ligne : ⛓ avec les initiatives en cause, ⚠ pour une non retenue avec lots', async () => {
    const w = monter()
    expect(w.findAll('[data-testid="alerte-ligne-dependance_non_tenue"]')).toHaveLength(1)
    expect(w.findAll('[data-testid="alerte-ligne-lots_sur_non_retenue"]')).toHaveLength(1)
    await w.get('[data-testid="alerte-ligne-dependance_non_tenue"]').element.parentElement?.dispatchEvent(new Event('mouseenter'))
    await flushPromises()
    expect(w.get('[role="tooltip"]').text()).toContain('INI-001')
  })
  it('annotation : ✎ dans la colonne des alertes, le texte brut en infobulle ; rien sans annotation', async () => {
    const g = grille()
    const lignesG = el(g.blocs[0]).lignes
    el(lignesG.find((l) => l.initiative === 'INI-001')).annotation = '<b>À revoir</b> avec le DSI'
    const w = monter({ grille: g })
    expect(w.findAll('[data-testid^="annotation-ligne-"]')).toHaveLength(1)
    const icone = w.get('[data-testid="annotation-ligne-INI-001"]')
    expect(icone.text()).toBe('✎')
    await icone.element.parentElement?.dispatchEvent(new Event('mouseenter'))
    await flushPromises()
    const bulle = w.get('[role="tooltip"]')
    expect(bulle.text()).toBe('<b>À revoir</b> avec le DSI')
    expect(bulle.find('b').exists()).toBe(false)
  })
  it('barre d\'alertes : le plafond de P1 se lit en infobulle, une alerte pose le filtre qui la montre', async () => {
    const w = monter()
    expect(net(w.get('[data-testid="alerte-p1"]').text())).toBe('⚠ 6 P1')
    await w.get('[data-testid="alerte-p1"]').trigger('click')
    expect(w.emitted('criteres')?.[0]?.[0]).toMatchObject({ priorites: ['p1'] })
    await w.get('[data-testid="alerte-a-placer"]').trigger('click')
    expect(w.emitted('criteres')?.[1]?.[0]).toMatchObject({ planification: 'a_placer' })
    expect(net(w.get('[data-testid="alerte-p1_non_qualifiee"]').text())).toContain('1 P1 non qualifiée')
    expect(net(w.get('[data-testid="grille-compteur"]').text())).toBe('4 / 4 initiatives')
  })
  it('filtres et affichage : chaque changement est un critère de la requête', async () => {
    const w = monter()
    await w.get('[data-testid="filtre-portefeuille"]').setValue('data')
    expect(w.emitted('criteres')?.[0]?.[0]).toMatchObject({ portefeuille: 'data' })
    await w.get('[data-testid="filtre-planification"]').setValue('datees')
    expect(w.emitted('criteres')?.[1]?.[0]).toMatchObject({ planification: 'datees' })
    await w.get('[data-testid="filtre-priorite-p2"]').setValue(true)
    expect(w.emitted('criteres')?.[2]?.[0]).toMatchObject({ priorites: ['p2'] })
    await w.get('button[data-cle="portefeuille"]').trigger('click')
    expect(w.emitted('criteres')?.[3]?.[0]).toMatchObject({ affichage: 'portefeuille' })
    await w.get('button[data-cle="arbitrage"]').trigger('click')
    expect(w.emitted('criteres')?.[4]?.[0]).toMatchObject({ ordre: 'arbitrage', tri: null })
  })
  it('la grille est dans un conteneur qui défile (la page ne défile pas horizontalement) ; les filtres restent hors du conteneur', () => {
    const w = monter()
    expect(w.find('.defilement > .tableau table').exists()).toBe(true)
    expect(w.find('.defilement [data-testid="grille-outils"]').exists()).toBe(false)
  })
  it('affichage par portefeuille : en-tête sur deux lignes ; ETP seulement si le serveur les sert', () => {
    const sans = monter({ grille: grille({ affichage: 'portefeuille' }) })
    const entete = sans.get('[data-testid="entete-digital"]')
    expect(net(entete.text())).toContain('Enveloppe 900')
    expect(net(entete.text())).toContain('Report 438')
    expect(net(entete.text())).toContain('Interne 700 ≈ 1 000 j/h')
    expect(net(entete.text())).not.toContain('Capacité')
    const avec = monter({ grille: grille({ affichage: 'portefeuille', capacite: true }) })
    expect(net(avec.get('[data-testid="entete-digital"]').text())).toContain('Capacité (ETP datées / dispo)')
  })

  describe('lecture / édition', () => {
    it('lecture : aucune case, aucune pastille modifiable, aucune barre d\'actions', () => {
      const w = monter({ mode: 'lecture' })
      expect(w.find('input[type="checkbox"]:not([data-testid^="filtre"])').exists()).toBe(false)
      expect(w.find('button.declencheur').exists()).toBe(false)
      expect(w.find('[data-testid="grille-actions"]').exists()).toBe(false)
    })
    it('édition : une case par ligne modifiable, jamais sur un reliquat ; « tout sélectionner » dans l\'en-tête', () => {
      const w = monter({ mode: 'edition' })
      expect(w.findAll('[data-testid^="cocher-"]').map((c) => c.attributes('data-testid'))).toEqual(['cocher-INI-001', 'cocher-INI-002'])
      expect(w.find('[data-testid="tout-cocher"]').exists()).toBe(true)
    })
    it('une ligne que le serveur dit non modifiable n\'a ni case ni pastille modifiable (reliquat) ; une P1 classée garde la case', () => {
      const g = grille()
      const l = el(g.blocs[0]).lignes.map((x) => x.initiative === 'INI-001' ? { ...x, rang: 1, modifiable: { priorite: false, prioriteSiRetenue: false, planification: true, statut: true, etalement: true, ajustement: true } } : x)
      const w = monter({ mode: 'edition', grille: { ...g, blocs: [{ ...el(g.blocs[0]), lignes: l }] } })
      const ligne = el(lignes(w)[1])
      expect(ligne.find('td:nth-child(6) button.declencheur').exists()).toBe(true)
      expect(el(lignes(w)[0]).find('button.declencheur').exists()).toBe(false)
    })
  })

  describe('cellule Priorité : droits (V5-14)', () => {
    const droits = (priorite: boolean, planification: boolean, statut: boolean, prioriteSiRetenue = priorite || planification) => ({ priorite, prioriteSiRetenue, planification, statut, etalement: true, ajustement: true })
    const avec = (id: string, surcharge: Partial<GrilleApi['blocs'][number]['lignes'][number]>) => {
      const g = grille()
      return { ...g, blocs: [{ ...el(g.blocs[0]), lignes: el(g.blocs[0]).lignes.map((x) => x.initiative === id ? { ...x, ...surcharge } : x) }] }
    }
    const options = async (w: ReturnType<typeof monter>, ligne: number) => {
      await el(lignes(w)[ligne]).get('td:nth-child(5) button.declencheur').trigger('click')
      return w.findAll('[role="menuitem"]').map((b) => net(b.text()))
    }
    it('décideur (statut sans arbitrer) : une ligne retenue propose seulement « Non retenue », qui écrit le statut', async () => {
      const w = monter({ mode: 'edition', grille: avec('INI-001', { modifiable: droits(false, false, true) }) })
      expect(await options(w, 1)).toEqual(['Non retenue'])
      await w.findAll('[role="menuitem"]').find((b) => net(b.text()) === 'Non retenue')?.trigger('click')
      await flushPromises()
      expect(api.ecrire).toHaveBeenCalledWith('commandes/definirStatutBudget', 'POST', { id: 'INI-001', empreinte: 'emp-INI-001', statut: 'non_retenue' })
    })
    it('P1 classée : pas de P1/P2/P3 (priorité figée) mais « Non retenue » reste proposée', async () => {
      const w = monter({ mode: 'edition', grille: avec('INI-001', { priorite: 'p1', rang: 1, modifiable: droits(false, true, true) }) })
      expect(await options(w, 1)).toEqual(['Non retenue'])
    })
    it('retenue sans droit de statut : P1/P2/P3 seulement', async () => {
      const w = monter({ mode: 'edition', grille: avec('INI-001', { modifiable: droits(true, true, false) }) })
      expect(await options(w, 1)).toEqual(['P1', 'P2', 'P3'])
    })
    it('non retenue, décideur sans droit d\'arbitrer : une seule option « Retenir (P<ancienne>) », qui ne fait que le retour à retenue', async () => {
      const w = monter({ mode: 'edition', grille: avec('INI-004', { priorite: 'p2', modifiable: droits(false, false, true, false) }) })
      expect(await options(w, 4)).toEqual(['Retenir (P2)'])
      await w.findAll('[role="menuitem"]').find((b) => net(b.text()) === 'Retenir (P2)')?.trigger('click')
      await flushPromises()
      expect(api.ecrire.mock.calls.map((c) => c[0])).toEqual(['commandes/retenirInitiative'])
      expect(api.ecrire.mock.calls[0]?.[2]).toEqual({ id: 'INI-004', empreinte: 'emp-INI-004', exercice: 'EXE-2027' })
    })
    it('non retenue, architecte : P1/P2/P3 proposées, le retour à retenue et la priorité choisie partent en UNE commande', async () => {
      const w = monter({ mode: 'edition', grille: avec('INI-004', { priorite: 'p2', modifiable: droits(false, false, true, true) }) })
      expect(await options(w, 4)).toEqual(['P1', 'P2', 'P3'])
      await w.findAll('[role="menuitem"]').find((b) => net(b.text()) === 'P1')?.trigger('click')
      await flushPromises()
      expect(api.ecrire.mock.calls.map((c) => c[0])).toEqual(['commandes/retenirInitiative'])
      expect(api.ecrire.mock.calls[0]?.[2]).toEqual({ id: 'INI-004', empreinte: 'emp-INI-004', exercice: 'EXE-2027', priorite: 'p1' })
    })
    it('non retenue sans droit de statut : pastille non modifiable', () => {
      const w = monter({ mode: 'edition', grille: avec('INI-004', { modifiable: droits(true, true, false) }) })
      expect(el(lignes(w)[4]).find('td:nth-child(5) button.declencheur').exists()).toBe(false)
    })
  })

  describe('sélection multiple (arbitrerInitiatives)', () => {
    it('cocher fait apparaître la barre d\'actions avec le nombre ; Désélectionner la referme', async () => {
      const w = monter({ mode: 'edition' })
      expect(w.find('[data-testid="grille-actions"]').exists()).toBe(false)
      await cocher(w, 'INI-001')
      await cocher(w, 'INI-002')
      expect(net(w.get('[data-testid="grille-actions"] strong').text())).toBe('2 sélectionnées')
      expect(el(lignes(w)[1]).classes()).toContain('selectionnee')
      await w.get('[data-testid="action-effacer"]').trigger('click')
      expect(w.find('[data-testid="grille-actions"]').exists()).toBe(false)
    })
    it('tout sélectionner coche les lignes arbitrables : ni le reliquat ni la non retenue', async () => {
      const w = monter({ mode: 'edition' })
      await w.get('[data-testid="tout-cocher"]').setValue(true)
      expect(net(w.get('[data-testid="grille-actions"] strong').text())).toBe('2 sélectionnées')
      expect(el(lignes(w)[0]).classes()).not.toContain('selectionnee')
    })
    it('« Démarrer en » : une seule commande pour toute la sélection, puis relecture ; le détail des refus est listé', async () => {
      api.ecrire.mockResolvedValue({ appliquees: ['INI-001'], refusees: [{ initiative: 'INI-002', code: 'etat_incompatible' }] })
      const w = monter({ mode: 'edition' })
      await cocher(w, 'INI-001')
      await cocher(w, 'INI-002')
      await w.get('[data-testid="action-trimestre"]').setValue('2027-T3')
      await w.get('[data-testid="action-demarrer"]').trigger('click')
      await flushPromises()
      expect(api.ecrire).toHaveBeenCalledTimes(1)
      expect(api.ecrire).toHaveBeenCalledWith('commandes/arbitrerInitiatives', 'POST', { exercice: 'EXE-2027', initiatives: ['INI-001', 'INI-002'], demarrage: '2027-T3' })
      expect(w.emitted('modifie')).toHaveLength(1)
      expect(net(w.get('[data-testid="action-resultat"]').text())).toBe('1 initiative appliquée')
      const refus = w.get('[data-testid="action-refus"]')
      expect(refus.get('.id').text()).toBe('INI-002')
      expect(net(refus.text())).toContain('Reliquat, non retenue ou hors campagne')
    })
    it('« Priorité » et « Remettre à placer » : les mêmes gestes, la valeur demandée part telle quelle', async () => {
      const w = monter({ mode: 'edition' })
      await cocher(w, 'INI-001')
      await w.get('[data-testid="action-priorite"]').setValue('p3')
      await w.get('[data-testid="action-prioriser"]').trigger('click')
      await flushPromises()
      expect(api.ecrire).toHaveBeenLastCalledWith('commandes/arbitrerInitiatives', 'POST', { exercice: 'EXE-2027', initiatives: ['INI-001'], priorite: 'p3' })
      await w.get('[data-testid="action-a-placer"]').trigger('click')
      await flushPromises()
      expect(api.ecrire).toHaveBeenLastCalledWith('commandes/arbitrerInitiatives', 'POST', { exercice: 'EXE-2027', initiatives: ['INI-001'], demarrage: null })
    })
    it('un refus de la commande est traduit et affiché ; la sélection reste', async () => {
      api.ecrire.mockRejectedValue(Object.assign(new Error('x'), { data: { erreur: { code: 'etat_incompatible' } } }))
      const w = monter({ mode: 'edition' })
      await cocher(w, 'INI-001')
      await w.get('[data-testid="action-demarrer"]').trigger('click')
      await flushPromises()
      expect(w.get('[role="alert"]').text()).not.toBe('')
      expect(w.find('[data-testid="grille-actions"]').exists()).toBe(true)
    })
    it('après relecture, la sélection ne garde que les initiatives encore affichées', async () => {
      const w = monter({ mode: 'edition' })
      await cocher(w, 'INI-001')
      await cocher(w, 'INI-002')
      const g = grille()
      await w.setProps({ grille: { ...g, blocs: [{ ...el(g.blocs[0]), lignes: el(g.blocs[0]).lignes.filter((l) => l.initiative !== 'INI-002') }] } })
      expect(net(w.get('[data-testid="grille-actions"] strong').text())).toBe('1 sélectionnée')
    })
  })

  describe('gestes d\'une cellule (commandes existantes, empreinte de la lecture)', () => {
    const choisir = async (w: ReturnType<typeof monter>, ligne: number, colonne: number, texte: string) => {
      await el(lignes(w)[ligne]).get(`td:nth-child(${String(colonne)}) button.declencheur`).trigger('click')
      await w.findAll('[role="menuitem"]').find((b) => net(b.text()) === texte)?.trigger('click')
      await flushPromises()
    }
    it('priorité : definirPriorite ; Non retenue : definirStatutBudget avec l\'empreinte', async () => {
      const w = monter({ mode: 'edition' })
      await choisir(w, 1, 5, 'P3')
      expect(api.ecrire).toHaveBeenCalledWith('commandes/definirPriorite', 'POST', { id: 'INI-001', priorite: 'p3' })
      await choisir(w, 1, 5, 'Non retenue')
      expect(api.ecrire).toHaveBeenLastCalledWith('commandes/definirStatutBudget', 'POST', { id: 'INI-001', empreinte: 'emp-INI-001', statut: 'non_retenue' })
      expect(w.emitted('modifie')).toHaveLength(2)
    })
    it('démarrage : definirDemarrage ; « À placer » (effacer) remet à null ; durée : le démarrage reste', async () => {
      const w = monter({ mode: 'edition' })
      await choisir(w, 1, 6, 'T3 2027')
      expect(api.ecrire).toHaveBeenLastCalledWith('commandes/definirDemarrage', 'POST', { id: 'INI-001', empreinte: 'emp-INI-001', demarrage: '2027-T3' })
      await choisir(w, 1, 6, 'À placer')
      expect(api.ecrire).toHaveBeenLastCalledWith('commandes/definirDemarrage', 'POST', { id: 'INI-001', empreinte: 'emp-INI-001', demarrage: null })
      await choisir(w, 1, 7, '3 T')
      expect(api.ecrire).toHaveBeenLastCalledWith('commandes/definirDemarrage', 'POST', { id: 'INI-001', empreinte: 'emp-INI-001', demarrage: '2027-T1', dureeTrimestres: 3 })
    })
    it('un refus du serveur est affiché au-dessus de la grille, qui est relue quand même', async () => {
      api.ecrire.mockRejectedValue(Object.assign(new Error('x'), { data: { erreur: { code: 'non_autorise' } } }))
      const w = monter({ mode: 'edition' })
      await choisir(w, 1, 5, 'P3')
      expect(w.get('[role="alert"]').text()).not.toBe('')
      expect(w.emitted('modifie')).toHaveLength(1)
    })
    it('une initiative non datée affiche « souhaité Tn » ; la durée étalée est signalée', () => {
      const w = monter()
      expect(net(el(lignes(w)[3]).get('td:nth-child(6)').text())).toContain('souhaité T2 2027')
      const g = grille()
      const etalee = el(g.blocs[0]).lignes.map((l) => l.initiative === 'INI-001' ? ligneGrille('INI-001', { etalee: true, dureeReference: 4, dureeEffective: 5, buildNominal: 500_000, report: 125_000 }) : l)
      const e = monter({ grille: { ...g, blocs: [{ ...el(g.blocs[0]), lignes: etalee }] } })
      expect(net(el(lignes(e)[1]).text())).toContain('4 → 5 T étalé')
      expect(net(el(lignes(e)[1]).text())).toContain('nominal 500')
    })
    it('« étalé » seulement s\'il y a un report : une durée raccourcie par une réduction (build au-dessus du nominal) n\'est pas un étalement', () => {
      const g = grille()
      const reduite = el(g.blocs[0]).lignes.map((l) => l.initiative === 'INI-001' ? ligneGrille('INI-001', { etalee: true, dureeReference: 4, dureeEffective: 3, buildNominal: 525_000, buildExercice: 700_000, report: 0 }) : l)
      const w = monter({ grille: { ...g, blocs: [{ ...el(g.blocs[0]), lignes: reduite }] } })
      expect(net(el(lignes(w)[1]).text())).not.toContain('étalé')
    })
    it('hausse du coût total : pastille signée « + », avec le montant et le pourcentage du serveur', () => {
      const g = grille()
      const lignesH = el(g.blocs[0]).lignes.map((l) => l.initiative === 'INI-001' ? ligneGrille('INI-001', { coutTotalDemande: 1_000_000, coutTotalAlloue: 1_200_000, ajustement: { montant: 200_000, pct: 20 } }) : l)
      const w = monter({ grille: { ...g, blocs: [{ ...el(g.blocs[0]), lignes: lignesH }] } })
      const cellule = el(lignes(w)[1]).get('td:nth-child(11)')
      expect(net(cellule.get('.pill').text())).toBe('+200 k€ · +20 %')
      expect(net(cellule.text())).toContain('1 200')
    })
    it('baisse du coût total : demandé barré, alloué, écart en pastille', () => {
      const g = grille()
      const lignesR = el(g.blocs[0]).lignes.map((l) => l.initiative === 'INI-001' ? ligneGrille('INI-001', { coutTotalDemande: 1_000_000, coutTotalAlloue: 800_000, ajustement: { montant: -200_000, pct: -20 } }) : l)
      const w = monter({ grille: { ...g, blocs: [{ ...el(g.blocs[0]), lignes: lignesR }] } })
      const cellule = el(lignes(w)[1]).get('td:nth-child(11)')
      expect(net(cellule.text())).toContain('1 000')
      expect(net(cellule.text())).toContain('800')
      expect(net(cellule.get('.pill').text())).toBe('−200 k€ · −20 %')
      expect(cellule.find('s').exists()).toBe(true)
    })
  })

  describe('étaler, réduire et ouvrir la fiche (F06, F07)', () => {
    const avecDroits = (etalement: boolean, ajustement: boolean) => {
      const g = grille()
      return { ...g, blocs: [{ ...el(g.blocs[0]), lignes: el(g.blocs[0]).lignes.map((l) => l.initiative === 'INI-001' ? { ...l, modifiable: { ...l.modifiable, etalement, ajustement } } : l) }] }
    }
    const cellule = (w: ReturnType<typeof monter>, n: number) => el(lignes(w)[1]).get(`td:nth-child(${n})`)
    it('édition avec droit : la case Build est une saisie en k€ qui écrit definirEtalement en euros ; vider annule l\'étalement', async () => {
      const w = monter({ mode: 'edition' })
      const champ = cellule(w, 8).get('input.champ')
      expect((champ.element as HTMLInputElement).value).toBe('400')
      await champ.setValue('300')
      await champ.trigger('blur')
      await flushPromises()
      expect(api.ecrire).toHaveBeenCalledWith('commandes/definirEtalement', 'POST', { id: 'INI-001', empreinte: 'emp-INI-001', exercice: 'EXE-2027', build: 300_000 })
      expect(w.emitted('modifie')).toHaveLength(1)
      await champ.setValue('')
      await champ.trigger('blur')
      await flushPromises()
      expect(api.ecrire).toHaveBeenLastCalledWith('commandes/definirEtalement', 'POST', { id: 'INI-001', empreinte: 'emp-INI-001', exercice: 'EXE-2027', build: null })
    })
    it('lecture, ou serveur qui ne l\'annonce pas : le build est un texte, le crayon n\'existe pas', () => {
      const lecture = monter({ mode: 'lecture' })
      expect(cellule(lecture, 8).find('input').exists()).toBe(false)
      expect(lecture.find('[data-testid^="ajuster-"]').exists()).toBe(false)
      const sans = monter({ mode: 'edition', grille: avecDroits(false, false) })
      expect(cellule(sans, 8).find('input').exists()).toBe(false)
      expect(sans.find('[data-testid="ajuster-INI-001"]').exists()).toBe(false)
    })
    it('un refus du plafond par le serveur marque la case invalide et s\'affiche une seule fois, sans corriger la saisie ; Échap la remet', async () => {
      api.ecrire.mockRejectedValue(Object.assign(new Error('x'), { data: { erreur: { code: 'validation', detail: 'build_superieur_au_plafond', chemin: 'build' } } }))
      const w = monter({ mode: 'edition' })
      const champ = cellule(w, 8).get('input.champ')
      await champ.setValue('900')
      expect(champ.attributes('aria-invalid')).toBe('false')
      await champ.trigger('blur')
      await flushPromises()
      expect(w.findAll('[role="alert"]')).toHaveLength(1)
      expect(w.get('[role="alert"]').text()).toContain('plafond')
      expect(cellule(w, 8).find('[role="alert"]').exists()).toBe(true)
      expect(champ.attributes('aria-invalid')).toBe('true')
      expect((champ.element as HTMLInputElement).value).toBe('900')
      await champ.trigger('keydown', { key: 'Escape' })
      expect(champ.attributes('aria-invalid')).toBe('false')
      expect(w.find('[role="alert"]').exists()).toBe(false)
    })
    it('le crayon ouvre l\'onglet Ajuster, l\'ID l\'onglet Arbitrer, la loupe le Détail', async () => {
      const w = monter({ mode: 'edition' })
      await w.get('[data-testid="ajuster-INI-001"]').trigger('click')
      await w.get('[data-testid="ouvrir-INI-001"]').trigger('click')
      await w.get('[data-testid="detail-INI-001"]').trigger('click')
      expect(w.emitted('ouvrir')).toEqual([['INI-001', 'ajuster'], ['INI-001', 'arbitrer'], ['INI-001', 'detail']])
    })
    it('en lecture, l\'ID et la loupe ouvrent quand même la fiche (consultation)', async () => {
      const w = monter({ mode: 'lecture' })
      await w.get('[data-testid="ouvrir-INI-002"]').trigger('click')
      expect(w.emitted('ouvrir')).toEqual([['INI-002', 'arbitrer']])
    })
  })
})
