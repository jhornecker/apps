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
import EnfantsCapacite from '~/components/fiches/EnfantsCapacite.vue'
import FormulaireCommande from '~/components/socle/FormulaireCommande.vue'
import ListeGeree from '~/components/socle/ListeGeree.vue'
import Tableau from '~/components/socle/Tableau.vue'
import { actionAjoutEnfant, niveauCapacite, niveauEnfant } from '~/utils/capacites-ajout'
import { CREATIONS, champVisible, construireCorps } from '~/utils/actions'
import { celluleATraiter, couleurCellule, LEGENDES, MODES, NIVEAUX, NIVEAU_PARENT, niveauGaps, type CarteApi, type CelluleCarte } from '~/utils/capacites'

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
  orphelines: [],
  alertes: {
    orphelines: [],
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
    expect(couleurCellule('couverture', { ...base, couverture: 'couverte' })).toBe('brouillon')
    expect(couleurCellule('couverture', { ...base, couverture: 'partielle' })).toBe('attente')
    expect(couleurCellule('couverture', { ...base, couverture: 'sans_application' })).toBe('ecart')
    expect(couleurCellule('couverture', { ...base, couverture: 'redondante' })).toBe('nuance')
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
    expect(w.findAll('section.zone h3').map((h) => h.text())).toEqual(['Frontaux et distribution', 'Cœur d\'assurance', 'Zone vide'])
    const z1 = w.findAll('section.zone')[0]
    expect(z1?.findAll('section.quartier h4').map((h) => h.text())).toEqual(['Relation client', 'Quartier sans îlot'])
    expect(z1?.findAll('a.cellule--ilot').map((a) => a.attributes('href'))).toEqual(['/fiches/CAP-10', '/fiches/CAP-12'])
    const ilot = z1?.findAll('li.ilot')[0]
    expect(ilot?.findAll('a.cellule--metier').map((a) => a.attributes('href'))).toEqual(['/fiches/CAP-22', '/fiches/CAP-23'])
    expect(w.findAll('section.quartier section.quartier')).toHaveLength(0)
  })
  it('chaque titre de zone et de quartier mène à sa fiche', () => {
    const w = monter()
    expect(w.find('section.zone h3 a').attributes('href')).toBe('/fiches/CAP-01')
    expect(w.find('section.quartier h4 a').attributes('href')).toBe('/fiches/CAP-04')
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
    expect(couleurs(w, 'a.cellule--ilot')).toEqual(['cellule--nuance', 'cellule--ecart', 'cellule--attente', 'cellule--ecart'])
    expect(couleurs(w, 'a.cellule--metier')).toEqual(['cellule--nuance', 'cellule--attente', 'cellule--ecart', 'cellule--attente', 'cellule--ecart', 'cellule--ecart', 'cellule--ecart'])
    const metiers = w.findAll('a.cellule--metier')
    expect(metiers[0]?.text()).toContain('redondante · 3 applications')
    expect(metiers[1]?.text()).toContain('1 application')
    expect(metiers.find((m) => m.text().includes('Verser une rente'))?.text()).toContain('1 application · Éliminer')
    expect(w.html()).not.toMatch(/style=|#[0-9a-f]{3,6}\b/i)
  })
  it('change de couleur et de mention selon le mode', () => {
    const t = monter('time')
    expect(couleurs(t, 'a.cellule--ilot')).toEqual(['cellule--attente', 'cellule--brouillon', 'cellule--ecart', 'cellule--brouillon'])
    expect(t.findAll('a.cellule--ilot')[1]?.text()).toContain('sans classement')
    const g = monter('gaps')
    expect(couleurs(g, 'a.cellule--ilot')).toEqual(['cellule--conforme', 'cellule--ecart', 'cellule--attente', 'cellule--conforme'])
    expect(g.findAll('a.cellule--ilot')[1]?.text()).toContain('2 écarts ouverts')
    expect(g.findAll('a.cellule--ilot')[2]?.text()).toContain('1 écart ouvert')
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
    const w = mount(AlertesCapacites, { props: { alertes: { orphelines: [], sansApplication: [], redondances: [], criticiteARisque: [] } }, global: global() })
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
    const w = monter(async () => ({ ...CARTE, totaux: { zones: 0, quartiers: 0, ilots: 0, capacitesMetier: 0 }, zones: [], orphelines: [], alertes: { orphelines: [], sansApplication: [], redondances: [], criticiteARisque: [] } }))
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
    const cap = construireFiche({ ...base, objet: { id: 'CAP-10', type: 'capacite', titre: 'Îlot', statut: 'active', niveau: 'ilot' }, hierarchie: { ancetres: [...hierarchie.ancetres], enfants: [...hierarchie.enfants], orpheline: false } })
    expect(cap.hierarchie?.ancetres.map((a) => a.niveau)).toEqual(['zone', 'quartier'])
    expect(cap.hierarchie?.enfants.map((e) => e.id)).toEqual(['CAP-22'])
    expect(construireFiche({ ...base, objet: { id: 'G-03', type: 'gap', titre: 'x', statut: 'ouvert' } }).hierarchie).toBeNull()
  })
})

describe('ajout sous une capacité (utilitaire commun)', () => {
  it('niveau enfant : zone > quartier > îlot > capacité métier, rien sous une capacité métier', () => {
    expect(NIVEAUX.map(niveauEnfant)).toEqual(['quartier', 'ilot', 'capacite_metier', null])
    expect(niveauCapacite('ilot')).toBe('ilot')
    expect(niveauCapacite('autre')).toBeUndefined()
  })
  it('création prérempli : niveau enfant et parent verrouillés, le reste de l\'action est celui de la création', () => {
    const a = actionAjoutEnfant({ id: 'CAP-04', titre: 'Relation client', niveau: 'quartier' })
    expect(a?.commande).toBe('creerCapacite')
    expect(a?.cle).toBe('creer_capacite')
    expect(a?.champs.find((c) => c.cle === 'niveau')).toMatchObject({ defaut: 'ilot', verrouille: true })
    expect(a?.champs.find((c) => c.cle === 'parent')).toMatchObject({ defaut: 'CAP-04', libelleDefaut: 'Relation client', verrouille: true })
    expect(a?.champs.find((c) => c.cle === 'titre')?.verrouille).toBeUndefined()
    expect(CREATIONS['capacite']?.champs.find((c) => c.cle === 'niveau')?.defaut).toBeUndefined()
    expect(actionAjoutEnfant({ id: 'CAP-22', titre: 'x', niveau: 'capacite_metier' })).toBeUndefined()
  })
  it('le corps envoyé porte niveau et parent préremplis', () => {
    const a = actionAjoutEnfant({ id: 'CAP-01', titre: 'Zone', niveau: 'zone' })
    expect(a).toBeDefined()
    if (a === undefined) return
    expect(construireCorps(a, { titre: 'Nouveau', niveau: 'quartier', parent: 'CAP-01' }).corps).toEqual({ titre: 'Nouveau', niveau: 'quartier', parent: 'CAP-01' })
  })
})

describe('fiche d\'une capacité : liste des enfants (ListeGeree)', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('ref', ref)
    vi.stubGlobal('useApi', () => ({ lire: async () => [], ecrire: async () => ({}) }))
    vi.stubGlobal('useI18nStatut', () => ({ libelleStatut: (_t: string, s: string) => s }))
  })
  afterEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = '' })
  const enfants = [{ id: 'CAP-12', titre: 'Libre-service', niveau: 'ilot', statut: 'active' }] as const
  const monter = (roles: string[], niveau: 'zone' | 'quartier' | 'ilot' | 'capacite_metier', lignes: readonly (typeof enfants[number])[] = enfants) => {
    vi.stubGlobal('useSession', () => ({ etat: ref({ roles }), aRole: () => false }))
    return mount(EnfantsCapacite, {
      props: { parent: { id: 'CAP-04', titre: 'Relation client', niveau }, enfants: lignes },
      global: { plugins: [creerI18n()], components: { Carte, EtatVide, ListeGeree, Tableau, FormulaireCommande }, stubs: { ...stubs, IdLink: true, MenuStatut: true } },
      attachTo: document.body,
    })
  }
  it('affiche les enfants dans la liste commune (ID, titre, niveau, statut)', () => {
    const w = monter(['lecteur'], 'quartier')
    expect(w.findAllComponents(ListeGeree)).toHaveLength(1)
    expect(w.find('th').exists()).toBe(true)
    expect(w.text()).toContain('Libre-service')
    expect(w.text()).toContain('Îlot')
    expect(w.findComponent({ name: 'MenuStatut' }).exists()).toBe(true)
    w.unmount()
  })
  it('lecteur : aucun « + » ; architecte : « + » du niveau enfant', () => {
    const lecteur = monter(['lecteur'], 'quartier')
    expect(lecteur.find('.carte-action').exists()).toBe(false)
    lecteur.unmount()
    for (const [niveau, libelle] of [['zone', 'Ajouter un quartier'], ['quartier', 'Ajouter un îlot'], ['ilot', 'Ajouter une capacité métier']] as const) {
      const w = monter(['architecte'], niveau)
      expect(w.find(`[aria-label="${libelle}"]`).exists()).toBe(true)
      w.unmount()
    }
  })
  it('capacité métier : jamais de « + »', () => {
    const w = monter(['architecte'], 'capacite_metier', [])
    expect(w.find('[aria-label^="Ajouter"]').exists()).toBe(false)
    w.unmount()
  })
  it('sans enfant : état vide, avec le « + » pour qui peut créer', () => {
    const w = monter(['architecte'], 'ilot', [])
    expect(w.text()).toContain('Aucune capacité métier dans cet îlot')
    expect(w.find('[aria-label="Ajouter une capacité métier"]').exists()).toBe(true)
    w.unmount()
  })
  it('le « + » ouvre la création prérempli (niveau et parent verrouillés) ; après création, `change` est annoncé', async () => {
    const ecrire = vi.fn(async () => ({ id: 'CAP-40' }))
    vi.stubGlobal('useApi', () => ({ lire: async () => [], ecrire }))
    const w = monter(['architecte'], 'quartier')
    await w.find('[aria-label="Ajouter un îlot"]').trigger('click')
    const f = w.findComponent(FormulaireCommande)
    expect(f.exists()).toBe(true)
    const verrouilles = f.findAll('input.verrouille').map((i) => (i.element as HTMLInputElement).value)
    expect(verrouilles).toEqual(['Îlot', 'CAP-04 · Relation client'])
    await f.find('#f-titre').setValue('Nouvel îlot')
    await f.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/creerCapacite', 'POST', { titre: 'Nouvel îlot', niveau: 'ilot', parent: 'CAP-04' })
    expect(w.emitted('change')).toHaveLength(1)
    expect(w.findComponent(FormulaireCommande).exists()).toBe(false)
    w.unmount()
  })
})

describe('carte des capacités : « + » par bloc', () => {
  const monter = (peutCreer: boolean) => mount(CarteCapacites, { props: { carte: CARTE, mode: 'couverture', peutCreer }, global: global() })
  it('rôle lecteur (ou par défaut) : aucun « + »', () => {
    expect(monter(false).findAll('button.plus')).toHaveLength(0)
    expect(mount(CarteCapacites, { props: { carte: CARTE, mode: 'couverture' }, global: global() }).findAll('button.plus')).toHaveLength(0)
  })
  it('un « + » par zone, quartier et îlot (pas sur les capacités métier), au libellé précisant le parent', () => {
    const w = monter(true)
    // 3 zones + 3 quartiers + 4 îlots
    expect(w.findAll('button.plus')).toHaveLength(10)
    expect(w.find('section.zone[aria-label="Zone fonctionnelle Zone vide"] button.plus').attributes('aria-label')).toBe('Ajouter un quartier à Zone vide')
    expect(w.find('section.quartier[aria-label="Quartier Relation client"] > .entete button.plus').attributes('aria-label')).toBe('Ajouter un îlot à Relation client')
    expect(w.find('.ilot button.plus').attributes('aria-label')).toBe('Ajouter une capacité métier à Prospection')
    expect(w.find('.ilot button.plus').attributes('title')).toBe('Ajouter une capacité métier')
  })
  it('annonce le parent du bloc cliqué', async () => {
    const w = monter(true)
    await w.find('section.quartier button.plus').trigger('click')
    expect(w.emitted('ajouter')?.[0]).toEqual([{ id: 'CAP-04', titre: 'Relation client', niveau: 'quartier' }])
  })
})

describe('celluleATraiter : ce qui demande une action ressort, le « couvert » reste gris (scan du 17 déc.)', () => {
  const base = { couverture: 'couverte' as const, time: null, gapsOuverts: 0 }
  it('couverture : sans application et redondante ressortent, couverte et partielle non', () => {
    expect((['couverte', 'partielle', 'sans_application', 'redondante'] as const).map((couverture) => celluleATraiter('couverture', { ...base, couverture }))).toEqual([false, false, true, true])
  })
  it('gaps : plusieurs gaps ouverts ressortent ; TIME : éliminer ressort', () => {
    expect([0, 1, 2].map((n) => celluleATraiter('gaps', { ...base, gapsOuverts: n }))).toEqual([false, false, true])
    expect(celluleATraiter('time', { ...base, time: 'eliminate' })).toBe(true)
    expect(celluleATraiter('time', { ...base, time: 'invest' })).toBe(false)
  })
})
