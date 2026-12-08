import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CarteCreation from '~/components/chat/CarteCreation.vue'
import ResultatSaisie from '~/components/chat/ResultatSaisie.vue'
import IdLink from '~/components/socle/IdLink.vue'
import { creerI18n } from '~/i18n/options'
import type { PropositionVueApi } from '~/utils/chat'
import { creationChoix, creationComplement, creationContexte, creationDoublon, creationEchecPartiel, creationExecutee, creationExpiree, creationPrealable, modificationPrealable } from './saisie-l2-fixtures'
import CarteModification from '~/components/chat/CarteModification.vue'

// UX-E13-F05 : la carte de création (scénarios 10 et 11 de la maquette) et son résultat, montés sur les données générées par le serveur.

const stubs = { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }
const global = () => ({ plugins: [creerI18n()], components: { IdLink }, stubs })
const texte = (w: { text: () => string }): string => w.text().replace(/\s+/g, ' ')
beforeEach(() => {
  vi.stubGlobal('useParametrage', () => ({ libelle: (c: string) => ({ finance: 'Finance', digital: 'Digital', socle: 'Socle technique' })[c] ?? c, charger: async () => undefined }))
})
afterEach(() => vi.unstubAllGlobals())
const monter = (proposition: PropositionVueApi, occupe = false) => mount(CarteCreation, { props: { proposition, occupe }, global: global(), attachTo: document.body })

describe('CarteCreation (scénario 10)', () => {
  it('nomme le type et « nouveau », montre un tableau Champ / Valeur sans colonne « Avant », les valeurs posées en discret et le lien avec son titre', () => {
    const w = monter(creationContexte)
    expect(w.attributes('aria-label')).toBe('Création proposée')
    expect(w.find('.etat').text()).toBe('En attente de votre « oui »')
    expect(w.find('.nom').text()).toContain('nouveau')
    expect(w.find('.nom').text()).toContain('Chiffrement des sauvegardes')
    expect(w.findAll('th[scope=col]').map((h) => h.text())).toEqual(['Champ', 'Valeur'])
    const lignes = w.findAll('tbody tr').map((r) => texte(r))
    expect(lignes[0]).toContain('Titre')
    expect(lignes[1]).toContain('Gravité')
    expect(lignes[1]).toContain('Majeure')
    expect(w.findAll('.pose').map((x) => x.text())).toEqual(['posé par Cadre'])
    expect(w.find('a[href="/fiches/INI-004"]').exists()).toBe(true)
    expect(w.find('a[href="/fiches/REG-INT-03"]').exists()).toBe(true)
    expect(texte(w)).toContain('Chiffrement au repos')
    expect(texte(w)).toContain('Objet concerné vient de la page affichée ; dites-le pour en changer.')
    expect(texte(w)).toContain('L\'identifiant est attribué à la création.')
    expect(w.find('ul.alertes').exists()).toBe(false)
    expect(w.find('button.principal').text()).toBe('Oui, créer')
    w.unmount()
  })

  it('aucun formulaire ni bouton « Modifier » : seulement « Oui, créer » et « Corriger »', () => {
    for (const p of [creationContexte, creationDoublon, creationComplement, creationPrealable]) {
      const w = monter(p)
      expect(w.find('input, select, textarea').exists(), p.id).toBe(false)
      expect(w.findAll('.actions button').map((b) => b.text()), p.id).toEqual([expect.stringMatching(/^Oui, créer/), 'Corriger'])
      expect(texte(w)).not.toContain('Modifier')
      w.unmount()
    }
  })

  it('une alerte reste affichée, ne bloque rien et change le libellé du « oui »', async () => {
    const w = monter(creationDoublon)
    expect(w.find('ul.alertes li').exists()).toBe(true)
    expect(texte(w.find('ul.alertes'))).toContain('Un objet du même type porte déjà ce titre : ')
    expect(w.find('button.principal').text()).toBe('Oui, créer quand même')
    await w.find('button.principal').trigger('click')
    expect(w.emitted('confirmer')).toHaveLength(1)
    w.unmount()
  })

  it('« Corriger » n\'appelle rien, dit où corriger et émet corriger', async () => {
    const w = monter(creationContexte)
    const corriger = w.findAll('.actions button').find((b) => b.text() === 'Corriger')
    await corriger?.trigger('click')
    expect(w.emitted('corriger')).toHaveLength(1)
    expect(w.emitted('confirmer')).toBeUndefined()
    expect(w.find('.note').text()).toBe('Dites dans le chat ce qui change.')
    w.unmount()
  })

  it('pendant la création, les boutons sont désactivés', () => {
    const w = monter(creationContexte, true)
    expect(w.findAll('.actions button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
    w.unmount()
  })

  it('le préalable (portefeuille créé avec la saisie) est dit sur la carte, avec la valeur par son libellé', () => {
    const w = monter(creationPrealable)
    expect(texte(w)).toContain('Le portefeuille « Digital » sera créé (code digital).')
    expect(texte(w)).toContain('Digital')
    w.unmount()
  })

  it('exécutée : état « Créée », bilan par étape, plus de bouton ; échec partiel : l\'étape refusée est dite', () => {
    const ok = monter(creationExecutee)
    expect(ok.find('.etat').text()).toBe('Créée')
    expect(ok.find('.actions').exists()).toBe(false)
    expect(ok.attributes('class')).toContain('ok')
    ok.unmount()
    const ko = monter(creationEchecPartiel)
    expect(ko.find('.etat').text()).toBe('Non créée')
    expect(ko.find('ul.bilan li.echec').exists()).toBe(true)
    expect(ko.find('.actions').exists()).toBe(false)
    ko.unmount()
    const ex = monter(creationExpiree)
    expect(ex.find('.etat').text()).toBe('Expirée')
    expect(ex.find('.actions').exists()).toBe(false)
    ex.unmount()
  })
})

describe('CarteCreation : lignes, notes et signaux traduits (UX-E13-L2)', () => {
  it('la note de la ligne est dite sous la valeur : « à votre choix » (valeur traduite), « nouveau portefeuille »', () => {
    const choix = monter(creationChoix)
    expect(choix.findAll('.pose').map((x) => x.text())).toContain('« Infra » lu comme Socle technique, à votre choix')
    choix.unmount()
    const nouveau = monter(creationPrealable)
    expect(nouveau.findAll('.pose').map((x) => x.text())).toContain('nouveau portefeuille')
    nouveau.unmount()
  })

  it('la ligne Titre ouvre le tableau ; « Porteur » est « vous · posé par Cadre » (jamais l\'identifiant) ; le statut posé est traduit', () => {
    const w = monter(creationContexte)
    const cellules = (x: ReturnType<typeof monter>) => x.findAll('tbody tr').map((r) => r.findAll('th, td').map((c) => c.text().replace(/\s+/g, '')))
    expect(cellules(w)[0]).toEqual(['Titre', 'Chiffrementdessauvegardes'])
    const doublon = monter(creationDoublon)
    const l = cellules(doublon)
    expect(l.find((x) => x[0] === 'Porteur')).toEqual(['Porteur', 'vousposéparCadre'])
    expect(l.find((x) => x[0] === 'Statut')).toEqual(['Statut', 'BrouillonposéparCadre'])
    expect(texte(doublon)).not.toContain('a.durand')
    w.unmount()
    doublon.unmount()
  })

  it('le titre existant dit son statut (traduit) et son portefeuille ; le plafond dépassé, le portefeuille', () => {
    const w = monter(creationDoublon)
    expect(texte(w.find('ul.alertes'))).toContain('INI-002 (portefeuille Data, Brouillon)')
    w.unmount()
    const p = monter(creationComplement)
    expect(texte(p)).toContain('Le plafond de P1 du portefeuille Socle technique (4) serait dépassé : 5 P1 actives après cette création.')
    expect(texte(p)).toContain('Comme à l\'écran, les alertes ne bloquent pas la création.')
    p.unmount()
  })

  it('les ids d\'aide de « Corriger » sont uniques par proposition', async () => {
    const a = monter(creationContexte)
    const b = monter(creationDoublon)
    await a.findAll('.actions button')[1]?.trigger('click')
    await b.findAll('.actions button')[1]?.trigger('click')
    const ids = [a.find('.note').attributes('id'), b.find('.note').attributes('id')]
    expect(ids[0]).not.toBe(ids[1])
    expect(a.findAll('.actions button')[1]?.attributes('aria-describedby')).toBe(ids[0])
    a.unmount()
    b.unmount()
  })
})

describe('CarteModification avec préalable', () => {
  it('montre le préalable avant le bilan, par le pied commun', () => {
    const w = mount(CarteModification, { props: { proposition: modificationPrealable, occupe: false }, global: global(), attachTo: document.body })
    expect(texte(w)).toContain('Le portefeuille « Digital » sera créé (code digital).')
    expect(w.find('button.principal').exists()).toBe(true)
    w.unmount()
  })
})

describe('ResultatSaisie : création', () => {
  const monterResultat = (p: PropositionVueApi) => mount(ResultatSaisie, { props: { proposition: p }, global: global() })
  it('« C\'est créé : INI-123 Portail revendeurs. » avec un lien d\'ID et la trace dans l\'historique', () => {
    const w = monterResultat(creationExecutee)
    expect(texte(w)).toContain('C\'est créé : INI-123 Portail revendeurs.')
    expect(w.find('a[href="/fiches/INI-123"]').exists()).toBe(true)
    expect(texte(w)).toContain('Dans l\'historique de la fiche : « Créée par vous, via l\'assistant ».')
    w.unmount()
  })
  it('création partielle : dit qu\'une étape a échoué ; expirée : redire la demande', () => {
    const partiel = monterResultat(creationEchecPartiel)
    expect(texte(partiel)).toBe('Créé, mais une étape a échoué : voir le détail sur la carte.')
    partiel.unmount()
    const expiree = monterResultat(creationExpiree)
    expect(texte(expiree)).toContain('La proposition a expiré')
    expiree.unmount()
  })
})
