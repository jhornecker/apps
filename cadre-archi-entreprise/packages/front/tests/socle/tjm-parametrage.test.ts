import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CapaciteInterne from '~/components/budget/CapaciteInterne.vue'
import CarteTjmGlobal from '~/components/parametrage/CarteTjmGlobal.vue'
import FenetreEquipe from '~/components/parametrage/FenetreEquipe.vue'
import FenetrePortefeuille from '~/components/parametrage/FenetrePortefeuille.vue'
import Carte from '~/components/socle/Carte.vue'
import { creerI18n } from '~/i18n/options'
import { equipesArchitecte } from './equipes-fixtures'
import { exercice2027 } from './budget-fixtures'
import { lectureTjm, refusServeur } from './tjm-fixtures'
import type { LectureTjmApi } from '~/utils/tjm'
import type { PortefeuilleApi } from '~/utils/parametrage'

const i18n = creerI18n()
const NuxtLink = { props: ['to'], template: '<a class="lien"><slot /></a>' }
const global = { plugins: [i18n], components: { Carte }, stubs: { NuxtLink } }
const net = (t: string): string => t.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()

/** Faux transport : `lire('daily-rates')` rend la lecture des TJM ; les écritures sont enregistrées (commande, corps) ; `refus` fait échouer une commande. */
const installer = (lecture: LectureTjmApi = lectureTjm(), refus: Record<string, Error> = {}) => {
  const lire = vi.fn(async (chemin: string): Promise<unknown> => (chemin === 'daily-rates' ? lecture : undefined))
  const ecrire = vi.fn(async (chemin: string, _methode: string, corps: unknown): Promise<unknown> => {
    const refusee = refus[chemin]
    if (refusee !== undefined) throw refusee
    if (chemin === 'commandes/creerEquipe') return { code: 'equipe_donnees' }
    if (chemin === 'commandes/creerPortefeuille' || chemin === 'commandes/modifierPortefeuille') return corps
    return corps
  })
  vi.stubGlobal('useApi', () => ({ lire, ecrire }))
  return { lire, ecrire }
}
const tjmEcrits = (ecrire: ReturnType<typeof installer>['ecrire']) => ecrire.mock.calls.filter((c) => String(c[0]).includes('Tjm')).map((c) => [c[0], c[2]])

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.show = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})
afterEach(() => { document.body.innerHTML = ''; vi.unstubAllGlobals() })

describe('CarteTjmGlobal (Paramétrage › Général)', () => {
  const monter = async () => {
    const w = mount(CarteTjmGlobal, { global, attachTo: document.body })
    await flushPromises()
    return w
  }

  it('affiche les valeurs globales et le nombre de surcharges lus du serveur, avec les liens directs', async () => {
    const { lire } = installer()
    const w = await monter()
    expect(lire).toHaveBeenCalledWith('daily-rates')
    expect((w.get('[data-testid="tjm-interne"]').element as HTMLInputElement).value).toBe('520')
    expect((w.get('[data-testid="tjm-externe"]').element as HTMLInputElement).value).toBe('680')
    expect(w.get('[data-testid="lien-portefeuilles"]').text()).toBe('2 portefeuille(s) ›')
    expect(w.get('[data-testid="lien-equipes"]').text()).toBe('2 équipe(s) ›')
  })

  it('une lecture du serveur qui échoue est annoncée (pas de page muette) et n\'offre aucune saisie', async () => {
    const lire = vi.fn(async (): Promise<unknown> => { throw new Error('indisponible') })
    vi.stubGlobal('useApi', () => ({ lire, ecrire: vi.fn() }))
    const w = await monter()
    expect(w.get('[role="alert"]').text()).toContain('Les TJM n\'ont pas pu être lus')
    expect(w.find('[data-testid="tjm-enregistrer"]').exists()).toBe(false)
  })

  it('chaque champ est décrit par son unité et son origine (aria-describedby)', async () => {
    installer()
    const w = mount(FenetreEquipe, { props: { portefeuilles: [{ code: 'digital', libelle: 'Digital' }] }, global, attachTo: document.body })
    await flushPromises()
    const champ = w.get('#eq-tjm-interne')
    const ids = (champ.attributes('aria-describedby') ?? '').split(' ')
    expect(ids).toEqual(['eq-tjm-interne-unite', 'eq-tjm-interne-origine'])
    for (const id of ids) expect(document.getElementById(id)).not.toBeNull()
    const carte = await monter()
    expect(carte.get('[data-testid="tjm-interne"]').attributes('aria-describedby')).toBe('tjm-global-interne-unite')
  })

  it('enregistre les deux valeurs par la commande du serveur, puis relit', async () => {
    const { ecrire, lire } = installer()
    const w = await monter()
    await w.get('[data-testid="tjm-interne"]').setValue('530')
    await w.get('[data-testid="tjm-enregistrer"]').trigger('click')
    await flushPromises()
    expect(tjmEcrits(ecrire)).toEqual([['commandes/definirTjmGlobal', { interne: 530, externe: 680 }]])
    expect(w.get('[role="status"]').text()).toBe('Enregistré.')
    expect(lire).toHaveBeenCalledTimes(2)
  })

  it('un externe jamais saisi reste omis : seul l\'interne est envoyé', async () => {
    const { ecrire } = installer(lectureTjm({ global: { interne: 520, externe: null }, globalResolu: { interne: { valeur: 520, origine: 'global' }, externe: null } }))
    const w = await monter()
    expect((w.get('[data-testid="tjm-externe"]').element as HTMLInputElement).value).toBe('')
    await w.get('[data-testid="tjm-enregistrer"]').trigger('click')
    await flushPromises()
    expect(tjmEcrits(ecrire)).toEqual([['commandes/definirTjmGlobal', { interne: 520 }]])
  })

  it('une saisie invalide est refusée sans appel ; une valeur saisie ne se vide pas', async () => {
    const { ecrire } = installer()
    const w = await monter()
    await w.get('[data-testid="tjm-interne"]').setValue('abc')
    await w.get('[data-testid="tjm-enregistrer"]').trigger('click')
    expect(w.get('[role="alert"]').text()).toContain('1 à 99 999')
    await w.get('[data-testid="tjm-interne"]').setValue('0')
    await w.get('[data-testid="tjm-enregistrer"]').trigger('click')
    await w.get('[data-testid="tjm-interne"]').setValue('520')
    await w.get('[data-testid="tjm-externe"]').setValue('')
    await w.get('[data-testid="tjm-enregistrer"]').trigger('click')
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(tjmEcrits(ecrire)).toEqual([])
  })

  it('le refus du serveur est affiché en français, jamais son code', async () => {
    installer(lectureTjm(), { 'commandes/definirTjmGlobal': refusServeur({ code: 'validation', detail: 'valeur_invalide' }) })
    const w = await monter()
    await w.get('[data-testid="tjm-enregistrer"]').trigger('click')
    await flushPromises()
    expect(w.get('[role="alert"]').text()).toBe('Cette valeur ne correspond pas au champ choisi.')
    expect(w.find('[role="status"]').exists()).toBe(false)
  })

  it('sans le droit annoncé par le serveur, les champs sont en lecture seule et il n\'y a pas de bouton', async () => {
    installer(lectureTjm({ modifiable: false }))
    const w = await monter()
    expect(w.find('[data-testid="tjm-enregistrer"]').exists()).toBe(false)
    expect(w.get('[data-testid="tjm-interne"]').attributes('readonly')).toBeDefined()
  })
})

describe('FenetrePortefeuille : TJM du portefeuille', () => {
  const digital = { code: 'digital', libelle: 'Digital', proprietaire: null, instance: null, plafondP1: 5, tjmInterne: 560, tjmExterne: null } as PortefeuilleApi
  const monter = async (portefeuille?: PortefeuilleApi) => {
    const w = mount(FenetrePortefeuille, { props: { portefeuille }, global, attachTo: document.body })
    await flushPromises()
    return w
  }
  const valider = async (w: Awaited<ReturnType<typeof monter>>) => {
    await w.get('form').trigger('submit')
    await flushPromises()
  }

  it('affiche la valeur propre, et en gris l\'héritée du global avec son origine', async () => {
    installer()
    const w = await monter(digital)
    const interne = w.get('#ptf-tjm-interne')
    const externe = w.get('#ptf-tjm-externe')
    expect((interne.element as HTMLInputElement).value).toBe('560')
    expect((externe.element as HTMLInputElement).value).toBe('')
    expect(externe.attributes('placeholder')).toBe('680')
    const origines = w.findAll('.origine').map((o) => o.text())
    expect(origines).toEqual(['valeur propre', 'hérité · global'])
    expect(w.text()).toContain('Équipes de ce portefeuille avec un TJM propre :')
    expect(w.findAll('.aide a').map((a) => a.text())).toContain('portail')
    expect(w.findAll('.aide a').map((a) => a.text())).not.toContain('comptabilite')
  })

  it('saisie : la modification part, puis le TJM propre par sa commande avec le code du portefeuille', async () => {
    const { ecrire } = installer()
    const w = await monter(digital)
    await w.get('#ptf-tjm-interne').setValue('570')
    await w.get('#ptf-tjm-externe').setValue('700')
    await valider(w)
    expect(ecrire.mock.calls.map((c) => c[0])).toEqual(['commandes/modifierPortefeuille', 'commandes/definirTjmPortefeuille'])
    expect(tjmEcrits(ecrire)).toEqual([['commandes/definirTjmPortefeuille', { code: 'digital', interne: 570, externe: 700 }]])
    expect(w.emitted('fait')?.[0]).toEqual([{ libelle: 'Digital', modifie: true }])
  })

  it('champ vidé = hérite : la valeur propre part à null', async () => {
    const { ecrire } = installer()
    const w = await monter(digital)
    await w.get('#ptf-tjm-interne').setValue('')
    await valider(w)
    expect(tjmEcrits(ecrire)).toEqual([['commandes/definirTjmPortefeuille', { code: 'digital', interne: null, externe: null }]])
  })

  it('rien de changé : aucune commande de TJM', async () => {
    const { ecrire } = installer()
    const w = await monter(digital)
    await valider(w)
    expect(tjmEcrits(ecrire)).toEqual([])
    expect(w.emitted('fait')).toHaveLength(1)
  })

  it('création : le code saisi reçoit son TJM ; vide, aucune commande de TJM', async () => {
    const { ecrire } = installer()
    const w = await monter()
    await w.get('#ptf-code').setValue('rh')
    await w.get('#ptf-libelle').setValue('Ressources humaines')
    await w.get('#ptf-tjm-externe').setValue('600')
    await valider(w)
    expect(ecrire.mock.calls.map((c) => c[0])).toEqual(['commandes/creerPortefeuille', 'commandes/definirTjmPortefeuille'])
    expect(tjmEcrits(ecrire)).toEqual([['commandes/definirTjmPortefeuille', { code: 'rh', interne: null, externe: 600 }]])
  })

  it('un TJM refusé par le serveur est affiché ; le nouvel envoi ne recrée pas le portefeuille', async () => {
    const refus: Record<string, Error> = { 'commandes/definirTjmPortefeuille': refusServeur({ code: 'validation', detail: 'valeur_invalide' }) }
    const { ecrire } = installer(lectureTjm(), refus)
    const w = await monter()
    await w.get('#ptf-code').setValue('rh')
    await w.get('#ptf-libelle').setValue('Ressources humaines')
    await w.get('#ptf-tjm-interne').setValue('600')
    await valider(w)
    expect(w.get('[role="alert"]').text()).toBe('Cette valeur ne correspond pas au champ choisi.')
    expect(w.emitted('fait')).toBeUndefined()
    delete refus['commandes/definirTjmPortefeuille']
    await valider(w)
    expect(ecrire.mock.calls.map((c) => c[0])).toEqual(['commandes/creerPortefeuille', 'commandes/definirTjmPortefeuille', 'commandes/modifierPortefeuille', 'commandes/definirTjmPortefeuille'])
    expect(w.emitted('fait')).toHaveLength(1)
  })

  it('un TJM mal saisi est refusé avant tout envoi', async () => {
    const { ecrire } = installer()
    const w = await monter(digital)
    await w.get('#ptf-tjm-interne').setValue('12,5')
    await valider(w)
    expect(ecrire).not.toHaveBeenCalled()
    expect(w.get('[role="alert"]').text()).toContain('1 à 99 999')
  })

  it('sans le droit annoncé par le serveur, le bloc TJM n\'existe pas et rien n\'est écrit', async () => {
    const { ecrire } = installer(lectureTjm({ modifiable: false }))
    const w = await monter(digital)
    expect(w.find('#ptf-tjm-interne').exists()).toBe(false)
    await valider(w)
    expect(tjmEcrits(ecrire)).toEqual([])
  })
})

describe('FenetreEquipe : TJM de l\'équipe', () => {
  const portail = equipesArchitecte.groupes.flatMap((g) => g.equipes).find((e) => e.code === 'paiement')
  const portefeuilles = [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }]
  const monter = async (props: Record<string, unknown>) => {
    const w = mount(FenetreEquipe, { props: { portefeuilles, ...props }, global, attachTo: document.body })
    await flushPromises()
    return w
  }

  it('l\'héritage suit le portefeuille choisi : portefeuille puis global, avec l\'origine du serveur', async () => {
    installer()
    const w = await monter({})
    await w.get('#eq-portefeuille').setValue('digital')
    expect(w.get('#eq-tjm-interne').attributes('placeholder')).toBe('560')
    expect(w.get('#eq-tjm-externe').attributes('placeholder')).toBe('680')
    expect(w.findAll('.origine').map((o) => o.text())).toEqual(['hérité · portefeuille', 'hérité · global'])
    await w.get('#eq-portefeuille').setValue('finance')
    expect(w.get('#eq-tjm-interne').attributes('placeholder')).toBe('520')
    expect(w.get('#eq-tjm-externe').attributes('placeholder')).toBe('640')
    expect(w.findAll('.origine').map((o) => o.text())).toEqual(['hérité · global', 'hérité · portefeuille'])
    await w.get('#eq-portefeuille').setValue('')
    expect(w.get('#eq-tjm-externe').attributes('placeholder')).toBe('680')
  })

  it('l\'héritage affiché est la valeur `resolu` servie par le serveur, jamais recalculée (portefeuille choisi, ou `globalResolu` sans portefeuille)', async () => {
    const base = lectureTjm()
    const lecture = {
      ...base,
      globalResolu: { interne: { valeur: 111, origine: 'global' as const }, externe: { valeur: 222, origine: 'global' as const } },
      portefeuilles: base.portefeuilles.map((p) => (p.code === 'data' ? { ...p, resolu: { interne: { valeur: 333, origine: 'portefeuille' as const }, externe: { valeur: 444, origine: 'portefeuille' as const } } } : p)),
    }
    installer(lecture)
    const w = await monter({ portefeuilles: [...portefeuilles, { code: 'data', libelle: 'Data' }] })
    expect(w.get('#eq-tjm-interne').attributes('placeholder')).toBe('111')
    expect(w.get('#eq-tjm-externe').attributes('placeholder')).toBe('222')
    await w.get('#eq-portefeuille').setValue('data')
    expect([w.get('#eq-tjm-interne').attributes('placeholder'), w.get('#eq-tjm-externe').attributes('placeholder')]).toEqual(['333', '444'])
    expect(w.findAll('.origine').map((o) => o.text())).toEqual(['hérité · portefeuille', 'hérité · portefeuille'])
  })

  it('un externe global non saisi : rien à hériter, « non renseigné »', async () => {
    installer(lectureTjm({ global: { interne: 520, externe: null }, globalResolu: { interne: { valeur: 520, origine: 'global' }, externe: null } }))
    const w = await monter({})
    expect(w.get('#eq-tjm-externe').attributes('placeholder')).toBe('')
    expect(w.findAll('.origine').map((o) => o.text())[1]).toBe('non renseigné')
  })

  it('création : le serveur crée l\'équipe puis son TJM s\'écrit par le code retourné', async () => {
    const { ecrire } = installer()
    const w = await monter({})
    await w.get('#eq-libelle').setValue('Équipe Données')
    await w.get('#eq-portefeuille').setValue('digital')
    await w.get('#eq-tjm-externe').setValue('615')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(ecrire.mock.calls.map((c) => c[0])).toEqual(['commandes/creerEquipe', 'commandes/definirTjmEquipe'])
    expect(tjmEcrits(ecrire)).toEqual([['commandes/definirTjmEquipe', { code: 'equipe_donnees', interne: null, externe: 615 }]])
    expect(w.emitted('fait')?.[0]).toEqual([{ libelle: 'Équipe Données', modifie: false }])
  })

  it('modification : valeur propre affichée, vidée = hérite (null) ; inchangée = aucune commande de TJM', async () => {
    const equipe = { ...portail, code: 'portail', tjmInterne: null, tjmExterne: 610 } as NonNullable<typeof portail>
    const { ecrire } = installer()
    const w = await monter({ equipe })
    expect((w.get('#eq-tjm-externe').element as HTMLInputElement).value).toBe('610')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(tjmEcrits(ecrire)).toEqual([])
    await w.get('#eq-tjm-externe').setValue('')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(tjmEcrits(ecrire)).toEqual([['commandes/definirTjmEquipe', { code: 'portail', interne: null, externe: null }]])
  })

  it('le refus du serveur est affiché et la fenêtre reste ouverte', async () => {
    installer(lectureTjm(), { 'commandes/definirTjmEquipe': refusServeur({ code: 'non_autorise' }) })
    const w = await monter({})
    await w.get('#eq-libelle').setValue('Équipe Données')
    await w.get('#eq-tjm-interne').setValue('500')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(w.get('[role="alert"]').text()).toBe('Votre rôle ne permet pas cette action.')
    expect(w.emitted('fait')).toBeUndefined()
  })

  it('sans le droit annoncé par le serveur, pas de bloc TJM', async () => {
    installer(lectureTjm({ modifiable: false }))
    const w = await monter({})
    expect(w.find('#eq-tjm-interne').exists()).toBe(false)
  })
})

describe('CapaciteInterne : TJM hérités lus du serveur', () => {
  const monter = (lecture = exercice2027({ capacite: true }), modifiable = true) =>
    mount(CapaciteInterne, { props: { lecture, modifiable, libelle: (c: string) => c }, global })

  it('chaque portefeuille montre ses deux TJM résolus par le serveur, avec l\'origine', () => {
    const w = monter()
    const cellules = (i: number) => w.findAll('tbody tr')[i]?.findAll('td').slice(0, 3).map((td) => net(td.text()))
    expect(cellules(0)).toEqual(['digital', '700 € hérité · global', '820 € hérité · global'])
    expect(cellules(1)).toEqual(['finance', '650 € hérité · portefeuille', '820 € hérité · global'])
    expect(w.get('[data-testid="tjm-herite"]').text()).toContain('TJM hérités du Paramétrage')
    expect(w.findAll('a').map((a) => a.text()).slice(0, 2)).toEqual(['Portefeuille ›', 'Global ›'])
  })

  it('aucun champ de saisie de TJM dans l\'exercice', () => {
    const w = monter()
    expect(w.findAll('td input')).toHaveLength(0)
    expect(w.text()).not.toContain('TJ interne')
  })

  it('un externe global non saisi : cellule vide et « non renseigné »', () => {
    const lecture = exercice2027({ capacite: true })
    const l = { ...lecture, synthese: { ...lecture.synthese, portefeuilles: lecture.synthese.portefeuilles.map((p) => ({ ...p, tjm: { ...p.tjm, externe: null } })) } }
    expect(net(monter(l).get('tbody tr').text())).toContain('non renseigné')
  })

  it('exercice figé par la conversion : la note et le geste « hériter » (architecte, exercice ouvert)', async () => {
    const lecture = { ...exercice2027({ capacite: true }), tjm: { fige: true, raison: 'conversion' as const, le: '2026-12-15T00:00:00.000Z', global: { interne: 700, externe: 820 }, parametrage: { interne: 700, externe: 820 }, peutHeriter: true } }
    const w = monter(lecture)
    expect(w.get('[data-testid="tjm-fige"]').text()).toContain('ne suivent pas le Paramétrage')
    await w.get('[data-testid="tjm-heriter"]').trigger('click')
    // Le geste passe par la confirmation du socle : rien n'est émis avant, et Annuler n'émet rien.
    expect(w.emitted('saisir')).toBeUndefined()
    expect(net(w.get('[data-testid="tjm-heriter-texte"]').text())).toBe('Les j/h et les ETP de cet exercice suivront désormais le Paramétrage : ils changeront chaque fois qu\'un TJM y sera modifié.')
    await w.get('[data-testid="tjm-heriter-annuler"]').trigger('click')
    expect(w.emitted('saisir')).toBeUndefined()
    expect(w.find('[data-testid="tjm-heriter-texte"]').exists()).toBe(false)
    await w.get('[data-testid="tjm-heriter"]').trigger('click')
    await w.get('[data-testid="tjm-heriter-confirmer"]').trigger('click')
    expect(w.emitted('saisir')).toEqual([['heriterTjmExercice', {}]])
    expect(w.find('[data-testid="tjm-heriter-texte"]').exists()).toBe(false)
    expect(monter({ ...lecture, tjm: { ...lecture.tjm, peutHeriter: false } }).find('[data-testid="tjm-heriter"]').exists()).toBe(false)
  })

  it('exercice clos : photo de clôture annoncée, sans geste', () => {
    const lecture = { ...exercice2027({ capacite: true }), tjm: { fige: true, raison: 'cloture' as const, le: '2026-12-15T00:00:00.000Z', global: { interne: 700, externe: 820 }, parametrage: { interne: 700, externe: 820 }, peutHeriter: true } }
    const w = monter(lecture)
    expect(w.get('[data-testid="tjm-fige"]').text()).toContain('figés à la clôture')
    expect(w.find('[data-testid="tjm-heriter"]').exists()).toBe(false)
  })
})
