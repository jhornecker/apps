import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import AlertesCapacites from '~/components/capacites/AlertesCapacites.vue'
import CarteCapacites from '~/components/capacites/CarteCapacites.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Pill from '~/components/socle/Pill.vue'
import { construireFiche } from '~/utils/fiches/construire'
import { creerI18n } from '~/i18n/options'
import { messages } from '~/i18n/messages'
import Page from '~/pages/capacites.vue'
import { CREATIONS, champVisible, construireCorps } from '~/utils/actions'
import { urlReferences } from '~/utils/references'
import { couleurCellule, LEGENDES, MODES, NIVEAUX, NIVEAU_PARENT, niveauGaps, type CarteApi, type CelluleCarte } from '~/utils/capacites'

const C = (id: string, titre: string, nbApplications: number, couverture: CelluleCarte['couverture'], time: CelluleCarte['time'], gapsOuverts: number): CelluleCarte =>
  ({ id, titre, criticite: null, nbApplications, couverture, time, gapsOuverts })
const CARTE: CarteApi = {
  totaux: { zones: 3, quartiers: 3, ilots: 3, capacitesMetier: 7 },
  zones: [
    {
      ...C('CAP-01', 'Frontaux et distribution', 4, 'redondante', 'migrate', 2),
      quartiers: [
        {
          ...C('CAP-04', 'Relation client', 4, 'redondante', 'migrate', 2),
          ilots: [
            {
              ...C('CAP-10', 'Prospection', 3, 'redondante', 'migrate', 0),
              capacitesMetier: [C('CAP-22', 'Qualifier un prospect', 3, 'redondante', 'migrate', 0), C('CAP-23', 'Suivre un prospect', 1, 'partielle', 'tolerate', 1)],
            },
            { ...C('CAP-12', 'Libre-service', 0, 'sans_application', null, 2), capacitesMetier: [C('CAP-27', 'Déclarer un sinistre en ligne', 0, 'sans_application', null, 2)] },
          ],
        },
        { ...C('CAP-05', 'Quartier sans îlot', 0, 'sans_application', null, 0), ilots: [] },
      ],
    },
    {
      ...C('CAP-02', 'Cœur d\'assurance', 1, 'partielle', 'eliminate', 1),
      quartiers: [
        {
          ...C('CAP-06', 'Sinistres', 1, 'partielle', 'eliminate', 1),
          ilots: [
            {
              ...C('CAP-16', 'Prestations', 1, 'partielle', 'eliminate', 1),
              capacitesMetier: [
                C('CAP-33', 'Verser une rente', 1, 'partielle', 'eliminate', 1), C('CAP-34', 'Liquider A', 0, 'sans_application', null, 0),
                C('CAP-35', 'Liquider B', 0, 'sans_application', null, 0), C('CAP-36', 'Liquider C', 0, 'sans_application', null, 0),
              ],
            },
            { ...C('CAP-17', 'Îlot sans capacité métier', 0, 'sans_application', null, 0), capacitesMetier: [] },
          ],
        },
      ],
    },
    { ...C('CAP-03', 'Zone vide', 0, 'sans_application', null, 0), quartiers: [] },
  ],
  alertes: {
    sansApplication: [{ id: 'CAP-27', titre: 'Déclarer un sinistre en ligne', niveau: 'capacite_metier', gapsSansInitiative: ['G-04'] }],
    redondances: [{ id: 'CAP-22', titre: 'Qualifier un prospect', niveau: 'capacite_metier', nbApplications: 3 }],
    criticiteARisque: [{ id: 'CAP-33', titre: 'Verser une rente', niveau: 'capacite_metier', applications: [{ id: 'APP-007', titre: 'Contrats', time: 'eliminate' }] }],
  },
}
const stubs = { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }
const global = () => ({ plugins: [creerI18n()], components: { Carte, Pill, IdLink, EtatVide }, stubs })

describe('couleurs de la carte', () => {
  it('par couverture : une couleur de statut par état', () => {
    const base = { time: null, gapsOuverts: 0 } as const
    expect(couleurCellule('couverture', { ...base, couverture: 'couverte' })).toBe('conforme')
    expect(couleurCellule('couverture', { ...base, couverture: 'partielle' })).toBe('attente')
    expect(couleurCellule('couverture', { ...base, couverture: 'sans_application' })).toBe('ecart')
    expect(couleurCellule('couverture', { ...base, couverture: 'redondante' })).toBe('derogation')
  })
  it('par classement TIME : le classement le plus sévère donne la couleur, l’absence de classement est neutre', () => {
    const base = { couverture: 'couverte', gapsOuverts: 0 } as const
    expect(couleurCellule('time', { ...base, time: 'eliminate' })).toBe('ecart')
    expect(couleurCellule('time', { ...base, time: 'migrate' })).toBe('attente')
    expect(couleurCellule('time', { ...base, time: 'invest' })).toBe('conforme')
    expect(couleurCellule('time', { ...base, time: null })).toBe('brouillon')
  })
  it('par gaps ouverts : 0, 1, 2 et plus', () => {
    expect([0, 1, 2, 5].map(niveauGaps)).toEqual(['aucun', 'un', 'plusieurs', 'plusieurs'])
    const base = { couverture: 'couverte', time: null } as const
    expect([0, 1, 2].map((n) => couleurCellule('gaps', { ...base, gapsOuverts: n }))).toEqual(['conforme', 'attente', 'ecart'])
  })
  it('chaque entrée de légende a son libellé', () => {
    const legende = (messages['fr'] as Record<string, Record<string, Record<string, Record<string, string>>>>)['capacites']?.['legende'] ?? {}
    const manquants: string[] = []
    for (const m of MODES) for (const l of LEGENDES[m]) if (!legende[m]?.[l.cle]) manquants.push(`${m}.${l.cle}`)
    expect(manquants).toEqual([])
  })
})

describe('CarteCapacites', () => {
  const monter = (mode: 'couverture' | 'time' | 'gaps' = 'couverture') => mount(CarteCapacites, { props: { carte: CARTE, mode }, global: global() })
  const couleurs = (w: ReturnType<typeof monter>, sel: string) => w.findAll(sel).map((c) => c.classes().find((x) => x.startsWith('cellule--') && !['cellule--ilot', 'cellule--metier'].includes(x)))

  it('imbrique les quatre notions : zone > quartier > îlot > capacités métier, chacun avec son titre', () => {
    const w = monter()
    expect(w.findAll('section.zone')).toHaveLength(3)
    expect(w.findAll('section.zone > h3').map((h) => h.text())).toEqual(['Frontaux et distribution', 'Cœur d\'assurance', 'Zone vide'])
    const z1 = w.findAll('section.zone')[0]
    expect(z1?.findAll('section.quartier > h4').map((h) => h.text())).toEqual(['Relation client', 'Quartier sans îlot'])
    expect(z1?.findAll('a.cellule--ilot').map((a) => a.attributes('href'))).toEqual(['/fiches/CAP-10', '/fiches/CAP-12'])
    const ilot = z1?.findAll('li.ilot')[0]
    expect(ilot?.findAll('a.cellule--metier').map((a) => a.attributes('href'))).toEqual(['/fiches/CAP-22', '/fiches/CAP-23'])
    expect(w.findAll('section.quartier section.quartier')).toHaveLength(0)
  })
  it('chaque titre de zone et de quartier mène à sa fiche', () => {
    const w = monter()
    expect(w.find('section.zone > h3 a').attributes('href')).toBe('/fiches/CAP-01')
    expect(w.find('section.quartier > h4 a').attributes('href')).toBe('/fiches/CAP-04')
  })
  it('dit ce qui est vide : zone sans quartier, quartier sans îlot, îlot sans capacité métier', () => {
    const t = monter().text()
    expect(t).toContain('Aucun quartier dans cette zone.')
    expect(t).toContain('Aucun îlot dans ce quartier.')
    expect(t).toContain('Aucune capacité métier dans cet îlot.')
  })
  it('replie les capacités métier d\'un îlot qui en a plus de trois, pas les autres', () => {
    const w = monter()
    const replies = w.findAll('details.metiers-bloc')
    expect(replies).toHaveLength(1)
    expect(replies[0]?.find('summary').text()).toBe('4 capacités métier')
    expect(replies[0]?.findAll('a.cellule--metier')).toHaveLength(4)
    expect(replies[0]?.attributes('open')).toBeUndefined()
    expect(w.findAll('div.metiers-bloc')).toHaveLength(2)
  })
  it('colore par couverture, sans couleur en dur, et dit la mention (applis, nombre, classement du risque)', () => {
    const w = monter()
    expect(couleurs(w, 'a.cellule--ilot')).toEqual(['cellule--derogation', 'cellule--ecart', 'cellule--attente', 'cellule--ecart'])
    expect(couleurs(w, 'a.cellule--metier')).toEqual(['cellule--derogation', 'cellule--attente', 'cellule--ecart', 'cellule--attente', 'cellule--ecart', 'cellule--ecart', 'cellule--ecart'])
    const metiers = w.findAll('a.cellule--metier')
    expect(metiers[0]?.text()).toContain('3 applis')
    expect(metiers[1]?.text()).toContain('1')
    expect(metiers.find((m) => m.text().includes('Verser une rente'))?.text()).toContain('1 · Éliminer')
    expect(w.html()).not.toMatch(/style=|#[0-9a-f]{3,6}\b/i)
  })
  it('change de couleur et de mention selon le mode', () => {
    const t = monter('time')
    expect(couleurs(t, 'a.cellule--ilot')).toEqual(['cellule--attente', 'cellule--brouillon', 'cellule--ecart', 'cellule--brouillon'])
    expect(t.findAll('a.cellule--ilot')[1]?.text()).toContain('sans classement')
    const g = monter('gaps')
    expect(couleurs(g, 'a.cellule--ilot')).toEqual(['cellule--conforme', 'cellule--ecart', 'cellule--attente', 'cellule--conforme'])
    expect(g.findAll('a.cellule--ilot')[1]?.text()).toContain('2 gaps ouverts')
    expect(g.findAll('a.cellule--ilot')[2]?.text()).toContain('1 gap ouvert')
  })
  it('chaque cellule a un nom accessible qui dit son état (la couleur n\'est pas seule)', () => {
    const w = monter()
    expect(w.findAll('a.cellule--ilot')[1]?.attributes('aria-label')).toBe('Libre-service : sans application')
    expect(w.findAll('a.cellule--metier')[2]?.attributes('aria-label')).toBe('Déclarer un sinistre en ligne : sans application')
  })
})

describe('utils de la carte POS', () => {
  it('le parent de chaque niveau est le niveau juste au-dessus', () => {
    expect(NIVEAUX).toEqual(['zone', 'quartier', 'ilot', 'capacite_metier'])
    expect(NIVEAU_PARENT).toEqual({ zone: null, quartier: 'zone', ilot: 'quartier', capacite_metier: 'ilot' })
  })
  it('chaque niveau a son libellé POS', () => {
    const l = (messages['fr'] as Record<string, Record<string, Record<string, string>>>)['code']?.['niveau_capacite']
    expect(l).toEqual({ zone: 'Zone fonctionnelle', quartier: 'Quartier', ilot: 'Îlot', capacite_metier: 'Capacité métier' })
  })
})

describe('création d\'une capacité : parent filtré sur le niveau attendu', () => {
  const action = CREATIONS['capacite']
  it('le champ parent dépend du niveau, n\'apparaît pas pour une zone, est requis sinon', () => {
    const parent = action?.champs.find((c) => c.cle === 'parent')
    expect(parent).toMatchObject({ kind: 'reference', requis: true, types: ['capacite'], statuts: ['active'] })
    expect(parent?.niveauParent?.parNiveau).toEqual({ quartier: 'zone', ilot: 'quartier', capacite_metier: 'ilot' })
    expect(parent !== undefined && champVisible(parent, { niveau: 'zone' })).toBe(false)
    for (const n of ['quartier', 'ilot', 'capacite_metier']) expect(parent !== undefined && champVisible(parent, { niveau: n })).toBe(true)
  })
  it('une zone s\'envoie sans parent ; un quartier sans parent est refusé côté formulaire', () => {
    if (action === undefined) throw new Error('action attendue')
    expect(construireCorps(action, { titre: 'Z', niveau: 'zone' }).corps).toEqual({ titre: 'Z', niveau: 'zone' })
    expect(construireCorps(action, { titre: 'Q', niveau: 'quartier' }).erreurs).toEqual([{ cle: 'parent', code: 'requis' }])
    expect(construireCorps(action, { titre: 'Q', niveau: 'quartier', parent: 'CAP-01' }).corps).toMatchObject({ niveau: 'quartier', parent: 'CAP-01' })
  })
  it('les suggestions du parent sont demandées au serveur avec le niveau attendu', () => {
    expect(urlReferences('', ['capacite'], ['active'], undefined, undefined, ['quartier'])).toBe('references?texte=&types=capacite&statuts=active&niveaux=quartier')
  })
})

describe('AlertesCapacites', () => {
  it('affiche les trois alertes avec leurs compteurs et des liens d’ID', () => {
    const w = mount(AlertesCapacites, { props: { alertes: CARTE.alertes }, global: global() })
    const texte = w.text()
    expect(texte).toContain('Sans application')
    expect(texte).toContain('Redondances')
    expect(texte).toContain('Criticité à risque')
    expect(texte).toMatch(/Qualifier un prospect\s*: 3 applications/)
    expect(texte).toContain('Verser une rente, critique, servie uniquement par')
    expect(texte).toContain('classée')
    expect(w.findAll('a').map((a) => a.attributes('href'))).toEqual(
      expect.arrayContaining(['/fiches/CAP-27', '/fiches/G-04', '/fiches/CAP-22', '/fiches/CAP-33', '/fiches/APP-007']),
    )
  })
  it('sans alerte, chaque carte le dit', () => {
    const w = mount(AlertesCapacites, { props: { alertes: { sansApplication: [], redondances: [], criticiteARisque: [] } }, global: global() })
    expect(w.text().match(/Aucune alerte\./g)).toHaveLength(3)
  })
})

describe('page Capacités métier', () => {
  beforeEach(() => {
    vi.stubGlobal('useSession', () => ({ etat: ref({ roles: ['lecteur'] }), aRole: () => false }))
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('ref', ref)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const monter = (lire: () => Promise<unknown>) => {
    vi.stubGlobal('useApi', () => ({ lire }))
    return mount(Page, {
      global: {
        ...global(),
        stubs: { ...stubs, Chargement: { template: '<div class="chargement" />' }, Erreur: { emits: ['reessayer'], template: '<button class="erreur" @click="$emit(\'reessayer\')" />' }, BoutonPlus: true, FormulaireCommande: true },
      },
    })
  }
  it('charge la carte, bascule le mode de coloration et met à jour la légende', async () => {
    const lire = vi.fn(async () => CARTE)
    const w = monter(lire)
    expect(w.find('.chargement').exists()).toBe(true)
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('carte-capacites')
    expect(w.text()).toContain('3 zones · 3 quartiers · 3 îlots · 7 capacités métier')
    expect(w.text()).toContain('sans application')
    await w.findAll('button.mode')[1]?.trigger('click')
    expect(w.findAll('button.mode')[1]?.attributes('aria-pressed')).toBe('true')
    expect(w.find('ul.legende').text()).toContain('Éliminer')
    expect(w.find('a.cellule').classes()).toContain('cellule--attente')
  })
  it('état vide explicite quand aucune capacité n’existe', async () => {
    const w = monter(async () => ({ ...CARTE, totaux: { zones: 0, quartiers: 0, ilots: 0, capacitesMetier: 0 }, zones: [], alertes: { sansApplication: [], redondances: [], criticiteARisque: [] } }))
    await flushPromises()
    expect(w.text()).toContain('Aucune capacité métier')
  })
  it('erreur de l’API : écran d’erreur, puis nouvel essai', async () => {
    const lire = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(CARTE)
    const w = monter(lire)
    await flushPromises()
    expect(w.find('.erreur').exists()).toBe(true)
    await w.find('.erreur').trigger('click')
    await flushPromises()
    expect(w.find('section.zone').exists()).toBe(true)
  })
})

describe('fiche d\'une capacité : fil et enfants', () => {
  it('la fiche porte les ancêtres (zone > quartier) et les enfants rendus par l\'API ; les autres types n\'en ont pas', () => {
    const hierarchie = {
      ancetres: [{ id: 'CAP-01', titre: 'Zone', niveau: 'zone', statut: 'active' }, { id: 'CAP-04', titre: 'Quartier', niveau: 'quartier', statut: 'active' }],
      enfants: [{ id: 'CAP-22', titre: 'Qualifier un prospect', niveau: 'capacite_metier', statut: 'active' }],
    } as const
    const base = { sortants: [], entrants: [] }
    const cap = construireFiche({ ...base, objet: { id: 'CAP-10', type: 'capacite', titre: 'Îlot', statut: 'active', niveau: 'ilot' }, hierarchie: { ancetres: [...hierarchie.ancetres], enfants: [...hierarchie.enfants] } })
    expect(cap.hierarchie?.ancetres.map((a) => a.niveau)).toEqual(['zone', 'quartier'])
    expect(cap.hierarchie?.enfants.map((e) => e.id)).toEqual(['CAP-22'])
    expect(construireFiche({ ...base, objet: { id: 'G-03', type: 'gap', titre: 'x', statut: 'ouvert' } }).hierarchie).toBeNull()
  })
})
