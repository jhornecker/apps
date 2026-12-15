import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import BandeauCampagnePeriode from '~/components/budget/campagne/BandeauCampagnePeriode.vue'
import EtapesCampagne from '~/components/budget/campagne/EtapesCampagne.vue'
import GrilleCampagne from '~/components/budget/campagne/GrilleCampagne.vue'
import SansBudgetCampagne from '~/components/budget/campagne/SansBudgetCampagne.vue'
import TableauSousEnveloppes from '~/components/budget/TableauSousEnveloppes.vue'
import { useCampagneCourante } from '~/composables/useCampagneCourante'
import { creerI18n } from '~/i18n/options'
import type { LigneSousEnveloppesApi } from '~/utils/budget'
import {
  campagneParDefaut, classeLigneCampagne, criteresCampagneDeRequete, etapeDeVue, exerciceDeCampagne, lignesCampagne, moisDeCampagne, periodeDeCampagne, requeteDeCriteresCampagne, vueDEtape,
  type GrilleCampagneApi,
} from '~/utils/grille-campagne'
import { synthesesSansCampagne } from './budget-fixtures'
import { grilleT1, ligneCampagne, syntheseAnnuelle, synthesesAvecCampagnes, syntheseT1 } from './grille-campagne-fixtures'

// Étape « 1 · Arbitrer » (UX-E04-F17) et tableau des sous-enveloppes (F20) : le serveur ordonne, groupe, cumule et place la ligne de base ; le front range et formate.
const K = 1_000
const i18n = creerI18n()
const global = { plugins: [i18n], stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } }
const net = (t: string): string => t.replace(/[\u00a0\u202f]/g, ' ')
const libelle = (c: string): string => ({ digital: 'Digital', data: 'Data' })[c] ?? c

afterEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = '' })

describe('utils/grille-campagne', () => {
  it('étape d\'une vue, campagne par défaut, période et exercice d\'un identifiant', () => {
    expect([etapeDeVue('grille'), etapeDeVue('simplifiee'), etapeDeVue('budget'), etapeDeVue('cloture')]).toEqual(['arbitrer', 'planifier', 'planifier', 'cloturer'])
    expect((['arbitrer', 'planifier', 'cloturer'] as const).map(vueDEtape)).toEqual(['grille', 'simplifiee', 'cloture'])
    expect(campagneParDefaut(synthesesAvecCampagnes(), null)).toBe('EXE-2027-T1')
    expect(campagneParDefaut(synthesesAvecCampagnes(), 'EXE-2027-A')).toBe('EXE-2027-A')
    expect(campagneParDefaut(synthesesAvecCampagnes(), 'EXE-2027-T4')).toBe('EXE-2027-T1')
    expect(campagneParDefaut(synthesesSansCampagne(), null)).toBeNull()
    expect([periodeDeCampagne('EXE-2027-A'), periodeDeCampagne('EXE-2027-S2'), periodeDeCampagne('x'), periodeDeCampagne(null)]).toEqual(['annuelle', 's2', null, null])
    expect([exerciceDeCampagne('EXE-2027-T1'), exerciceDeCampagne('EXE-2027'), exerciceDeCampagne(3)]).toEqual(['EXE-2027', null, null])
  })
  it('critères : URL ↔ critères, valeurs inconnues ignorées, URL de la grille', () => {
    expect(criteresCampagneDeRequete({ affichage: 'portefeuille', tri: 'build:desc' })).toEqual({ affichage: 'portefeuille', tri: { colonne: 'build', sens: 'desc' } })
    expect(criteresCampagneDeRequete({ affichage: 'autre', tri: 'cumul:asc' })).toEqual({ affichage: 'classique', tri: null })
    expect(requeteDeCriteresCampagne({ affichage: 'classique', tri: null })).toEqual({})
  })
  it('lignes : intitulés de groupe, ligne de base avant la ligne désignée, atterrissage en dernier (période classique)', () => {
    const l = lignesCampagne(grilleT1())
    expect(l.map((x) => (x._type === 'repere' ? `[${x.repere?.genre ?? ''}${x.repere?.genre === 'groupe' ? `:${x.repere.groupe}` : ''}]` : x._cle))).toEqual([
      '[groupe:engagees_avant]', 'INI-007', '[groupe:retenues]', 'INI-001', '[base]', 'INI-003', '[groupe:a_arbitrer_dabord]', 'INI-002', '[groupe:autres]', 'INI-004',
      '[atterrissage]',
    ])
    const autres = l.find((x) => x.repere?.genre === 'groupe' && x.repere.groupe === 'autres')
    expect(autres?.repere).toMatchObject({ suite: true, nombre: 1 })
    expect(l.map((x) => classeLigneCampagne(x, 'periode')).filter((c) => c !== undefined && !c.startsWith('repere'))).toEqual(['au-dela', 'ecartee', 'ecartee'])
  })
  it('sans engagées, « Retenues » ne s\'intitule pas ; la ligne de base sans `avant` suit les lignes comptées, avec le reste ; par portefeuille, un en-tête de bloc', () => {
    const g = grilleT1()
    const bloc = g.blocs[0]
    if (bloc === undefined) throw new Error('fixture')
    // Sans INI-007, le cumul (240 + 180 = 420 k€) reste sous la base : la ligne de base suit les lignes comptées, avec un reste de 80 k€.
    const retenues = bloc.groupes.filter((x) => x.groupe === 'retenues').map((x) => ({ ...x, lignes: x.lignes.map((l, i) => ({ ...l, cumul: (i === 0 ? 240 : 420) * K, auDela: false })) }))
    const sans: GrilleCampagneApi = { ...g, blocs: [{ ...bloc, retenu: 420 * K, ecart: -80 * K, groupes: [...retenues, ...bloc.groupes.filter((x) => x.groupe !== 'engagees_avant' && x.groupe !== 'retenues')], ligneBase: { avant: null, reste: 80 * K } }] }
    const l = lignesCampagne(sans).map((x) => (x._type === 'repere' ? x.repere?.genre ?? '' : x._cle))
    expect(l.slice(0, 4)).toEqual(['INI-001', 'INI-003', 'base', 'groupe'])
    const p = lignesCampagne(grilleT1({ affichage: 'portefeuille' }))
    expect(p[0]?.repere?.genre).toBe('bloc')
    expect(p.filter((x) => x.repere?.genre === 'bloc')).toHaveLength(2)
    expect(p.at(-1)?.repere?.genre).not.toBe('atterrissage')
  })
})

describe('mois de campagne et campagne courante', () => {
  it('moisDeCampagne : premier et dernier mois des trimestres rendus, d\'après le début de l\'exercice', () => {
    const iso = (m: { debut: Date; fin: Date } | null) => (m === null ? null : [m.debut.toISOString().slice(0, 7), m.fin.toISOString().slice(0, 7)])
    expect(iso(moisDeCampagne(['2027-T1'], 2027, 1))).toEqual(['2027-01', '2027-03'])
    expect(iso(moisDeCampagne(['2027-T1', '2027-T2'], 2027, 7))).toEqual(['2027-07', '2027-12'])
    expect(iso(moisDeCampagne(['2027-T4'], 2027, 7))).toEqual(['2028-04', '2028-06'])
    expect(moisDeCampagne([], 2027, 1)).toBeNull()
  })
  it('charger : une lecture des campagnes périmée (autre exercice demandé entre-temps) est jetée', async () => {
    const attente = new Map<string, (v: unknown) => void>()
    const lire = vi.fn((chemin: string) => (chemin.endsWith('/syntheses-campagnes') ? new Promise((resolve) => { attente.set(chemin, resolve) }) : Promise.resolve(syntheseT1())))
    vi.stubGlobal('useApi', () => ({ lire }))
    const c = useCampagneCourante(ref({ affichage: 'classique', tri: null }))
    const premier = c.charger('EXE-2027', null, false)
    const second = c.charger('EXE-2028', null, false)
    const en2028 = JSON.parse(JSON.stringify(synthesesAvecCampagnes()).replaceAll('2027', '2028')) as ReturnType<typeof synthesesAvecCampagnes>
    attente.get('budget/exercices/EXE-2028/syntheses-campagnes')?.(en2028)
    await second
    attente.get('budget/exercices/EXE-2027/syntheses-campagnes')?.(synthesesAvecCampagnes())
    await premier
    expect(c.syntheses.value?.exercice).toBe('EXE-2028')
    expect(c.campagne.value).toBe('EXE-2028-T1')
  })
})

describe('GrilleCampagne', () => {
  const installer = () => {
    const ecrire = vi.fn(async () => ({}))
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(), ecrire }))
    return { ecrire }
  }
  const monter = (grille: GrilleCampagneApi = grilleT1(), edition = true) =>
    mount(GrilleCampagne, { props: { grille, portee: 'Digital, Data', libelle, edition }, global, attachTo: document.body })

  it('rend les lignes du serveur, la ligne de base, l\'atterrissage, la pastille d\'une engagée et l\'icône d\'alerte', () => {
    installer()
    const w = monter()
    const texte = net(w.text())
    expect(texte).toContain('Engagées dans une campagne précédente, en cours sur T1 (1)')
    expect(texte).toContain('Base de travail T1 : 500 k€')
    expect(texte).toContain('atterrissage projeté 2 330 k€')
    expect(w.find('[data-testid="choix-INI-007"]').exists()).toBe(false)
    expect(w.get('[data-testid="choix-INI-001"]').element).toHaveProperty('checked', true)
    expect(w.find('[data-testid="alerte-INI-002"]').exists()).toBe(true)
    expect(w.find('[data-testid="alerte-INI-001"]').exists()).toBe(false)
    expect(w.findAll('tr.au-dela')).toHaveLength(1)
    expect(w.findAll('tr.ecartee')).toHaveLength(2)
  })
  it('cocher retient dans la campagne, décocher retire ; puis la grille se relit', async () => {
    const { ecrire } = installer()
    const w = monter()
    await w.get('[data-testid="choix-INI-002"]').setValue(true)
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/retenirDansCampagne', 'POST', { id: 'INI-002', empreinte: 'emp-INI-002', campagne: 'EXE-2027-T1' })
    await w.get('[data-testid="choix-INI-001"]').setValue(false)
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/retirerDeCampagne', 'POST', { id: 'INI-001', empreinte: 'emp-INI-001' })
    expect(w.emitted('modifie')).toHaveLength(2)
  })
  it('C1 : les initiatives hors campagne sont listées avec leur raison en français', () => {
    installer()
    const g: GrilleCampagneApi = { ...grilleT1(), horsCampagne: [{ id: 'INI-020', titre: 'Initiative en cours de qualification', raison: 'pas_encore_instruite' }] }
    const w = monter(g)
    const bloc = w.get('[data-testid="hors-campagne"]').text()
    expect(bloc).toContain('Hors campagne (1)')
    expect(bloc).toContain('INI-020')
    expect(bloc).toContain("En qualification : n'entre pas encore en campagne")
  })
  it('annuelle : la case projette (retenirInitiative) ou écarte (non_retenue)', async () => {
    const { ecrire } = installer()
    const g = grilleT1()
    const annuelle: GrilleCampagneApi = { ...g, campagne: 'EXE-2027-A', periode: 'annuelle', nature: 'annuelle',
      blocs: [{ portefeuille: null, base: 2_205 * K, retenu: 1_900 * K, ecart: null, ligneBase: null,
        groupes: [{ groupe: 'retenues_ou_projetees', lignes: [ligneCampagne('INI-001', { choix: { nature: 'case', coche: true, campagne: null } })] }, { groupe: 'ni_retenues_ni_projetees', lignes: [ligneCampagne('INI-004', { dedans: false })] }] }] }
    const w = monter(annuelle)
    expect(lignesCampagne(annuelle).at(-1)?._cle).toBe('INI-004')
    await w.get('[data-testid="choix-INI-004"]').setValue(true)
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/retenirInitiative', 'POST', { id: 'INI-004', empreinte: 'emp-INI-004', exercice: 'EXE-2027' })
    await w.get('[data-testid="choix-INI-001"]').setValue(false)
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/definirStatutBudget', 'POST', { id: 'INI-001', empreinte: 'emp-INI-001', statut: 'non_retenue' })
  })
  it('en lecture, les cases sont désactivées ; l\'ID ouvre la fiche', async () => {
    installer()
    const w = monter(grilleT1(), false)
    expect(w.get('[data-testid="choix-INI-002"]').attributes('disabled')).toBeDefined()
    await w.get('[data-testid="ouvrir-INI-002"]').trigger('click')
    expect(w.emitted('ouvrir')).toEqual([['INI-002']])
  })
  it('le tri et l\'affichage partent au serveur par `criteres`', async () => {
    installer()
    const w = monter()
    await w.findAll('button.tri').find((b) => b.text().startsWith('Build'))?.trigger('click')
    expect(w.emitted('criteres')?.[0]).toEqual([{ affichage: 'classique', tri: { colonne: 'build', sens: 'asc' } }])
    await w.get('button[data-cle="portefeuille"][role="radio"]').trigger('click')
    expect(w.emitted('criteres')?.[1]).toEqual([{ affichage: 'portefeuille', tri: null }])
  })
})

describe('BandeauCampagnePeriode', () => {
  const monter = (s = syntheseT1()) => mount(BandeauCampagnePeriode, { props: { synthese: s, portee: 'Digital, Data', libelle }, global })
  it('période : base, retenu, écart et sa part, atterrissage ; la phrase nomme les portefeuilles en dépassement', () => {
    const texte = net(monter().text())
    expect(texte).toContain('500')
    expect(texte).toContain('520')
    expect(texte).toContain('Dépassement sur T1')
    expect(texte).toContain('20')
    expect(texte).toContain('2 330')
    const phrase = net(monter().get('[data-testid="bandeau-phrase"]').text())
    expect(phrase).toContain('Digital +140')
    expect(phrase).toContain('Data −15')
  })
  it('annuelle : disponible, retenu + projeté, reste à affecter', () => {
    const texte = net(monter(syntheseAnnuelle()).text())
    expect(texte).toContain('2 205')
    expect(texte).toContain('305')
    expect(texte).toContain('Reste à affecter')
    expect(net(monter(syntheseAnnuelle()).get('[data-testid="bandeau-phrase"]').text())).toMatch(/au-delà du disponible\.$/)
  })
})

describe('EtapesCampagne, SansBudgetCampagne, TableauSousEnveloppes', () => {
  it('les étapes annoncent le choix, Clôturer compris (L11) ; l\'étape courante n\'annonce rien', async () => {
    const w = mount(EtapesCampagne, { props: { etape: 'arbitrer', annuelle: false }, global })
    await w.get('[data-testid="etape-arbitrer"]').trigger('click')
    expect(w.emitted('choisir')).toBeUndefined()
    await w.get('[data-testid="etape-planifier"]').trigger('click')
    await w.get('[data-testid="etape-cloturer"]').trigger('click')
    expect(w.emitted('choisir')).toEqual([['planifier'], ['cloturer']])
  })
  it('annuelle : l\'aide de Clôturer dit « en fin d\'exercice » quand le serveur l\'annonce', () => {
    const aide = (cloture: boolean) => net(mount(EtapesCampagne, { props: { etape: 'arbitrer', annuelle: true, clotureEnFinExercice: cloture }, global }).get('[data-testid="etape-cloturer"]').text())
    expect(aide(true)).toContain('en fin d\'exercice')
    expect(mount(EtapesCampagne, { props: { etape: 'arbitrer', annuelle: true, clotureEnFinExercice: true }, global }).get('[data-testid="etape-cloturer"]').classes()).toContain('attente')
    expect(aide(false)).not.toContain('en fin d\'exercice')
  })
  it('les initiatives sans budget mènent à l\'onglet Budget de leur fiche, dans un nouvel onglet', () => {
    const w = mount(SansBudgetCampagne, { props: { initiatives: [{ id: 'INI-011', titre: 'Sans chiffrage' }], portee: 'Digital' }, global })
    const lien = w.get('[data-testid="chiffrer-INI-011"]')
    expect(lien.attributes('href')).toBe('/fiches/INI-011?onglet=budget')
    expect(lien.attributes('target')).toBe('_blank')
  })
  it('sous-enveloppes : la colonne « années précédentes » n\'apparaît que non nulle ; l\'accompagnement nomme son taux', () => {
    const ligne = (l: LigneSousEnveloppesApi['ligne'], anterieur = 0) => ({ ligne: l, total: 100 * K, anterieur, exercice: 50 * K, report: 50 * K - anterieur })
    const sans = mount(TableauSousEnveloppes, { props: { tableau: [ligne('capex'), ligne('accompagnement')], annee: 2027, accompagnementPct: 15 }, global })
    expect(sans.findAll('thead th').map((th) => net(th.text())).join(' ')).not.toContain('précédentes')
    expect(net(sans.text())).toContain('15 %')
    const avec = mount(TableauSousEnveloppes, { props: { tableau: [ligne('capex', 10 * K)], annee: 2027, accompagnementPct: 15 }, global })
    expect(avec.findAll('thead th')).toHaveLength(sans.findAll('thead th').length + 1)
    expect(avec.findAll('thead th').map((th) => net(th.text())).join(' ')).toContain('précédentes')
  })
})
