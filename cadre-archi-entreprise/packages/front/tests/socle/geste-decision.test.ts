import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createI18n } from 'vue-i18n'
import GesteDecision from '~/components/decision/GesteDecision.vue'
import { ajouterJours, friseDe, nomDecideur, optionsDeLaDescription, texteCellule } from '~/utils/geste-decision'
import { messages } from '~/i18n/messages'
import type { GesteDecisionApi, OptionGesteApi } from '~/api/instances.types'
import type { FicheVue } from '~/utils/fiches/types'

/** Le geste de décision (UX-E29) : le serveur calcule (options, effets, dossier, droits), le front met en forme et envoie `rendreDecision`. */
const opt = (id: string, titre: string, recommandee: boolean, code: string): OptionGesteApi => ({
  id, titre, resume: '', recommandee, accepte: '', origine: 'calcul', effet: { code, initiative: 'INI-001', jours: 45, trimestres: null },
  lignes: { calendrier_a: { code: 'decale', ton: 'neutre', valeurs: { avant: '2027-T1', apres: '2027-T2', trimestres: 1 } }, budget: { code: 'montant', ton: 'bien', valeurs: { montant: 120000 }, precision: { code: 'glisse', valeurs: { montant: 30000 } } } },
  automatiques: ['deplace_demarrage'], calendrier: [{ initiative: 'INI-001', debut: '2027-T2', fin: '2027-T3', abandonnee: false }], signaux: [], ignore: null,
})
const GESTE = (statut = 'soumise'): GesteDecisionApi => ({
  id: 'DEC-012', titre: 'Arbitrer le démarrage', statut, decideur: { annuaire: 'c.bernard' }, nature: 'dependance_non_tenue', ecartJours: 45, optionRetenue: null,
  options: [opt('O1', 'Décaler INI-001', true, 'decaler'), opt('O2', 'Avancer INI-002', false, 'avancer'), opt('O3', 'On assume l\'écart', false, 'assumer')],
  aujourdhui: [{ initiative: 'INI-001', debut: '2027-T1', fin: '2027-T2', abandonnee: false }], dossier: { complet: true, presents: 0, attendus: 0, manquants: [] },
  seance: null, seancesPossibles: [], proposer: { permis: statut === 'brouillon', raison: statut === 'brouillon' ? null : 'etat' }, document: null,
  aSavoir: { initiatives: [], comparable: null }, peutRendre: { permis: statut === 'soumise', raison: null, auNomDuDecideur: false }, gestes: { definirCriteres: { permis: false, raison: 'role', max: 12 }, rouvrir: { permis: false, raison: 'etat' }, rattacher: { permis: false, raison: 'type', revues: [] } }, empreintes: { 'DEC-012': 'abc' }, application: null,
})
const fiche = (statut = 'soumise'): FicheVue => ({
  id: 'DEC-012', type: 'decision', titre: 'Arbitrer le démarrage', statut, statutsAtteignables: [], bandeau: [], attributs: [], corps: null, sections: [], citePar: [], commentaires: [], piecesJointes: [],
  brut: { id: 'DEC-012', type: 'decision', typeDecision: 'arbitrage', statut, decideur: { annuaire: 'c.bernard' }, liens: [{ type: 'decide_pour', cible: 'INI-001' }, { type: 'inscrit_a', cible: 'INS-03' }], trace: [] },
  modifiable: [], empreinte: null, hierarchie: null, noms: { 'c.bernard': { nom: 'Claire Bernard', direction: null } },
} as unknown as FicheVue)

describe('nom du décideur', () => {
  it('un identifiant lisible devient un nom, l\'annuaire l\'emporte', () => {
    expect(nomDecideur('c.bernard', undefined)).toBe('C. Bernard')
    expect(nomDecideur({ annuaire: 'c.bernard' }, { 'c.bernard': { nom: 'Claire Bernard' } })).toBe('Claire Bernard')
    expect(nomDecideur(undefined, undefined)).toBe('')
  })
})

describe('utils/geste-decision (mise en forme seulement)', () => {
  it('met une cellule servie en mots, montants en k€, avec sa précision', () => {
    const t = (cle: string, v: Record<string, string | number>): string => `${cle}|${JSON.stringify(v)}`
    const c = texteCellule((GESTE().options[0]?.lignes['budget'] as never), t)
    expect(c.texte).toBe('geste_decision.cellule.montant|{"montant":120}')
    expect(c.precision).toBe('geste_decision.precision.glisse|{"montant":30}')
    expect(c.ton).toBe('bien')
  })
  it('compose une frise de huit trimestres depuis le premier début servi', () => {
    const o = GESTE().options[0] ?? null
    const f = friseDe(GESTE().aujourdhui, o, 'INI-001')
    expect(f.colonnes).toHaveLength(8)
    expect(f.aujourdhui[0]).toMatchObject({ cle: 'a', debut: 0 })
    expect(f.avec[0]).toMatchObject({ cle: 'a', debut: 1, fin: 2 })
  })
  it('ajoute des jours', () => { expect(ajouterJours(new Date('2026-12-14T10:00:00Z'), 14)).toBe('2026-12-28') })
})

describe('GesteDecision (fiche d\'un arbitrage)', () => {
  const ecrire = vi.fn(async () => ({}))
  const lire = vi.fn()
  const monter = async (roles: string[], statut = 'soumise', surcharge: { options?: OptionGesteApi[]; corps?: string } = {}) => {
    lire.mockResolvedValue({ ...GESTE(statut), ...(surcharge.options === undefined ? {} : { options: surcharge.options }) })
    vi.stubGlobal('useSession', () => ({ etat: ref({ roles }) }))
    vi.stubGlobal('useFormat', () => ({ date: (iso: string) => iso }))
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    const w = mount(GesteDecision, {
      props: { fiche: { ...fiche(statut), corps: surcharge.corps ?? null } },
      global: { plugins: [createI18n({ legacy: false, locale: 'fr', messages, missingWarn: false, fallbackWarn: false })], stubs: { IdLink: { props: ['id'], template: '<a class="id">{{ id }}</a>' } } },
    })
    await flushPromises()
    return w
  }
  /** E28 : une seule étape est ouverte ; on ouvre le tableau des options (étape 2) comme le fait « modifier ». */
  const ouvrirComparaison = async (w: Awaited<ReturnType<typeof monter>>) => { await w.get('[data-testid="etape-2-modifier"]').trigger('click') }
  beforeEach(() => { window.sessionStorage.clear(); vi.unstubAllGlobals(); ecrire.mockClear(); lire.mockReset() })

  it('lit le geste sur le serveur et montre trois colonnes, la recommandée choisie', async () => {
    const w = await monter(['decideur'])
    await ouvrirComparaison(w)
    expect(lire).toHaveBeenCalled()
    expect(w.get('[data-testid="bandeau-decision"]').text()).toContain('Claire Bernard')
    expect(w.findAll('thead th.o')).toHaveLength(3)
    expect(w.get('[data-testid="colonne-O1"]').classes()).toEqual(expect.arrayContaining(['reco', 'choisie']))
  })

  it('un clic sur une colonne la choisit', async () => {
    const w = await monter(['decideur'])
    await ouvrirComparaison(w)
    await w.get('[data-testid="colonne-O2"] button').trigger('click')
    expect(w.get('[data-testid="colonne-O2"]').classes()).toContain('choisie')
  })

  it('N1 : aucune issue d\'avance, « Confirmer » grisé jusqu\'au choix, récapitulatif avant de confirmer', async () => {
    const w = await monter(['decideur'])
    expect(w.get('[data-testid="rendre-valider"]').attributes('disabled')).toBeDefined()
    expect(w.get('[data-testid="rendre-recap"]').text()).toContain('Choisissez l\'issue')
    await w.get('[data-testid="issue-trancher"]').trigger('click')
    expect(w.get('[data-testid="rendre-valider"]').attributes('disabled')).toBeUndefined()
    expect(w.get('[data-testid="rendre-recap"]').text()).toContain('Vous allez enregistrer')
  })

  it('N7 : une action proposée par l\'assistant n\'est créée que si on la coche', async () => {
    ecrire.mockImplementation((async (cmd: string) => (cmd === 'commandes/proposerSuitesDecision' ? { actions: [{ libelle: 'Informer le comité', delaiJours: 7 }], degrade: false } : {})) as never)
    const w = await monter(['decideur'])
    await flushPromises()
    expect(w.find('[data-testid="garder-P-0"]').exists()).toBe(true)
    await w.get('[data-testid="issue-trancher"]').trigger('click')
    await w.get('[data-testid="rendre-valider"]').trigger('click')
    await flushPromises()
    const rendue = (ecrire.mock.calls as unknown as [string, string, { taches?: unknown[] }][]).find((a) => a[0] === 'commandes/rendreDecision')
    expect(rendue?.[2].taches).toEqual([])
    ecrire.mockImplementation(async () => ({}))
  })

  it('rend la décision par la commande serveur, avec l\'option retenue', async () => {
    const w = await monter(['decideur'])
    await w.get('[data-testid="issue-trancher"]').trigger('click')
    await w.get('[data-testid="rendre-valider"]').trigger('click')
    await flushPromises()
    const appels = ecrire.mock.calls as unknown as [string, string, { id?: string; optionRetenue?: string }][]
    const rendre = appels.find((a) => a[0] === 'commandes/rendreDecision')
    expect(rendre?.[2]).toMatchObject({ id: 'DEC-012', optionRetenue: 'O1', empreintes: { 'DEC-012': 'abc' } })
  })

  it('M7 : l\'option cliquée est retrouvée après un rechargement, et le bouton du bas suit', async () => {
    const w = await monter(['decideur'])
    await ouvrirComparaison(w)
    await w.get('[data-testid="colonne-O3"] button').trigger('click')
    w.unmount()
    const w2 = await monter(['decideur'])
    await ouvrirComparaison(w2)
    expect(w2.get('[data-testid="colonne-O3"]').classes()).toContain('choisie')
  })

  it('assumer l\'écart exige un motif : rien n\'est écrit sans lui', async () => {
    const w = await monter(['decideur'])
    await ouvrirComparaison(w)
    await w.get('[data-testid="colonne-O3"] button').trigger('click')
    await w.get('[data-testid="etape-2-continuer"]').trigger('click')
    await w.get('[data-testid="issue-trancher"]').trigger('click')
    await w.get('[data-testid="rendre-valider"]').trigger('click')
    await flushPromises()
    expect(ecrire.mock.calls.some((a) => (a as unknown as string[])[0] === 'commandes/rendreDecision')).toBe(false)
    expect(w.text()).toContain('Le motif est obligatoire')
  })

  it('reprend en un clic les options écrites dans la description, via la commande serveur', async () => {
    const w = await monter(['architecte'], 'soumise', { options: [], corps: 'Contexte.\nOptions : Garder Oracle, Migrer vers PostgreSQL' })
    expect(w.get('[data-testid="reprendre-options"]').text()).toContain('Garder Oracle')
    await w.get('[data-testid="reprendre-options-bouton"]').trigger('click')
    await flushPromises()
    const appel = (ecrire.mock.calls as unknown as [string, string, { decision?: string; options?: { titre: string }[] }][]).find((a) => a[0] === 'commandes/definirOptionsDecision')
    expect(appel?.[2]).toMatchObject({ decision: 'DEC-012', options: [{ titre: 'Garder Oracle' }, { titre: 'Migrer vers PostgreSQL' }] })
  })
  it('ne propose pas la reprise quand la décision a déjà des options', async () => {
    const w = await monter(['architecte'], 'soumise', { corps: 'Options : A, B' })
    expect(w.find('[data-testid="reprendre-options"]').exists()).toBe(false)
  })

  it('E28 : sans option, une seule étape est ouverte : les deux champs, les trois liens, et le reste attend', async () => {
    const w = await monter(['architecte'], 'brouillon', { options: [] })
    expect(w.get('[data-testid="etape-1"]').attributes('data-etat')).toBe('ouverte')
    expect(w.get('[data-testid="etape-2"]').attributes('data-etat')).toBe('a_venir')
    expect(w.get('[data-testid="etape-4"]').attributes('data-etat')).toBe('a_venir')
    expect(w.find('[data-testid="option-a"]').exists()).toBe(true)
    expect(w.find('[data-testid="rendre-valider"]').exists()).toBe(false)
  })
  it('E28 : deux options écrites dans les champs partent en une seule écriture', async () => {
    const w = await monter(['architecte'], 'brouillon', { options: [] })
    await w.get('[data-testid="option-a"]').setValue('Charte d\'usage')
    await w.get('[data-testid="option-b"]').setValue('Interdiction')
    await w.get('[data-testid="deux-options"]').trigger('submit')
    await flushPromises()
    const appel = (ecrire.mock.calls as unknown as [string, string, { options?: { titre: string }[] }][]).find((a) => a[0] === 'commandes/definirOptionsDecision')
    expect(appel?.[2].options?.map((o) => o.titre)).toEqual(['Charte d\'usage', 'Interdiction'])
  })
  it('E28 : une étape faite se replie en une ligne avec « modifier »', async () => {
    const w = await monter(['decideur'])
    expect(w.get('[data-testid="etape-1"]').attributes('data-etat')).toBe('faite')
    expect(w.get('[data-testid="etape-4"]').attributes('data-etat')).toBe('ouverte')
  })
  it('une décision rendue masque le bloc et fige les options', async () => {
    const rendue = await monter(['decideur'], 'acceptee')
    expect(rendue.find('[data-testid="rendre-decision"]').exists()).toBe(false)
    expect(rendue.get('[data-testid="colonne-O1"] button').attributes('disabled')).toBeDefined()
  })
})

describe('optionsDeLaDescription', () => {
  it('lit « Options : A, B, C », une liste à puces ou « Option 1 : … »', () => {
    expect(optionsDeLaDescription('Contexte.\nOptions : Décaler le lot 2, Abandonner, Assumer le retard')).toEqual(['Décaler le lot 2', 'Abandonner', 'Assumer le retard'])
    expect(optionsDeLaDescription('## Options\n- Garder Oracle\n- Migrer vers PostgreSQL\n\nSuite')).toEqual(['Garder Oracle', 'Migrer vers PostgreSQL'])
    expect(optionsDeLaDescription('Option 1 : Go\nOption 2 : No go')).toEqual(['Go', 'No go'])
  })
  it('ne propose rien sans au moins deux options', () => {
    expect(optionsDeLaDescription('Options : une seule')).toEqual([])
    expect(optionsDeLaDescription('Pas d\'options ici')).toEqual([])
  })
})
