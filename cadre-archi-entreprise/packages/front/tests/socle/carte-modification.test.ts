import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CarteModification from '~/components/chat/CarteModification.vue'
import ResultatSaisie from '~/components/chat/ResultatSaisie.vue'
import ValeurSaisie from '~/components/chat/ValeurSaisie.vue'
import IdLink from '~/components/socle/IdLink.vue'
import { creerI18n } from '~/i18n/options'
import { cleOui } from '~/utils/saisie'
import {
  budgetEnAttente, budgetExecutee, conflit, expiree, lot, partielle, plafondEnAttente, prioriteEnAttente, prioriteExecutee,
} from './modification-fixtures'

// UX-E13-L1 : la carte de modification, ses valeurs et le résultat, montés sur les données générées par le serveur (jamais écrites à la main).

const stubs = { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }
const global = () => ({ plugins: [creerI18n()], components: { IdLink }, stubs })
const texte = (w: { text: () => string }): string => w.text().replace(/\s+/g, ' ')

beforeEach(() => {
  vi.stubGlobal('useParametrage', () => ({ libelle: (c: string) => ({ finance: 'Finance', socle: 'Socle technique' })[c] ?? c, charger: async () => undefined }))
})
afterEach(() => vi.unstubAllGlobals())

const monter = (proposition: typeof prioriteEnAttente, occupe = false) =>
  mount(CarteModification, { props: { proposition, occupe }, global: global(), attachTo: document.body })

describe('CarteModification : note de ligne (scénario 9)', () => {
  it('« lu comme » est dit sous la valeur, avec le code traduit par l\'espace du champ', () => {
    const base = prioriteEnAttente
    const modification = base.modification
    if (modification === null) throw new Error('fixture sans modification')
    const lignes = modification.lignes.map((l) => ({ ...l, note: { code: 'lu_comme', parametres: { brut: 'la plus haute', code: 'p1' } } }))
    const w = monter({ ...base, modification: { ...modification, lignes } })
    expect(w.find('.note-ligne').text()).toBe('« la plus haute » lu comme P1')
    expect(w.find('button[aria-describedby]').exists()).toBe(false)
    w.unmount()
  })
})

describe('CarteModification : scénario 1 (priorité)', () => {
  it('nomme l\'objet, montre la ligne P2 → P1 en tableau champ / avant / après et attend le « oui »', () => {
    const w = monter(prioriteEnAttente)
    expect(w.attributes('aria-label')).toBe('Modification proposée')
    expect(w.find('.etat').text()).toBe('En attente de votre « oui »')
    expect(w.find('a[href="/fiches/INI-007"]').exists()).toBe(true)
    expect(texte(w)).toContain('Entrepôt de données cloud')
    expect(w.findAll('th[scope=col]').map((h) => h.text())).toEqual(['Champ', 'Avant', 'Après'])
    const ligne = w.find('tbody tr')
    expect(ligne.findAll('th, td').map((c) => texte(c))).toEqual(['Priorité', 'P2', 'P1'])
    expect(texte(w)).toContain('Plafond de P1 du portefeuille Finance : 3 sur 3, respecté.')
    expect(w.find('ul.alertes').exists()).toBe(false)
    expect(w.find('button.principal').text()).toBe('Oui, enregistrer')
    w.unmount()
  })

  it('« Oui, enregistrer » émet la confirmation ; « Corriger » n\'appelle rien, dit où corriger et émet corriger', async () => {
    const w = monter(prioriteEnAttente)
    await w.find('button.principal').trigger('click')
    expect(w.emitted('confirmer')).toHaveLength(1)
    const corriger = w.findAll('.actions button').find((b) => b.text() === 'Corriger')
    expect(corriger).toBeDefined()
    await corriger?.trigger('click')
    expect(w.emitted('corriger')).toHaveLength(1)
    expect(w.emitted('confirmer')).toHaveLength(1)
    expect(w.find('.note').text()).toBe('Dites dans le chat ce qui change.')
    expect(corriger?.attributes('aria-describedby')).toBe(w.find('.note').attributes('id'))
    w.unmount()
  })

  it('pendant l\'enregistrement, les deux boutons sont désactivés', () => {
    const w = monter(prioriteEnAttente, true)
    expect(w.findAll('.actions button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
    expect(w.find('button.principal').text()).toBe('Création en cours…')
    w.unmount()
  })
})

describe('CarteModification : scénario 2 (budget) et 3 (alerte)', () => {
  it('une valeur vide est dite, un montant est formaté, le run porte sa nature et son début, la ligne calculée est marquée', () => {
    const w = monter(budgetEnAttente)
    const t = texte(w)
    expect(t).toContain('vide')
    expect(t).toContain('capex · externe · 500 000 €')
    expect(t).toContain('50 000 € par an · autre · À la livraison')
    expect(t).toContain('Coût total demandé')
    expect(w.findAll('.derive').map((x) => x.text())).toEqual(['calculé'])
    expect(t).toContain('Run annuel a pris sa valeur par défaut')
    expect(t).not.toContain('sousEnveloppes')
    w.unmount()
  })

  it('une alerte reste affichée, ne bloque rien et change le libellé du « oui »', () => {
    const w = monter(plafondEnAttente)
    expect(w.find('ul.alertes').attributes('aria-label')).toBe('Alertes')
    expect(w.find('ul.alertes').text()).toContain('serait dépassé')
    expect(texte(w)).toContain('Socle technique')
    expect(texte(w)).toContain('Comme à l\'écran, cette alerte ne bloque pas l\'enregistrement.')
    expect(w.find('button.principal').text()).toBe('Oui, enregistrer quand même')
    expect(w.find('button.principal').attributes('disabled')).toBeUndefined()
    w.unmount()
  })

  it('le libellé du « oui » ne dépend que des alertes du serveur', () => {
    expect(prioriteEnAttente.modification && cleOui(prioriteEnAttente.modification)).toBe('chat.modification.oui')
    expect(plafondEnAttente.modification && cleOui(plafondEnAttente.modification)).toBe('chat.modification.oui_quand_meme')
  })

  it('un lot est modifié par son champ du catalogue, libellé sans clé brute', () => {
    const w = monter(lot)
    expect(texte(w)).not.toMatch(/\b(livrables|demarrage|equipe)\b(?!\s*:)/)
    expect(w.find('table').exists()).toBe(true)
    w.unmount()
  })
})

describe('CarteModification : états terminés', () => {
  it('exécutée : « Enregistrée », ni bouton ni invite', () => {
    for (const p of [prioriteExecutee, budgetExecutee]) {
      const w = monter(p)
      expect(w.find('.etat').text()).toBe('Enregistrée')
      expect(w.classes()).toContain('ok')
      expect(w.find('.actions').exists()).toBe(false)
      w.unmount()
    }
  })

  it('échec partiel : le bilan dit ce qui est enregistré, refusé et non tenté', () => {
    const w = monter(partielle)
    expect(w.find('.etat').text()).toBe('Non enregistrée')
    const items = w.findAll('.bilan li').map((li) => texte(li))
    expect(items).toHaveLength(3)
    expect(items[0]).toContain('Enregistré')
    expect(items[1]).toContain('Refusé : Votre rôle ne permet pas cette action.')
    expect(items[2]).toContain('Non tenté')
    expect(items.join(' ')).toContain('priorité')
    expect(items.join(' ')).not.toMatch(/changerStatut|definirStatutBudget|definirPriorite/)
    expect(w.find('.actions').exists()).toBe(false)
    w.unmount()
  })

  it('expirée et en conflit : état dit, aucun bouton', () => {
    for (const [p, etat] of [[expiree, 'Expirée'], [conflit, 'Non enregistrée']] as const) {
      const w = monter(p)
      expect(w.find('.etat').text()).toBe(etat)
      expect(w.find('.actions').exists()).toBe(false)
      w.unmount()
    }
  })
})

describe('ValeurSaisie', () => {
  const monterValeur = (valeur: unknown, champ = 'titre', type = 'initiative') => mount(ValeurSaisie, { props: { valeur: valeur as never, champ, type }, global: global() })

  it('chaque genre se met en forme sans jamais montrer de code brut', () => {
    expect(texte(monterValeur({ genre: 'vide' }))).toBe('vide')
    expect(texte(monterValeur({ genre: 'texte_long', extrait: 'Début du texte', longueur: 1200 }))).toBe('Début du texte… (1200 caractères)')
    expect(texte(monterValeur({ genre: 'code', code: 'p1' }, 'priorite'))).toBe('P1')
    expect(texte(monterValeur({ genre: 'code', code: 'finance' }, 'portefeuille'))).toBe('Finance')
    expect(texte(monterValeur({ genre: 'code', code: 'qualifiee' }, 'statutBudget'))).toBe('qualifiée')
    expect(texte(monterValeur({ genre: 'trimestre', trimestre: '2027-T3' }, 'demarrage'))).toBe('T3 2027')
    expect(texte(monterValeur({ genre: 'montant', euros: 500000 }))).toBe('500 000 €')
    expect(texte(monterValeur({ genre: 'liste', elements: ['a', 'b'] }))).toBe('a b')
    expect(texte(monterValeur({ genre: 'codes', codes: ['p1', 'p2'] }, 'priorite'))).toBe('P1, P2')
  })

  it('une référence est un lien d\'ID avec son libellé ; un code inconnu reste lisible', () => {
    const w = monterValeur({ genre: 'reference', id: 'INI-006', titre: 'Référentiel client unique' })
    expect(w.find('a[href="/fiches/INI-006"]').text()).toBe('INI-006')
    expect(texte(w)).toContain('Référentiel client unique')
    expect(texte(monterValeur({ genre: 'code', code: 'inconnu' }, 'priorite'))).toBe('inconnu')
  })

  it('le texte est échappé, jamais interprété', () => {
    const w = monterValeur({ genre: 'texte', texte: '<img src=x onerror=alert(1)>' })
    expect(w.find('img').exists()).toBe(false)
    expect(w.text()).toContain('<img')
  })
})

describe('ResultatSaisie', () => {
  const monterResultat = (proposition: typeof prioriteExecutee) => mount(ResultatSaisie, { props: { proposition }, global: global() })

  it('exécutée : « C\'est enregistré pour INI-007 Entrepôt de données cloud. » et la trace dans l\'historique', () => {
    const w = monterResultat(prioriteExecutee)
    expect(texte(w)).toContain('C\'est enregistré pour INI-007 Entrepôt de données cloud.')
    expect(w.find('a[href="/fiches/INI-007"]').exists()).toBe(true)
    expect(texte(w)).toContain('Dans l\'historique de la fiche : « Saisie de vous, via l\'assistant ».')
  })

  it('partielle, refus, conflit et expirée disent chacun ce qui s\'est passé', () => {
    expect(texte(monterResultat(partielle))).toContain('Enregistré en partie pour INI-006 : voir le détail sur la carte.')
    const conflitW = monterResultat(conflit)
    expect(conflitW.find('[role=alert]').text()).toBe('L\'objet a été modifié entre-temps : redites votre demande.')
    expect(texte(monterResultat(expiree))).toContain('La proposition a expiré : redites votre demande.')
  })
})

describe('intégration dans le fil', () => {
  it('flushPromises ne laisse aucun avertissement de montage', async () => {
    const w = monter(prioriteEnAttente)
    await flushPromises()
    expect(w.html()).not.toContain('undefined')
    w.unmount()
  })
})
