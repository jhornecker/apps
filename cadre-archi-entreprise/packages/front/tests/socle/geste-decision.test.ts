import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createI18n } from 'vue-i18n'
import GesteDecision from '~/components/decision/GesteDecision.vue'
import { nomDecideur, actionsProposees, ajouterJours, comprendreAction, comprendrePhrase, optionsDeLArbitrage, proposerOptions, type ArbitrageBrut } from '~/utils/geste-decision'
import { messages } from '~/i18n/messages'
import type { FicheVue } from '~/utils/fiches/types'

/** Le geste de décision (UX-E29, maquette) : options calculées par le serveur, effets simulés, écritures réelles (tâches puis décision). */
const ARBITRAGE: ArbitrageBrut = {
  nature: 'dependance_non_tenue', ecartJours: 45,
  options: [
    { code: 'decaler', initiative: 'INI-001', jours: 45 }, { code: 'avancer', initiative: 'INI-002', jours: 45 },
    { code: 'abandonner', initiative: 'INI-001', jours: null }, { code: 'abandonner', initiative: 'INI-002', jours: null }, { code: 'assumer', initiative: null, jours: null },
  ],
}
const fiche = (statut = 'soumise'): FicheVue => ({
  id: 'DEC-012', type: 'decision', titre: 'Arbitrer le démarrage', statut, statutsAtteignables: [], bandeau: [], attributs: [], corps: null, sections: [], citePar: [], commentaires: [], piecesJointes: [],
  brut: { id: 'DEC-012', type: 'decision', typeDecision: 'arbitrage', statut, decideur: { annuaire: 'c.bernard' }, arbitrage: ARBITRAGE, liens: [{ type: 'decide_pour', cible: 'INI-001' }, { type: 'decide_pour', cible: 'INI-002' }, { type: 'inscrit_a', cible: 'INS-03' }], trace: [] },
  modifiable: [], empreinte: null, hierarchie: null, noms: { 'c.bernard': { nom: 'Claire Bernard', direction: null } },
} as unknown as FicheVue)

describe('nom du décideur', () => {
  it('un identifiant lisible devient un nom, l\'annuaire l\'emporte', () => {
    expect(nomDecideur('c.bernard', undefined)).toBe('C. Bernard')
    expect(nomDecideur({ annuaire: 'c.bernard' }, { 'c.bernard': { nom: 'Claire Bernard' } })).toBe('Claire Bernard')
    expect(nomDecideur(undefined, undefined)).toBe('')
  })
})

describe('utils/geste-decision', () => {
  it('range les abandons à part et recommande « décaler »', () => {
    const { principales, autres } = optionsDeLArbitrage(ARBITRAGE)
    expect(principales.map((o) => o.code)).toEqual(['decaler', 'avancer', 'assumer'])
    expect(autres).toHaveLength(2)
    expect(principales.filter((o) => o.recommandee).map((o) => o.code)).toEqual(['decaler'])
  })
  it('lit une phrase d\'option par mots-clés, sinon rien (option en texte seul)', () => {
    expect(comprendrePhrase('Décaler INI-004 d\'un trimestre')).toContain('INI-004 · démarrage repoussé d\'un trimestre')
    expect(comprendrePhrase('On assume l\'écart avec des comptes provisoires')).toContain('dépendance non tenue, assumée')
    expect(comprendrePhrase('Blabla')).toEqual([])
  })
  it('tire qui et quand d\'une phrase d\'action', () => {
    const aujourdhui = new Date('2026-12-14T10:00:00Z')
    const p = [{ id: 'k.leroy', nom: 'Karim Leroy' }]
    expect(comprendreAction('Renégocier le contrat avant le 31/01 avec Leroy', aujourdhui, p)).toMatchObject({ responsable: 'k.leroy', echeance: '2027-01-31' })
    expect(comprendreAction('Prévenir le métier sous 2 semaines', aujourdhui, p)).toMatchObject({ responsable: null, echeance: ajouterJours(aujourdhui, 14) })
  })
  it('l\'assistant propose trois options avec les initiatives citées, et des actions par option', () => {
    expect(proposerOptions('INI-001 démarre avant INI-002 ?')).toEqual(['Décaler INI-001 d\'un trimestre', 'Avancer INI-002 pour tenir la date', 'On assume l\'écart avec une solution provisoire'])
    expect(actionsProposees('decaler')).toHaveLength(2)
    expect(actionsProposees('autre')).toEqual([])
  })
})

describe('GesteDecision (fiche d\'un arbitrage)', () => {
  const ecrire = vi.fn(async () => ({}))
  const monter = (roles: string[], f = fiche()) => {
    vi.stubGlobal('useSession', () => ({ etat: ref({ roles }) }))
    vi.stubGlobal('useFormat', () => ({ date: (iso: string) => iso }))
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(), ecrire }))
    return mount(GesteDecision, {
      props: { fiche: f },
      global: { plugins: [createI18n({ legacy: false, locale: 'fr', messages, missingWarn: false, fallbackWarn: false })], stubs: { IdLink: { props: ['id'], template: '<a class="id">{{ id }}</a>' } } },
    })
  }
  beforeEach(() => { vi.unstubAllGlobals(); ecrire.mockClear() })

  it('montre le bandeau, trois colonnes d\'options dont la recommandée choisie, et le repli des abandons', () => {
    const w = monter(['decideur'])
    expect(w.get('[data-testid="bandeau-decision"]').text()).toContain('Claire Bernard')
    expect(w.findAll('thead th.o')).toHaveLength(3)
    expect(w.get('[data-testid="colonne-O1"]').classes()).toEqual(expect.arrayContaining(['reco', 'choisie']))
    expect(w.text()).toContain('2 autres options calculées')
  })

  it('un clic sur une colonne la choisit et recompose les suites', async () => {
    const w = monter(['decideur'])
    await w.get('[data-testid="colonne-O2"] button').trigger('click')
    expect(w.get('[data-testid="colonne-O2"]').classes()).toContain('choisie')
    expect(w.get('[data-testid="rendre-decision"]').text()).toContain('Trouver un renfort')
  })

  it('rend la décision : écrit les actions gardées puis deciderAdr, avec l\'option dans le motif', async () => {
    const w = monter(['decideur'])
    await w.get('[data-testid="action-A2-1"] button').trigger('click') // retire la deuxième action proposée
    await w.get('[data-testid="nouvelle-action"]').setValue('Renégocier le contrat sous 2 semaines')
    await w.get('form.ajout').trigger('submit')
    await w.get('[data-testid="rendre-valider"]').trigger('click')
    await flushPromises()
    const appels = ecrire.mock.calls as unknown as [string, string, { operation?: string; issue?: string; motif?: string; tache?: { libelle: string } }][]
    const noms = appels.map((a) => a[0])
    expect(noms[0]).toBe('commandes/deciderAdr')
    expect(noms.filter((n) => n === 'commandes/gererTacheAdr')).toHaveLength(2)
    expect(appels.find((a) => a[0] === 'commandes/deciderAdr')?.[2]).toMatchObject({ id: 'DEC-012', issue: 'accepte' })
    expect(appels[0]?.[2].motif).toContain('Décaler INI-001')
    expect(w.emitted('change')).toBeTruthy()
  })

  it('assumer l\'écart exige un motif : rien n\'est écrit sans lui', async () => {
    const w = monter(['decideur'])
    await w.get('[data-testid="colonne-O5"] button').trigger('click')
    await w.get('[data-testid="rendre-valider"]').trigger('click')
    await flushPromises()
    expect(ecrire).not.toHaveBeenCalled()
    expect(w.text()).toContain('Le motif est obligatoire')
  })

  it('seul le décideur peut rendre ; une décision rendue fige les options et masque le bloc', () => {
    expect(monter(['architecte']).get('[data-testid="rendre-valider"]').attributes('disabled')).toBeDefined()
    const rendue = monter(['decideur'], fiche('acceptee'))
    expect(rendue.find('[data-testid="rendre-decision"]').exists()).toBe(false)
    expect(rendue.get('[data-testid="colonne-O1"] button').attributes('disabled')).toBeDefined()
  })
})
