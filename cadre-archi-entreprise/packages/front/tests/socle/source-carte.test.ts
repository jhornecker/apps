import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AppuiLigne from '~/components/chat/AppuiLigne.vue'
import CarteModification from '~/components/chat/CarteModification.vue'
import SourceCarte from '~/components/chat/SourceCarte.vue'
import IdLink from '~/components/socle/IdLink.vue'
import { creerI18n } from '~/i18n/options'
import { prioriteEnAttente } from './modification-fixtures'
import * as f from './source-l3-fixtures'

// UX-E13-L3 : la carte « depuis une source » (maquette « assistant-saisie », scénarios 12 à 16) montée sur les données générées par le serveur.

const stubs = { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }
const global = () => ({ plugins: [creerI18n()], components: { IdLink }, stubs })
const texte = (w: { text: () => string }): string => w.text().replace(/\s+/g, ' ')
const monter = (proposition: typeof f.texteColle) => mount(CarteModification, { props: { proposition, occupe: false }, global: global(), attachTo: document.body })
const modif = (p: typeof f.texteColle) => {
  if (p.modification === null) throw new Error('fixture sans modification')
  return p.modification
}

beforeEach(() => {
  vi.stubGlobal('useParametrage', () => ({ libelle: (c: string) => c, charger: async () => undefined }))
})
afterEach(() => vi.unstubAllGlobals())

describe('CarteModification : titre et source', () => {
  it('le titre suit le genre de la source ; le document est nommé ; sans source, le titre de L1', () => {
    expect(monter(f.texteColle).find('h4').text()).toBe('Modification proposée à partir du texte collé')
    const doc = monter(f.document)
    expect(doc.find('h4').text()).toBe('Modification proposée à partir du document « CR comité 3 décembre.docx »')
    expect(doc.find('.srcnom .fichier').text()).toBe('CR comité 3 décembre.docx')
    expect(doc.find('.srcnom').text()).toContain('Source : document déposé dans ce chat')
    expect(monter(f.qualification).find('h4').text()).toBe('Modification proposée à partir des réponses de la Qualification')
    const l1 = monter(prioriteEnAttente)
    expect(l1.find('h4').text()).toBe('Modification proposée')
    expect(l1.find('.srcnom').exists()).toBe(false)
    expect(l1.find('.src').exists()).toBe(false)
  })

  it('un extrait reste du texte : un <b> dans l\'extrait n\'est jamais rendu', () => {
    const p = f.texteColle
    const m = modif(p)
    const lignes = m.lignes.map((l, i) => (i === 0 && l.appui !== null ? { ...l, appui: { ...l.appui, extraits: [{ extrait: 'début <b>gras</b>', repere: { genre: 'message' as const } }] } } : l))
    const w = monter({ ...p, modification: { ...m, lignes } })
    expect(w.find('.src.ex').text()).toBe('« début <b>gras</b> »')
    expect(w.find('td b, .src b').exists()).toBe(false)
    w.unmount()
  })

  it('« remplace une valeur déjà saisie » seulement quand le serveur le dit', () => {
    const w = monter(f.texteColle)
    const reps = w.findAll('.src.rep').map((r) => r.text())
    expect(reps.filter((r) => r.includes('remplace une valeur déjà saisie'))).toHaveLength(1)
    w.unmount()
  })

  it('une carte depuis un document : repère de passage, non trouvés dans les informations, écartés, contradiction ; « Oui » est masqué tant que la contradiction attend', () => {
    const w = monter(f.document)
    const t = texte(w)
    expect(t).toContain('Contradiction dans la source')
    expect(t).toContain('livraison au T2 2028')
    expect(t).toContain('§ 2')
    expect(t).toContain('Écarté par Cadre')
    expect(t).toContain('ne se remplit pas depuis une source')
    expect(t).toContain('Non trouvé dans la source :')
    expect(t).toContain('Ces champs ne changent pas.')
    expect(w.find('.etat').text()).toBe('En attente de votre réponse')
    expect(w.find('button.principal').exists()).toBe(false)
    w.unmount()
  })

  it('la contradiction n\'est pas redite parmi les écartés', () => {
    const w = monter(f.document)
    const ecartes = w.find('ul.refus').text()
    expect(ecartes).not.toContain('la source dit deux choses')
    w.unmount()
  })

  it('F07 : question citée, réponse non validée, motif et natures', () => {
    const w = monter(f.qualification)
    const t = texte(w)
    expect(t).toContain('Qualification · Quelles contraintes (sécurité, réglementaire, délais) ?')
    expect(t).toContain('réponse non validée')
    expect(t).toContain('Pourquoi : Échéance réglementaire à moyen terme.')
    expect(t).toContain('remplace une valeur déjà saisie')
    expect(t).toContain('Taille : réponse trop courte pour fonder une note.')
    w.unmount()
  })

  it('une carte expirée ne montre pas « En attente de votre réponse »', () => {
    expect(monter(f.qualificationExpiree).find('.etat').text()).toBe('Expirée')
  })
})

describe('AppuiLigne et SourceCarte', () => {
  it('plusieurs extraits l\'un sous l\'autre, repères distincts joints', () => {
    const appui = modif(f.qualification).lignes.find((l) => l.champ === 'valeurMetier')?.appui
    if (appui === null || appui === undefined) throw new Error('fixture sans appui')
    const w = mount(AppuiLigne, { props: { appui }, global: global() })
    expect(w.findAll('.src.ex')).toHaveLength(appui.extraits.length)
    expect(appui.extraits.length).toBeGreaterThan(1)
    expect(w.find('.src.rep').text()).toContain('Qualification ·')
  })

  it('SourceCarte ne rend rien sans contradiction ni écart', () => {
    const source = modif(f.texteColle).source
    if (source === null) throw new Error('fixture sans source')
    const w = mount(SourceCarte, { props: { source: { ...source, ecartees: [], contradictions: [] } }, global: global() })
    expect(w.html()).not.toContain('Écarté')
    expect(w.html()).not.toContain('Contradiction')
  })

  it('SourceCarte dit chaque raison d\'écart émise par le serveur', () => {
    const source = modif(f.document).source
    if (source === null) throw new Error('fixture sans source')
    const w = mount(SourceCarte, { props: { source }, global: global() })
    expect(w.findAll('ul.refus li').length).toBe(source.ecartees.filter((e) => e.raison !== 'contradiction').length)
  })
})
