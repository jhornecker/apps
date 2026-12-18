import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, nextTick, reactive, ref } from 'vue'
import CarteValeur from '~/components/fiches/CarteValeur.vue'
import AxesValeur from '~/components/valeur/AxesValeur.vue'
import CalculValeur from '~/components/valeur/CalculValeur.vue'
import OngletValeur from '~/components/valeur/OngletValeur.vue'
import CarteRevue from '~/components/validation/CarteRevue.vue'
import type { RevueApi } from '~/api/revues.types'
import { revueB } from './revues-fixtures'
import { creerI18n } from '~/i18n/options'
import type { TypeObjet } from '~/composables/useI18nStatut'
import type { FicheVue } from '~/utils/fiches/types'
import { ongletAncienInitiative, ongletDeUrl, ongletsFiche, propsOngletValeur } from '~/utils/fiches/onglets'
import { useOngletUrl } from '~/composables/useOngletUrl'
import { basculerNature, brouillonValeurDe, corpsNoterValeur, parametresApercuValeur, type InitiativeValeur } from '~/utils/valeur'
import * as F from './valeur-fixtures'

// UX-E08-F03 (onglet Valeur) et F02 (ligne « Valeur déclarée » de la porte B) : affichage tel que rendu par le serveur, écriture par `noterValeur`.
const socle = Object.fromEntries(Object.entries(import.meta.glob<{ default: object }>('../../app/components/socle/*.vue', { eager: true })).map(([c, m]) => [c.split('/').pop()?.replace('.vue', '') ?? c, m.default]))
const NuxtLink = defineComponent({
  props: { to: { type: [String, Object], default: '#' } },
  setup: (p, { slots }) => () => h('a', { href: typeof p.to === 'string' ? p.to : `?${new URLSearchParams((p.to as { query?: Record<string, string> }).query ?? {}).toString()}` }, slots['default']?.()),
})
const global = () => ({ plugins: [creerI18n()], components: { ...socle, NuxtLink } })
const ecrire = vi.fn<(...args: unknown[]) => Promise<object>>(async () => ({}))
const initiative = F.initiative as InitiativeValeur
const props = { id: 'INI-001', titre: 'Portail self-service distributeurs', portefeuille: 'dig', initiative }

beforeEach(() => {
  ecrire.mockReset()
  ecrire.mockImplementation(async () => ({}))
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('useApi', () => ({ lire: async () => ({}), ecrire }))
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('useFormat', () => ({ date: (iso: string) => iso.split('-').reverse().join('/') }))
  vi.stubGlobal('useChat', () => ({ preparer: vi.fn() }))
  vi.stubGlobal('useParametrage', () => ({ charger: async () => undefined, libelle: (c: string) => (c === 'dig' ? 'Digital' : c) }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
const api = (lire: (c: string) => Promise<unknown>) => {
  const espion = vi.fn(lire)
  vi.stubGlobal('useApi', () => ({ lire: espion, ecrire }))
  return espion
}
const bouton = (w: ReturnType<typeof mount>, libelle: string) => w.findAll('button').find((b) => b.text() === libelle)
const note = (w: ReturnType<typeof mount>, aria: string) => w.find(`button[aria-label="${aria}"]`)

describe('utilitaires de la valeur', () => {
  it('brouillon lu de la fiche, paramètres de l’aperçu, corps de noterValeur (vide = effacée)', () => {
    const b = brouillonValeurDe(initiative)
    expect(b.notes).toEqual({ valeurMetier: 4, urgence: 3, reductionRisque: 2, effetLevier: 5 })
    expect(b.taille).toBe(3)
    expect(parametresApercuValeur({ ...b, notes: { ...b.notes, reductionRisque: null } })).toBe('valeurMetier=4&urgence=3&reductionRisque=&effetLevier=5&taille=3')
    expect(parametresApercuValeur({ ...b, taille: null })).toBe('valeurMetier=4&urgence=3&reductionRisque=2&effetLevier=5&taille=')
    expect(corpsNoterValeur('INI-001', { ...b, taille: 8 })).toMatchObject({ taille: 8 })
    expect(corpsNoterValeur('INI-001', { ...b, taille: null })).toMatchObject({ taille: null })
    expect(corpsNoterValeur('INI-001', { ...b, valeurAttendue: '  ' })).toMatchObject({ id: 'INI-001', valeurMetier: 4, nature: ['cout_evite', 'qualitatif'], valeurAttendue: null })
    expect(basculerNature(['qualitatif'], 'gain_financier')).toEqual(['gain_financier', 'qualitatif'])
    expect(basculerNature(['qualitatif'], 'qualitatif')).toEqual([])
    expect(brouillonValeurDe({})).toEqual({ notes: { valeurMetier: null, urgence: null, reductionRisque: null, effetLevier: null }, taille: null, nature: [], valeurAttendue: '' })
  })
  it('l’onglet Valeur est propre à l’initiative et s’ouvre par l’URL', () => {
    const fiche = (type: TypeObjet): FicheVue => ({
      statutsAtteignables: [], id: 'X', type, titre: 'X', statut: 'x', bandeau: [], attributs: [], corps: null,
      sections: [], citePar: [], commentaires: [], piecesJointes: [], brut: { id: 'X', type, titre: 'X', statut: 'x' }, modifiable: [], empreinte: null, hierarchie: null,
    })
    const cles = (type: TypeObjet) => ongletsFiche(fiche(type), (c) => c, false).map((o) => o.cle)
    expect(cles('initiative')).toEqual(['synthese', 'realisation', 'planning-budget', 'gouvernance', 'architecture', 'qualification-valeur', 'echanges'])
    expect(cles('application')).not.toContain('valeur')
    expect(ongletDeUrl('valeur')).toBe('valeur')
    expect(ongletAncienInitiative('valeur')).toBe('qualification-valeur')
    expect(propsOngletValeur({ ...fiche('initiative'), brut: { ...fiche('initiative').brut, portefeuille: 'dig' } })).toMatchObject({ id: 'X', titre: 'X', portefeuille: 'dig' })
  })
  it('useOngletUrl : suit `?onglet=` ; un choix de la main change l’URL (retour arrière) ; la synthèse est sans paramètre ; un onglet absent de l’objet ouvre la synthèse ; les anciens liens sont redirigés', async () => {
    const route = reactive<{ params: { id: string }; query: Record<string, string | undefined> }>({ params: { id: 'INI-001' }, query: { onglet: 'valeur' } })
    const naviguer = vi.fn(async (cible: { query: Record<string, string | undefined> }) => { route.query = cible.query })
    vi.stubGlobal('useRoute', () => route)
    vi.stubGlobal('navigateTo', naviguer)
    const valides = ref<readonly string[]>(['synthese', 'valeur', 'lots', 'budget'])
    const onglet = useOngletUrl(computed(() => route.params.id), valides)
    expect(onglet.value).toBe('valeur')
    onglet.value = 'lots'
    await nextTick()
    expect(naviguer).toHaveBeenLastCalledWith({ query: { onglet: 'lots' } })
    onglet.value = 'synthese'
    expect(naviguer).toHaveBeenLastCalledWith({ query: { onglet: undefined } })
    route.query = { onglet: 'planning' }
    expect(onglet.value).toBe('synthese')
    route.query = { onglet: 'notation' }
    await nextTick()
    expect(naviguer).toHaveBeenLastCalledWith({ query: { onglet: 'adequation-fonctionnelle' } }, { replace: true })
    route.query = {}
    route.params.id = 'INI-002'
    await nextTick()
    expect(onglet.value).toBe('synthese')
  })
})

describe('axes de valeur', () => {
  it('note choisie pressée, choisir et effacer émettent la note ; hors droit, boutons désactivés', async () => {
    const w = mount(AxesValeur, { props: { notes: F.apercu.niveau.notes, taille: 3, modifiable: true }, global: global() })
    expect(note(w, 'Urgence 3 sur 5').attributes('aria-pressed')).toBe('true')
    expect(note(w, 'Urgence 4 sur 5').attributes('aria-pressed')).toBe('false')
    await note(w, 'Urgence 5 sur 5').trigger('click')
    await note(w, 'Effacer Réduction de risque').trigger('click')
    expect(w.emitted('noter')).toEqual([['urgence', 5], ['reductionRisque', null]])
    const l = mount(AxesValeur, { props: { notes: F.apercu.niveau.notes, taille: 3, modifiable: false }, global: global() })
    expect(l.findAll('button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
  })
})

describe('taille WSJF', () => {
  it('boutons 1, 2, 3, 5, 8 et effacer : la taille choisie est pressée, choisir et effacer émettent la taille', async () => {
    const w = mount(AxesValeur, { props: { notes: F.apercu.niveau.notes, taille: 3, modifiable: true }, global: global() })
    const groupe = w.find('[role="group"][aria-labelledby="axe-taille"]')
    expect(groupe.findAll('button').map((b) => b.text())).toEqual(['1', '2', '3', '5', '8', 'effacer'])
    expect(note(w, 'Taille 3').attributes('aria-pressed')).toBe('true')
    expect(note(w, 'Taille 5').attributes('aria-pressed')).toBe('false')
    expect(w.find('button[aria-label="Taille 4"]').exists()).toBe(false)
    await note(w, 'Taille 8').trigger('click')
    await note(w, 'Effacer la taille').trigger('click')
    expect(w.emitted('taille')).toEqual([[8], [null]])
    const l = mount(AxesValeur, { props: { notes: F.apercu.niveau.notes, taille: 3, modifiable: false }, global: global() })
    await note(l, 'Taille 8').trigger('click')
    expect(l.emitted('taille')).toBeUndefined()
    expect(l.find('[aria-labelledby="axe-taille"]').findAll('button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
  })
  it('le score de priorité s\'écrit en clair, dans la carte Calculé et dans l\'aide de la taille', () => {
    const w = mount(CalculValeur, { props: { apercu: F.apercu, taille: 3 }, global: global() })
    expect(w.findAll('dt').map((d) => d.text())).toEqual(['Valeur (moyenne des notes saisies)', 'Coût du retard (valeur métier + urgence + risque)', 'Effort relatif', 'Score de priorité proposé'])
    expect(w.find('.renvoi').exists()).toBe(false)
    const a = mount(AxesValeur, { props: { notes: F.apercu.niveau.notes, taille: 3, modifiable: true }, global: global() })
    expect(a.text()).toContain('dans le score de priorité.')
  })
})

describe('carte Calculé', () => {
  it('affiche l’aperçu tel quel ; « — » pour une valeur nulle ; notes partielles', () => {
    const w = mount(CalculValeur, { props: { apercu: F.apercu, taille: 3 }, global: global() })
    expect(w.findAll('dd').map((d) => d.text())).toEqual(['3,5 / 5', '9', '3', '3'])
    expect(w.text()).toContain('Les quatre notes sont saisies.')
    const p = mount(CalculValeur, { props: { apercu: F.apercuModifie, taille: null }, global: global() })
    expect(p.findAll('dd').map((d) => d.text())).toEqual(['4,7 / 5', '—', '—', '—'])
    expect(p.text()).toContain('3 notes sur 4 : la moyenne porte sur les notes saisies.')
  })
  it('valeur toujours au dixième : « 3,0 / 5 », jamais « 3 / 5 » (décision du 7 décembre 2026)', () => {
    const w = mount(CalculValeur, { props: { apercu: { ...F.apercu, niveau: { ...F.apercu.niveau, valeur: 3 } }, taille: 3 }, global: global() })
    expect(w.findAll('dd')[0]?.text()).toBe('3,0 / 5')
  })
})

describe('onglet Valeur : lecture et écriture', () => {
  it('aperçu à l’ouverture ; changer une note relance l’aperçu (dernier gagnant), puis Enregistrer envoie noterValeur et relit la fiche', async () => {
    vi.useFakeTimers()
    const lire = api(async (c) => (c.includes('urgence=5') ? F.apercuModifie : F.apercu))
    const w = mount(OngletValeur, { props, global: global() })
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('objets/INI-001/valeur/apercu?valeurMetier=4&urgence=3&reductionRisque=2&effetLevier=5&taille=3')
    expect(w.find('dd.fort').text()).toBe('3,5 / 5')
    expect(bouton(w, 'Enregistrer')?.attributes('disabled')).toBeDefined()
    await note(w, 'Urgence 5 sur 5').trigger('click')
    await note(w, 'Effacer Réduction de risque').trigger('click')
    // Aperçu programmé : le bouton attend.
    expect(bouton(w, 'Enregistrer')?.attributes('disabled')).toBeDefined()
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
    expect(lire).toHaveBeenCalledTimes(2)
    expect(w.find('dd.fort').text()).toBe('4,7 / 5')
    await bouton(w, 'Enregistrer')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/noterValeur', 'POST', {
      id: 'INI-001', valeurMetier: 4, urgence: 5, reductionRisque: null, effetLevier: 5, taille: 3, nature: ['cout_evite', 'qualitatif'], valeurAttendue: F.initiative['valeur'] !== undefined ? (F.initiative['valeur'] as { valeurAttendue: string }).valeurAttendue : null,
    })
    expect(w.emitted('change')).toHaveLength(1)
  })
  it('changer la taille relance l\'aperçu avec la taille, puis Enregistrer l\'envoie ; effacer la taille l\'envoie à null', async () => {
    vi.useFakeTimers()
    const lire = api(async () => F.apercu)
    const w = mount(OngletValeur, { props, global: global() })
    await flushPromises()
    await note(w, 'Taille 8').trigger('click')
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('objets/INI-001/valeur/apercu?valeurMetier=4&urgence=3&reductionRisque=2&effetLevier=5&taille=8')
    await bouton(w, 'Enregistrer')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/noterValeur', 'POST', expect.objectContaining({ id: 'INI-001', taille: 8 }))
    await note(w, 'Effacer la taille').trigger('click')
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('objets/INI-001/valeur/apercu?valeurMetier=4&urgence=3&reductionRisque=2&effetLevier=5&taille=')
    await bouton(w, 'Enregistrer')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/noterValeur', 'POST', expect.objectContaining({ taille: null }))
  })
  it('un refus du serveur est affiché, la fiche est relue quand même', async () => {
    api(async () => F.apercu)
    ecrire.mockRejectedValue({ data: { erreur: { code: 'acces_refuse' } } })
    const w = mount(OngletValeur, { props, global: global() })
    await flushPromises()
    await w.find('#valeur-attendue').setValue('Nouvelle valeur')
    await bouton(w, 'Enregistrer')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledTimes(1)
    expect(w.find('.actions .erreur').exists()).toBe(true)
    expect(w.text()).not.toContain('Valeur enregistrée.')
    expect(w.emitted('change')).toHaveLength(1)
  })
  it('après un refus, la relecture de la fiche affiche l’état du serveur, pas le brouillon refusé (audit m8)', async () => {
    api(async () => F.apercu)
    ecrire.mockRejectedValue({ data: { erreur: { code: 'acces_refuse' } } })
    const w = mount(OngletValeur, { props, global: global() })
    await flushPromises()
    await w.find('#valeur-attendue').setValue('Brouillon refusé')
    await bouton(w, 'Enregistrer')?.trigger('click')
    await flushPromises()
    expect(w.emitted('change')).toHaveLength(1)
    // Le parent relit la fiche (`change`) : le serveur rend un état qui a pu bouger entre-temps (urgence 2, autre valeur attendue).
    const relue = { ...initiative, wsjf: { ...initiative.wsjf, urgence: 2 }, valeur: { ...initiative.valeur, valeurAttendue: 'État du serveur' } }
    await w.setProps({ initiative: relue })
    await flushPromises()
    expect((w.find('#valeur-attendue').element as HTMLTextAreaElement).value).toBe('État du serveur')
    expect(note(w, 'Urgence 2 sur 5').attributes('aria-pressed')).toBe('true')
    expect(note(w, 'Urgence 3 sur 5').attributes('aria-pressed')).toBe('false')
    expect(bouton(w, 'Enregistrer')?.attributes('disabled')).toBeDefined()
  })
  it('Annuler revient à l’état lu', async () => {
    api(async () => F.apercu)
    const w = mount(OngletValeur, { props, global: global() })
    await flushPromises()
    await w.find('#valeur-attendue').setValue('Autre')
    expect(bouton(w, 'Annuler')?.attributes('disabled')).toBeUndefined()
    await bouton(w, 'Annuler')?.trigger('click')
    await flushPromises()
    expect((w.find('#valeur-attendue').element as HTMLTextAreaElement).value).toContain('Image : un seul accès')
    expect(bouton(w, 'Annuler')?.attributes('disabled')).toBeDefined()
  })
  it('hors droit d’écrire (annoncé par l’aperçu) : lecture seule, aucun bouton d’écriture', async () => {
    api(async () => F.apercuLecteur)
    const w = mount(OngletValeur, { props, global: global() })
    await flushPromises()
    expect(bouton(w, 'Enregistrer')).toBeUndefined()
    expect(w.find('.lecture').exists()).toBe(true)
    expect(note(w, 'Urgence 3 sur 5').attributes('disabled')).toBeDefined()
    expect(ecrire).not.toHaveBeenCalled()
  })
})

describe('synthèse de la fiche : carte Valeur', () => {
  it('niveau lu de l’aperçu et lien « Noter → » vers l’onglet Valeur', async () => {
    api(async () => F.apercu)
    const w = mount(CarteValeur, { props: { id: 'INI-001', valeur: undefined, version: 'v1' }, global: global() })
    await flushPromises()
    expect(w.text()).toContain('3,5 / 5 (4 notes sur 4)')
    expect(w.find('a[href="?onglet=valeur"]').text()).toBe('Noter →')
  })
  it('niveau entier affiché au dixième : « 3,0 / 5 »', async () => {
    api(async () => ({ ...F.apercu, niveau: { ...F.apercu.niveau, valeur: 3 } }))
    const w = mount(CarteValeur, { props: { id: 'INI-001', valeur: undefined, version: 'v1' }, global: global() })
    await flushPromises()
    expect(w.text()).toContain('3,0 / 5 (4 notes sur 4)')
  })
  it('aperçu en échec : « Niveau indisponible », jamais « Aucune note » (audit m5)', async () => {
    api(async () => { throw { statusCode: 500 } })
    const w = mount(CarteValeur, { props: { id: 'INI-001', valeur: undefined, version: 'v1' }, global: global() })
    await flushPromises()
    expect(w.text()).toContain('Niveau indisponible')
    expect(w.text()).not.toContain('Aucune note')
  })
})

// Les attendus de la porte B viennent du serveur (`lireRevues`) : on reprend les codes et statuts des fixtures générées pour en faire une revue.
// Le recueil explicite de la porte B n'a plus la ligne « Valeur déclarée » par défaut : un client qui la garde dans son paramétrage la retrouve (son détail est conservé).
const revueDePorte = (porte: typeof F.revueB): RevueApi => revueB({
  attendus: [...(porte['attendus'] as { code: string; statut: 'fourni' | 'partiel' | 'non_demarre' }[]), ...((porte['attendus'] as { code: string }[]).some((a) => a.code === 'valeur_declaree') ? [] : [{ code: 'valeur_declaree', statut: 'non_demarre' as const }])].map((a) => ({ code: a.code, statut: a.statut, auto: false, force: false, note: null, indication: null, forcer: null })),
})
const monterCarte = (revue: RevueApi, valeurDeclaree: typeof F.valeurDeclaree) => mount(CarteRevue, { props: { revue, occupe: false, lots: [], budgetVisible: true, valeurDeclaree }, global: global() })

describe('porte B : ligne « Valeur déclarée » (RG-VPB-05)', () => {
  const monter = (valeurDeclaree: typeof F.valeurDeclaree) => monterCarte(revueDePorte(F.revueB), valeurDeclaree)
  it('détail rendu par le serveur et lien « Compléter » vers l’onglet Valeur ; aucune liste de statut (attendu calculé)', () => {
    const w = monter(F.valeurDeclaree)
    expect(w.text()).toContain('3,5 / 5 · 4 notes sur 4 · valeur attendue décrite')
    expect(w.find('a.completer').attributes('href')).toBe('?preparer=b&etape=valeur_declaree')
    const ligne = w.findAll('li').find((l) => l.text().includes('Valeur déclarée'))
    expect(ligne?.find('select').exists()).toBe(false)
  })
  it('sans note : « Aucune note » ; la ligne dit que la valeur est requise pour franchir la porte B (RG-VPB-06)', () => {
    const w = monter(F.valeurDeclareeVide)
    expect(w.text()).toContain('Aucune note')
    expect(w.text()).toContain('Requise pour franchir la porte B')
  })
  it('valeur toujours au dixième : « 3,0 / 5 » ; valeur attendue absente : conseillée, sans effet sur le statut', () => {
    const w = monter({ valeur: 3, comptees: 4, total: 4, decrite: false })
    expect(w.text()).toContain('3,0 / 5 · 4 notes sur 4 · valeur attendue non décrite (conseillée)')
  })
})

describe('porte B : « on n’engage pas sans valeur » (RG-VPB-06)', () => {
  it('le serveur refuse « go » sans valeur déclarée : l\'issue est grisée avec sa raison, les autres restent permises', async () => {
    const refuse = { permis: false, raison: 'valeur_non_declaree' as const }
    // Porte B : les issues se rendent dans le dossier de décision ; le menu « Proposer la décision » reste sur les autres portes.
    const revue = revueB({ type: 'intermediaire', gestes: { ...revueB().gestes, issuesProposables: [{ issue: 'go', geste: refuse }, { issue: 'go_reserves', geste: refuse }, { issue: 'ajourne', geste: { permis: true, raison: null } }, { issue: 'no_go', geste: { permis: true, raison: null } }] } })
    const w = monterCarte(revue, F.valeurDeclareeVide)
    await w.find('.proposer > button').trigger('click')
    const items = w.findAll('.proposer [role="menuitem"]')
    const go = items.find((i) => i.text().startsWith('Go') && !i.text().startsWith('Go avec'))
    expect(go?.attributes('aria-disabled')).toBe('true')
    expect(go?.attributes('data-raison')).toBe('valeur_non_declaree')
    await go?.trigger('click')
    expect(w.emitted('proposer')).toBeUndefined()
    await items.find((i) => i.text() === 'Ajourné')?.trigger('click')
    expect(w.emitted('proposer')).toEqual([['ajourne', null, null]])
  })
  it('valeur déclarée : go permis', async () => {
    const w = monterCarte(revueB({ type: 'intermediaire' }), F.valeurDeclaree)
    await w.find('.proposer > button').trigger('click')
    await w.findAll('.proposer [role="menuitem"]').find((i) => i.text() === 'Go')?.trigger('click')
    expect(w.emitted('proposer')).toEqual([['go', null, null]])
  })
})
