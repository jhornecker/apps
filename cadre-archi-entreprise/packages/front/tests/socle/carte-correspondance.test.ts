import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CarteCorrespondance from '~/components/chat/CarteCorrespondance.vue'
import ChoixFiltrables from '~/components/chat/ChoixFiltrables.vue'
import { creerI18n } from '~/i18n/options'
import type { CorrespondanceVueApi } from '~/utils/chat'
import {
  correspondanceCreer, correspondanceDouze, correspondanceFixe, correspondanceOrigine, correspondancePorteur, correspondanceRefusee, correspondanceRemplacee,
  correspondanceProcheParametrable, correspondanceRetenueCreer, correspondanceRetenueExistante,
} from './saisie-l2-fixtures'

// UX-E13-F04 : la question de correspondance (scénarios 7 à 9 de la maquette), montée sur les données générées par le serveur.

const LIBELLES: Record<string, string> = { finance: 'Finance', socle: 'Socle technique', data: 'Data', logistique: 'Logistique' }
beforeEach(() => {
  vi.stubGlobal('useParametrage', () => ({ libelle: (c: string) => LIBELLES[c] ?? c, charger: async () => undefined }))
})
afterEach(() => vi.unstubAllGlobals())
const monter = (correspondance: CorrespondanceVueApi, desactive = false) =>
  mount(CarteCorrespondance, { props: { correspondance, desactive }, global: { plugins: [creerI18n()], stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } }, attachTo: document.body })
const texte = (w: { text: () => string }): string => w.text().replace(/\s+/g, ' ')
const bouton = (w: ReturnType<typeof monter>, libelle: string) => w.findAll('button').find((b) => b.text() === libelle)

describe('CarteCorrespondance : paramétrable (scénario 7)', () => {
  it('dit la valeur inconnue, offre la création (principal) puis les valeurs existantes dans l\'ordre servi, et « Ne rien changer »', () => {
    const w = monter(correspondanceCreer)
    expect(w.find('section').attributes('aria-label')).toBe('Valeur inconnue')
    expect(texte(w)).toContain('Portefeuille « Digital » : cette valeur n\'existe pas dans Cadre.')
    expect(w.find('button.principal').text()).toBe('Créer le portefeuille « Digital »')
    expect(texte(w)).toContain('Ou choisir une valeur existante :')
    expect(w.findAll('.liste .lib').map((b) => b.text())).toEqual(['Data', 'Finance', 'Logistique', 'Socle technique'])
    expect(w.findAll('.actions button').map((b) => b.text())).toEqual(['Ne rien changer'])
    expect(w.find('input').exists()).toBe(false)
    w.unmount()
  })

  it('le brut est interpolé, donc échappé : aucun HTML interprété', () => {
    const w = monter({ ...correspondanceCreer, brut: '<img src=x onerror=alert(1)>' })
    expect(w.find('img').exists()).toBe(false)
    expect(w.find('strong').text()).toBe('<img src=x onerror=alert(1)>')
    w.unmount()
  })

  it('un clic envoie le bon choix et le libellé pour le fil', async () => {
    const w = monter(correspondanceCreer)
    await w.find('button.principal').trigger('click')
    await w.findAll('.liste button').find((b) => b.text().startsWith('Socle technique'))?.trigger('click')
    await bouton(w, 'Ne rien changer')?.trigger('click')
    expect(w.emitted('choisir')).toEqual([
      [{ genre: 'creer' }, 'Créer le portefeuille « Digital »'],
      [{ genre: 'existante', code: 'socle' }, 'Socle technique'],
      [{ genre: 'aucune' }, 'Ne rien changer'],
    ])
    w.unmount()
  })

  it('sans droit (scénario 8) : la raison est dite, aucun bouton « Créer »', () => {
    for (const [c, raison] of [[correspondancePorteur, 'Vous ne pouvez pas créer cette valeur : choisissez-en une existante.'], [correspondanceOrigine, 'Cette liste se complète dans le paramétrage : choisissez une valeur existante.']] as const) {
      const w = monter(c)
      expect(texte(w)).toContain(raison)
      expect(w.find('button.principal').exists()).toBe(false)
      expect(texte(w)).not.toContain('Créer le')
      expect(bouton(w, 'Ne rien changer')).toBeDefined()
      w.unmount()
    }
  })

  it('désactivée pendant un tour : tous les boutons le sont', () => {
    const w = monter(correspondanceCreer, true)
    expect(w.findAll('button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
    w.unmount()
  })
})

describe('CarteCorrespondance : ce que le serveur rend de plus (UX-E13-L2)', () => {
  it('une question de création cite l\'initiative à créer ; sur un objet visible, son ID et son titre', () => {
    const w = monter(correspondanceCreer)
    expect(w.find('.nom').text()).toContain('Initiative à créer')
    expect(w.find('.nom').text()).toContain('« Portail revendeurs »')
    w.unmount()
    const v = monter(correspondanceProcheParametrable)
    expect(v.find('.nom').text()).toContain('Initiative')
    expect(v.find('.nom').text()).toContain('INI-007')
    expect(v.find('.nom').text()).toContain('Entrepôt de données cloud')
    v.unmount()
  })

  it('la phrase d\'introduction vient d\'une clé de traduction, adaptée au champ et à l\'origine de la question', () => {
    const w = monter(correspondanceCreer)
    expect(w.find('.intro').text()).toBe('Avant de préparer la création, il me manque une précision sur le portefeuille.')
    w.unmount()
    const v = monter(correspondanceProcheParametrable)
    expect(v.find('.intro').text()).toBe('Je n\'ai pas trouvé ce portefeuille. Dites-moi ce que vous préférez.')
    v.unmount()
    const x = monter(correspondanceFixe)
    expect(x.find('.intro').text()).toBe('Je ne connais pas cette valeur telle quelle. Voyons si j\'ai bien compris.')
    x.unmount()
  })

  it('« N initiatives » par valeur (pluriel), rien si le nombre est nul ; la pastille « la plus proche » n\'est que sur la valeur proche servie', () => {
    const w = monter(correspondanceProcheParametrable)
    expect(w.findAll('.liste .detail').map((b) => b.text())).toEqual(['4 initiatives', '4 initiatives', '3 initiatives', '5 initiatives'])
    expect(w.findAll('.pastille').map((b) => b.text())).toEqual(['la plus proche'])
    expect(w.find('.liste li:first-child .pastille').exists()).toBe(true)
    expect(texte(w)).not.toContain('Aucune valeur n\'est proche')
    w.unmount()
    const un = monter({ ...correspondanceProcheParametrable, existantes: [{ code: 'data', nombre: 1 }, { code: 'finance', nombre: 0 }, { code: 'socle', nombre: null }] })
    expect(un.findAll('.liste li').map((b) => [b.find('.lib').element.firstChild?.textContent, b.find('.detail').exists() ? b.find('.detail').text() : null])).toEqual([['Data', '1 initiative'], ['Finance', '0 initiatives'], ['Socle technique', null]])
    un.unmount()
  })

  it('sans valeur proche : la note dit que la liste est alphabétique ; l\'aide de création dépend de la modification ou de la création', () => {
    const creation = monter(correspondanceCreer)
    expect(creation.find('.pastille').exists()).toBe(false)
    expect(texte(creation)).toContain('Aucune valeur n\'est proche : la liste est par ordre alphabétique.')
    expect(texte(creation)).toContain('en même temps que l\'initiative.')
    creation.unmount()
    const modification = monter(correspondanceProcheParametrable)
    expect(texte(modification)).toContain('en même temps que le rattachement.')
    modification.unmount()
  })

  it('une question réglée dit « Réglée » et le choix retenu', () => {
    const w = monter(correspondanceRetenueExistante)
    expect(w.find('.etat').text()).toBe('Réglée')
    expect(w.find('.retenu').text()).toBe('Choix retenu : Socle technique')
    w.unmount()
  })
})

describe('CarteCorrespondance : liste fixe (scénario 9)', () => {
  it('propose la valeur la plus proche en principal, puis les autres, sans création', async () => {
    const w = monter(correspondanceFixe)
    expect(texte(w)).toContain('C\'est bien Haute ?')
    expect(w.find('button.principal').text()).toBe('Oui, Haute')
    expect(texte(w)).toContain('Ou une autre valeur :')
    expect(w.findAll('.liste button').map((b) => b.text())).toEqual(['Basse', 'Moyenne'])
    expect(texte(w)).toContain('La liste des criticités est fixe : on ne peut pas en ajouter.')
    expect(w.find('.detail').exists()).toBe(false)
    expect(texte(w)).not.toContain('Créer le')
    await w.find('button.principal').trigger('click')
    expect(w.emitted('choisir')).toEqual([[{ genre: 'existante', code: 'haute' }, 'Haute']])
    w.unmount()
  })
})

describe('CarteCorrespondance : états figés', () => {
  it('choix existant, création, refus et question remplacée : le choix est dit, plus aucun bouton', () => {
    const attendus: [CorrespondanceVueApi, string][] = [
      [correspondanceRetenueExistante, 'Choix retenu : Socle technique'],
      [correspondanceRetenueCreer, 'Choix retenu : créer « Digital »'],
      [correspondanceRefusee, 'Choix retenu : ne rien changer'],
      [correspondanceRemplacee, 'Question remplacée par une autre'],
    ]
    for (const [c, phrase] of attendus) {
      const w = monter(c)
      expect(texte(w), c.id).toContain(phrase)
      expect(w.findAll('button'), c.id).toHaveLength(0)
      w.unmount()
    }
  })
})

describe('ChoixFiltrables (au-delà de 8 valeurs)', () => {
  it('douze portefeuilles : champ « Filtrer » avec libellé visible, nombre annoncé, filtre sans accents ni casse', async () => {
    const w = monter(correspondanceDouze)
    const champ = w.find('input')
    expect(champ.exists()).toBe(true)
    expect(w.find(`label[for="${champ.attributes('id')}"]`).text()).toBe('Filtrer les valeurs')
    const nombre = w.find('[role=status]')
    expect(nombre.attributes('aria-live')).toBe('polite')
    expect(nombre.text()).toBe(`${correspondanceDouze.existantes.length} valeurs affichées`)
    await champ.setValue('SOCLE')
    expect(w.findAll('.liste .lib').map((b) => b.text())).toEqual(['Socle technique'])
    expect(nombre.text()).toBe('1 valeur affichée')
    w.unmount()
  })

  it('filtre sur le libellé sans accents ; clavier : les boutons sont des boutons natifs (Tab, Entrée)', async () => {
    const w = mount(ChoixFiltrables, {
      props: { identifiant: 'x', desactive: false, options: Array.from({ length: 9 }, (_, i) => ({ code: `c${i}`, libelle: i === 4 ? 'Qualité' : `Valeur ${i}` })) },
      global: { plugins: [creerI18n()] },
    })
    await w.find('input').setValue('qualite')
    const boutons = w.findAll('.liste button')
    expect(boutons.map((b) => b.text())).toEqual(['Qualité'])
    expect(boutons[0]?.element.tagName).toBe('BUTTON')
    await boutons[0]?.trigger('click')
    expect(w.emitted('choisir')).toEqual([[{ code: 'c4', libelle: 'Qualité' }]])
    w.unmount()
  })

  it('jusqu\'à 8 valeurs : pas de filtre', () => {
    const w = mount(ChoixFiltrables, { props: { identifiant: 'x', desactive: false, options: Array.from({ length: 8 }, (_, i) => ({ code: `c${i}`, libelle: `V${i}` })) }, global: { plugins: [creerI18n()] } })
    expect(w.find('input').exists()).toBe(false)
    w.unmount()
  })
})
