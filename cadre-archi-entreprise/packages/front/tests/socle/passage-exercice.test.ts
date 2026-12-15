import { flushPromises, mount } from '@vue/test-utils'
import { computed, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import EnveloppeChargesFixes from '~/components/budget/EnveloppeChargesFixes.vue'
import PassageExercice from '~/components/budget/PassageExercice.vue'
import { creerI18n } from '~/i18n/options'
import type { PassageExerciceApi } from '~/utils/passage'
import { exercice2027 } from './budget-fixtures'

// Passage d'exercice (UX-E04-F10) : l'aperçu est affiché tel que le serveur le calcule ; une seule commande ouvre l'exercice suivant.
const i18n = creerI18n()
const stubs = { IdLink: { props: ['id', 'titre'], template: '<a class="id">{{ id }} {{ titre }}</a>' } }
const global = { plugins: [i18n], stubs }
const net = (t: string): string => t.replace(/[\u00a0\u202f]/g, ' ')

const passage = (surcharge: Partial<PassageExerciceApi> = {}): PassageExerciceApi => ({
  depuis: 'EXE-2027', suivant: 'EXE-2028', annee: 2028, etat: 'a_ouvrir',
  parametres: { debutMois: 1, fraisStructure: 1_500_000, joursProductifsEtpAn: 200, accompagnementExternePct: 15, plafondMonteeChargePct: 20, coutIntegrationEtpJours: 20, portefeuilles: [{ code: 'digital' }, { code: 'data' }], transverses: [{ code: 'architecture', pourcentage: 10, capaciteEtp: 1 }] },
  run: { reconduit: 2_600_000, bascule: [{ initiative: 'INI-009', titre: 'Plateforme data', nature: 'hebergement', annuel: 120_000 }], parNature: [{ nature: 'hebergement', annuel: 120_000 }], runExistantSuivant: 2_720_000 },
  engagesReconduits: [{ initiative: 'INI-101', titre: 'Refonte espace client', portefeuille: 'digital', resteAFaire: 800_000, partSuivant: 600_000, auDela: 200_000 }],
  projetes: [{ initiative: 'INI-001', titre: 'Parcours', resteAFaire: 150_000 }], nonRetenues: [{ initiative: 'INI-013', titre: 'Décommissionnement CRM' }],
  alertes: ['enveloppes_a_saisir', 'a_placer_restantes'], ...surcharge,
})
const installer = (p: PassageExerciceApi, refus?: { code: string }) => {
  const lire = vi.fn(async (): Promise<unknown> => p)
  const ecrire = vi.fn(async (...appel: unknown[]): Promise<unknown> => {
    void appel
    if (refus) throw Object.assign(new Error('refus'), { data: { erreur: refus } })
    return { suivant: 'EXE-2028', dejaOuvert: false, snapshotCloture: 'CLI-2027-01', snapshotOuverture: 'CLI-2028-01', passage: p }
  })
  vi.stubGlobal('useApi', () => ({ lire, ecrire }))
  return { lire, ecrire }
}
beforeEach(() => {
  vi.stubGlobal('useState', (_c: string, init: () => unknown) => ref(init()))
  vi.stubGlobal('useExtensions', () => ({ actives: computed(() => ['architecture', 'budget']), charger: async () => undefined, active: () => true }))
})
const montes: { unmount: () => void }[] = []
/** Les dialogues vivent dans `document.body` : chaque test démonte ses composants pour ne pas voir ceux des autres. */
afterEach(() => {
  for (const w of montes.splice(0)) w.unmount()
  document.body.innerHTML = ''
})
const monter = (peutPasser = true, empreinte?: string, tjm?: { interne: number; externe: number | null }) => {
  const w = mount(PassageExercice, { props: { exercice: 'EXE-2027', titre: 'Budget 2027', annee: 2027, peutPasser, empreinte, tjm }, global, attachTo: document.body })
  montes.push(w)
  return w
}
const ouvrir = async (w: ReturnType<typeof monter>) => {
  await w.get('[data-testid="passer-exercice"]').trigger('click')
  await flushPromises()
}

describe('PassageExercice', () => {
  it('le bouton n\'existe que si le serveur annonce peutPasser', () => {
    installer(passage())
    expect(monter(false).find('[data-testid="passer-exercice"]').exists()).toBe(false)
    expect(monter(true).find('[data-testid="passer-exercice"]').exists()).toBe(true)
  })

  it('l\'aperçu est affiché tel que reçu : paramètres, run, engagés, projetés, non retenues, alertes', async () => {
    const { lire } = installer(passage())
    const w = monter()
    await ouvrir(w)
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2027/passage')
    const t = net(document.body.textContent ?? '')
    expect(t).toContain('2 portefeuilles')
    expect(t).toContain('Les enveloppes (globale et par portefeuille) restent à saisir.')
    expect(t).toContain('2 720 k€')
    expect(t).toContain('INI-009 Plateforme data')
    expect(t).toContain('INI-101 Refonte espace client')
    expect(t).toContain('INI-001 Parcours')
    expect(t).toContain('INI-013 Décommissionnement CRM')
    expect(t).toContain('Pensez à saisir les enveloppes du nouvel exercice.')
    expect(t).toContain('Des initiatives retenues ne sont pas encore datées.')
    expect((document.body.querySelector('[data-testid="passage-titre"]') as HTMLInputElement).value).toBe('Budget 2028')
  })

  it('sans l\'extension Capacité, le libellé des portefeuilles ne parle pas de capacité', async () => {
    installer(passage())
    vi.stubGlobal('useExtensions', () => ({ actives: computed(() => ['architecture', 'budget']), charger: async () => undefined, active: (e: string) => e !== 'capacite' }))
    await ouvrir(monter())
    const t = net(document.body.textContent ?? '')
    expect(t).toContain('2 portefeuilles')
    expect(t).not.toContain('TJ)')
    expect(t).not.toContain('capacité')
  })

  it('les TJM ne se recopient plus : l\'aperçu rappelle ceux du Paramétrage que l\'exercice suivant hérite', async () => {
    installer(passage())
    await ouvrir(monter(true, undefined, { interne: 700, externe: 820 }))
    expect(net(document.body.querySelector('[data-testid="passage-tjm"]')?.textContent ?? '')).toBe('TJM hérités du Paramétrage : interne 700 €, externe 820 €')
    expect(net(document.body.textContent ?? '')).not.toContain('TJ interne')
  })

  it('« Ouvrir l\'exercice » : une seule commande, avec le titre saisi ; l\'exercice suivant est annoncé', async () => {
    const { ecrire } = installer(passage())
    const w = monter()
    await ouvrir(w)
    const titre = document.body.querySelector('[data-testid="passage-titre"]') as HTMLInputElement
    titre.value = 'Budget 2028 révisé'
    titre.dispatchEvent(new Event('input'))
    ;(document.body.querySelector('[data-testid="passage-confirmer"]') as HTMLButtonElement).click()
    await flushPromises()
    expect(ecrire).toHaveBeenCalledTimes(1)
    expect(ecrire).toHaveBeenCalledWith('commandes/ouvrirExerciceSuivant', 'POST', { exercice: 'EXE-2027', titre: 'Budget 2028 révisé' })
    expect(w.emitted('ouvert')?.[0]?.[0]).toMatchObject({ suivant: 'EXE-2028', dejaOuvert: false })
  })

  it('la commande porte l\'empreinte de l\'exercice lu (le serveur refuse si N a changé)', async () => {
    const { ecrire } = installer(passage())
    await ouvrir(monter(true, 'abc123'))
    ;(document.body.querySelector('[data-testid="passage-confirmer"]') as HTMLButtonElement).click()
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/ouvrirExerciceSuivant', 'POST', { exercice: 'EXE-2027', empreinte: 'abc123', titre: 'Budget 2028' })
  })

  it('titre vide : pas de commande', async () => {
    const { ecrire } = installer(passage())
    const w = monter()
    await ouvrir(w)
    const titre = document.body.querySelector('[data-testid="passage-titre"]') as HTMLInputElement
    titre.value = '  '
    titre.dispatchEvent(new Event('input'))
    await flushPromises()
    expect((document.body.querySelector('[data-testid="passage-confirmer"]') as HTMLButtonElement).disabled).toBe(true)
    expect(ecrire).not.toHaveBeenCalled()
  })

  it('refus du serveur : le dialogue reste ouvert avec le message, aucune ouverture annoncée', async () => {
    installer(passage(), { code: 'conflit_modification' })
    const w = monter()
    await ouvrir(w)
    ;(document.body.querySelector('[data-testid="passage-confirmer"]') as HTMLButtonElement).click()
    await flushPromises()
    expect(document.body.querySelector('[role="alert"]')).not.toBeNull()
    expect(w.emitted('ouvert')).toBeUndefined()
  })

  it('deja_ouvert et suivant_existant : un message, pas de bouton de confirmation', async () => {
    installer(passage({ etat: 'deja_ouvert' }))
    const a = monter()
    await ouvrir(a)
    expect(document.body.querySelector('[data-testid="passage-deja-ouvert"]')).not.toBeNull()
    expect(document.body.querySelector('[data-testid="passage-confirmer"]')).toBeNull()
    a.unmount()
    document.body.innerHTML = ''
    installer(passage({ etat: 'suivant_existant' }))
    const b = monter()
    await ouvrir(b)
    expect(document.body.querySelector('[data-testid="passage-suivant-existant"]')).not.toBeNull()
    expect(document.body.querySelector('[data-testid="passage-confirmer"]')).toBeNull()
  })
})

describe('EnveloppeChargesFixes : run repris', () => {
  const lecture = (reprise: unknown) => ({ ...exercice2027({ capacite: false }), reprise } as never)
  it('exercice ouvert depuis un autre : le détail repliable du run repris, par initiative et par nature', async () => {
    const w = mount(EnveloppeChargesFixes, {
      props: { lecture: lecture({ depuis: 'EXE-2027', runExistantReconduit: 2_600_000, runBascule: [{ initiative: 'INI-009', titre: 'Plateforme data', nature: 'hebergement', annuel: 120_000 }] }), modifiable: true }, global,
    })
    const bascule = w.get('[data-testid="reprise"] button.bascule')
    expect(net(bascule.text())).toBe('Repris de EXE-2027 : reconduit 2 600, basculé 120')
    expect(w.find('[data-testid="reprise"] ul').exists()).toBe(false)
    await bascule.trigger('click')
    expect(net(w.get('[data-testid="reprise"] ul').text())).toContain('INI-009 Plateforme data · hébergement : 120')
  })
  it('exercice créé à la main : aucun bloc de reprise', () => {
    expect(mount(EnveloppeChargesFixes, { props: { lecture: lecture(null), modifiable: true }, global }).find('[data-testid="reprise"]').exists()).toBe(false)
  })
})
