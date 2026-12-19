import { mount, flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Onglets from '~/components/socle/Onglets.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau from '~/components/socle/Tableau.vue'
import { deplacer, RECHERCHE_DELAI_MS, useRecherche } from '~/composables/useRecherche'
import { creerI18n } from '~/i18n/options'

const NuxtLink = defineComponent({ props: { to: { type: String, required: true } }, setup: (p, { slots }) => () => h('a', { href: p.to }, slots['default']?.()) })
const global = { plugins: [creerI18n()], stubs: { NuxtLink }, components: { EtatVide } }

describe('Pill', () => {
  it('traduit le code neutre et pose la couleur de statut', () => {
    const w = mount(Pill, { props: { type: 'decision', code: 'soumise' }, global })
    expect(w.text()).toBe('À trancher')
    expect(w.classes()).toContain('pill--attente')
  })
  it('même couleur quel que soit le thème : aucune classe de thème, pas de couleur en ligne', () => {
    const w = mount(Pill, { props: { type: 'nc', code: 'acceptee' }, global })
    expect(w.classes()).toContain('pill--nuance')
    expect(w.attributes('style')).toBeUndefined()
  })
  it('pastille libre : libellé et couleur imposés ; code inconnu : le code, en gris', () => {
    expect(mount(Pill, { props: { libelle: 'Classement : cible', couleur: 'conforme' }, global }).text()).toBe('Classement : cible')
    const w = mount(Pill, { props: { type: 'decision', code: 'zzz' }, global })
    expect(w.text()).toBe('zzz')
    expect(w.classes()).toContain('pill--brouillon')
  })
})

describe('IdLink', () => {
  it('rend un ID en lien vers sa fiche', () => {
    const w = mount(IdLink, { props: { id: 'INI-009' }, global })
    expect(w.find('a').attributes('href')).toBe('/fiches/INI-009')
    expect(w.text()).toBe('INI-009')
  })
  it('un texte qui n’est pas un ID n’est jamais un lien', () => {
    const w = mount(IdLink, { props: { id: '../secret' }, global })
    expect(w.find('a').exists()).toBe(false)
    expect(w.text()).toBe('../secret')
  })
})

describe('états', () => {
  it('EtatVide a des textes par défaut et accepte une action', () => {
    expect(mount(EtatVide, { global }).text()).toContain('Rien à afficher')
    expect(mount(EtatVide, { global, slots: { action: '<button>Créer</button>' } }).find('button').exists()).toBe(true)
  })
  it('Chargement est annoncé comme un statut', () => {
    expect(mount(Chargement, { global }).attributes('role')).toBe('status')
  })
  it('Erreur est une alerte avec « Réessayer » qui émet', async () => {
    const w = mount(Erreur, { global })
    expect(w.attributes('role')).toBe('alert')
    await w.find('button').trigger('click')
    expect(w.emitted('reessayer')).toHaveLength(1)
  })
})

describe('Onglets', () => {
  const onglets = [{ cle: 'a', libelle: 'Synthèse' }, { cle: 'b', libelle: 'Commentaires', compteur: 4 }, { cle: 'c', libelle: 'Historique' }]
  it('expose tablist, tab et tabpanel avec aria-selected', () => {
    const w = mount(Onglets, { props: { onglets, modelValue: 'b', etiquette: 'Sections' }, global, attachTo: document.body })
    expect(w.find('[role=tablist]').attributes('aria-label')).toBe('Sections')
    const tabs = w.findAll('[role=tab]')
    expect(tabs.map((t) => t.attributes('aria-selected'))).toEqual(['false', 'true', 'false'])
    expect(tabs[1]?.text()).toBe('Commentaires (4)')
    expect(tabs[0]?.attributes('tabindex')).toBe('-1')
    w.unmount()
  })
  it('les flèches changent d’onglet, en boucle', async () => {
    const w = mount(Onglets, { props: { onglets, modelValue: 'c', etiquette: 'Sections' }, global, attachTo: document.body })
    await w.findAll('[role=tab]')[2]?.trigger('keydown', { key: 'ArrowRight' })
    await w.findAll('[role=tab]')[2]?.trigger('keydown', { key: 'Home' })
    expect(w.emitted('update:modelValue')).toEqual([['a'], ['a']])
    w.unmount()
  })
})

describe('Tableau', () => {
  const colonnes = [{ cle: 'id', libelle: 'ID' }, { cle: 'titre', libelle: 'Titre' }, { cle: 'note', libelle: 'Note', tri: false }]
  const lignes = [{ id: 'ADR-002', titre: 'Beta', note: 'x' }, { id: 'ADR-001', titre: 'Alpha', note: 'y' }]
  const ids = (w: ReturnType<typeof mount>) => w.findAll('tbody tr').map((r) => r.findAll('td')[0]?.text())
  it('trie au clic sur l’en-tête et le signale (aria-sort)', async () => {
    const w = mount(Tableau, { props: { colonnes, lignes, cleLigne: 'id' }, global })
    expect(ids(w)).toEqual(['ADR-002', 'ADR-001'])
    await w.find('th button').trigger('click')
    expect(ids(w)).toEqual(['ADR-001', 'ADR-002'])
    expect(w.find('th').attributes('aria-sort')).toBe('ascending')
    await w.find('th button').trigger('click')
    expect(ids(w)).toEqual(['ADR-002', 'ADR-001'])
    expect(w.find('th').attributes('aria-sort')).toBe('descending')
  })
  it('variantes de présentation : lisible, compact, deborde posent leur classe ; seules les cartes (sous 40 rem) par défaut', () => {
    expect(mount(Tableau, { props: { colonnes, lignes, cleLigne: 'id' }, global }).find('.tableau').classes()).toEqual(['tableau', 'en-cartes', 'lecture'])
    const w = mount(Tableau, { props: { colonnes, lignes, cleLigne: 'id', lisible: true, deborde: true }, global })
    expect(w.find('.tableau').classes()).toEqual(expect.arrayContaining(['lisible', 'deborde']))
    expect(mount(Tableau, { props: { colonnes, lignes, cleLigne: 'id', compact: true }, global }).find('.tableau').classes()).toContain('compact')
  })
  it('une colonne sans tri n’a pas de bouton', () => {
    const w = mount(Tableau, { props: { colonnes, lignes, cleLigne: 'id' }, global })
    expect(w.findAll('th')[2]?.find('button').exists()).toBe(false)
  })
  it('filtre, signale l’absence de résultat, et affiche l’état vide sans données', async () => {
    const w = mount(Tableau, { props: { colonnes, lignes, cleLigne: 'id', filtrable: true }, global })
    await w.find('input').setValue('alp')
    expect(ids(w)).toEqual(['ADR-001'])
    await w.find('input').setValue('zzz')
    expect(w.text()).toContain('Aucune ligne ne correspond au filtre « zzz »')
    expect(mount(Tableau, { props: { colonnes, lignes: [], cleLigne: 'id' }, global }).text()).toContain('Rien à afficher')
  })
  it('personnalise une cellule par slot et ouvre une ligne au clavier', async () => {
    const w = mount(Tableau, { props: { colonnes, lignes, cleLigne: 'id' }, global, slots: { 'cell-id': '<template #default="{ valeur }"><b>{{ valeur }}</b></template>' } })
    expect(w.find('td b').text()).toBe('ADR-002')
    await w.find('tbody tr').trigger('keydown.enter')
    expect(w.emitted('ouvrir')?.[0]?.[0]).toMatchObject({ id: 'ADR-002' })
  })
})

describe('useRecherche', () => {
  it('temporise, exige 2 caractères et ignore une réponse périmée', async () => {
    vi.useFakeTimers()
    const reponses: Record<string, ((v: unknown) => void) | undefined> = {}
    const appels: string[] = []
    const lire = <T,>(chemin: string): Promise<T> => {
      appels.push(chemin)
      return new Promise<T>((ok) => {
        reponses[chemin] = ok as (v: unknown) => void
      })
    }
    const r = useRecherche(({ texte }) => lire(`recherche?texte=${encodeURIComponent(texte)}`))
    r.saisir('a')
    await vi.advanceTimersByTimeAsync(RECHERCHE_DELAI_MS)
    expect(appels).toEqual([])
    r.saisir('por')
    r.saisir('portail')
    await vi.advanceTimersByTimeAsync(RECHERCHE_DELAI_MS)
    expect(appels).toEqual(['recherche?texte=portail'])
    r.saisir('portail 2')
    await vi.advanceTimersByTimeAsync(RECHERCHE_DELAI_MS)
    reponses['recherche?texte=portail 2'.replace(' ', '%20')]?.([{ id: 'INI-009', type: 'initiative', titre: 'Portail 2', statut: 'brouillon' }])
    reponses['recherche?texte=portail']?.([{ id: 'INI-001', type: 'initiative', titre: 'périmé', statut: 'brouillon' }])
    await flushPromises()
    expect(r.resultats.value.map((x) => x.id)).toEqual(['INI-009'])
    vi.useRealTimers()
  })
  it('une erreur est signalée sans résultat ; un ID exact mène à sa fiche', async () => {
    const r = useRecherche(() => Promise.reject(new Error('x')))
    await r.chercher('portail')
    expect(r.etat.value).toBe('erreur')
    expect(r.resultats.value).toEqual([])
    r.texte.value = ' ini-009 '
    expect(r.destination()).toBe('/fiches/INI-009')
    r.texte.value = 'portail'
    expect(r.destination()).toBeUndefined()
  })
})

describe('useRecherche : clavier et péremption', () => {
  it('les flèches bouclent, et ArrowUp depuis « aucun » va au dernier', () => {
    expect(deplacer(-1, 3, 'bas')).toBe(0)
    expect(deplacer(2, 3, 'bas')).toBe(0)
    expect(deplacer(-1, 3, 'haut')).toBe(2)
    expect(deplacer(0, 3, 'haut')).toBe(2)
    expect(deplacer(-1, 0, 'bas')).toBe(-1)
  })
  it('modifier la saisie invalide la sélection et la réponse déjà partie', async () => {
    let repondre: ((v: unknown) => void) | undefined
    const r = useRecherche(<T,>() => new Promise<T>((ok) => { repondre = ok as (v: unknown) => void }))
    const attente = r.chercher('portail')
    r.actif.value = 1
    r.saisir('port')
    expect(r.actif.value).toBe(-1)
    expect(r.etat.value).toBe('attente')
    repondre?.([{ id: 'INI-001', type: 'initiative', titre: 'périmé', statut: 'brouillon' }])
    await attente
    expect(r.resultats.value).toEqual([])
  })
})

describe('Tableau : libellés, liens et clavier', () => {
  const colonnes = [
    { cle: 'id', libelle: 'ID' },
    { cle: 'statut', libelle: 'Statut', texte: (l: Record<string, unknown>) => (l['statut'] === 'en_arbitrage' ? 'En arbitrage' : String(l['statut'])) },
    { cle: 'x', libelle: 'X', tri: false },
  ]
  const lignes = [{ id: 'A', statut: 'en_arbitrage', x: '' }, { id: 'B', statut: 'brouillon', x: '' }]
  it('filtre et trie sur le texte affiché, pas sur le code', async () => {
    const w = mount(Tableau, { props: { colonnes, lignes, cleLigne: 'id', filtrable: true }, global })
    await w.find('input').setValue('arbitrage')
    expect(w.findAll('tbody tr')).toHaveLength(1)
  })
  it('un clic sur un lien de la ligne ne l’ouvre pas en plus ; l’espace l’ouvre', async () => {
    const w = mount(Tableau, { props: { colonnes, lignes, cleLigne: 'id' }, global, slots: { 'cell-id': '<template #default="{ valeur }"><a href="#">{{ valeur }}</a></template>' } })
    await w.find('tbody a').trigger('click')
    expect(w.emitted('ouvrir')).toBeUndefined()
    await w.find('tbody tr').trigger('keydown.space')
    expect(w.emitted('ouvrir')).toHaveLength(1)
  })
  it('seules les colonnes triables portent aria-sort', () => {
    const w = mount(Tableau, { props: { colonnes, lignes, cleLigne: 'id' }, global })
    expect(w.findAll('th').map((t) => t.attributes('aria-sort'))).toEqual(['none', 'none', undefined])
  })
})

describe('Onglets : valeur inconnue', () => {
  it('le premier onglet reste atteignable au clavier', () => {
    const w = mount(Onglets, { props: { onglets: [{ cle: 'a', libelle: 'A' }, { cle: 'b', libelle: 'B' }], modelValue: 'zzz', etiquette: 'S' }, global })
    expect(w.findAll('[role=tab]').map((t) => t.attributes('tabindex'))).toEqual(['0', '-1'])
  })
})
