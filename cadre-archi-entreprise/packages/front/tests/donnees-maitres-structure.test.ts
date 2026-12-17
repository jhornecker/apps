import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createI18n } from 'vue-i18n'
import type { FicheDonneeMaitreApi } from '~/api/donnees-maitres.types'
import StructureDonnee from '~/components/donnees-maitres/StructureDonnee.vue'
import VueEnsemble from '~/components/donnees-maitres/VueEnsemble.vue'
import { messages } from '~/i18n/messages'
import { ajouterReference, ajouterValueObject, depuisServeur, modifierValueObject, pourEnvoi, retirerReference, retirerValueObject, structureDepart, type Structure } from '~/utils/donnees-maitres-structure'

const bouton = (w: ReturnType<typeof mount>, texte: string) => {
  const b = w.findAll('button').find((x) => x.text().includes(texte))
  if (!b) throw new Error(`bouton introuvable : ${texte}`)
  return b
}
const i18n = createI18n({ legacy: false, locale: 'fr', messages })
const el = (cle: string, nom: string, application: string | null) => ({ cle, nom, type: application === null ? 'systeme' : 'application', description: '', application, technologies: '', x: 0, y: 0 })

const vo = (cle: string, nom: string, cardinalite: 'un' | 'un_n' | 'zero_n' = 'un') => ({ cle, nom, cardinalite, attributs: ['Champ'] })
const SERVIE = {
  revision: 2, attributs: ['Identifiant client (clé)', 'Statut'],
  valueObjects: [vo('identite', 'Identité'), vo('adresse', 'Adresse', 'un_n'), vo('contact', 'Contact', 'zero_n'), vo('consent', 'Consentement', 'zero_n')],
  references: [{ id: 'DM-02', titre: 'Commande', statut: 'active' as const }, { id: 'DM-03', titre: 'Contrat', statut: 'retiree' as const }],
  referenceePar: [{ id: 'DM-04', titre: 'Facture', statut: 'active' as const }],
}
const structure = (): Structure => depuisServeur(SERVIE)
const props = (extra: object = {}) => ({ titre: 'Client', structure: structure(), autres: [{ id: 'DM-02', titre: 'Commande' }], refs: SERVIE.references, peutModifier: true, ...extra })

describe('structure servie d\'une donnée maître', () => {
  it('la copie éditable garde les références par ID', () => {
    expect(structure().references).toEqual(['DM-02', 'DM-03'])
    expect(structure().valueObjects).toHaveLength(4)
  })
  it('le brouillon de départ est proposé, avec une identité seule', () => {
    const s = structureDepart('Identifiant truc (clé)', 'Statut', 'Identité')
    expect(s.valueObjects.map((v) => v.nom)).toEqual(['Identité'])
    expect(s.attributs).toEqual(['Identifiant truc (clé)', 'Statut'])
  })
  it('les gestes d\'édition sont purs et ne touchent pas la structure d\'origine', () => {
    const s = structure()
    const { structure: ajoutee, cle } = ajouterValueObject(s, 'Nouveau')
    expect(s.valueObjects).toHaveLength(4)
    expect(ajoutee.valueObjects).toHaveLength(5)
    expect(modifierValueObject(ajoutee, cle, { cardinalite: 'zero_n' }).valueObjects.at(-1)?.cardinalite).toBe('zero_n')
    expect(retirerValueObject(ajoutee, cle).valueObjects).toHaveLength(4)
    expect(ajouterReference(ajouterReference(s, 'DM-05'), 'DM-05').references.filter((r) => r === 'DM-05')).toHaveLength(1)
    expect(retirerReference(s, 'DM-02').references).toEqual(['DM-03'])
  })
})

describe('vue Structure', () => {
  it('en consultation, montre l\'agrégat, ses Value objects et les références (retirée signalée) sans outils d\'édition', () => {
    const w = mount(StructureDonnee, { global: { plugins: [i18n] }, props: props() })
    expect(w.text()).toContain('Racine de l\'agrégat')
    expect(w.findAll('.vo')).toHaveLength(4)
    expect(w.text()).toContain('Commande')
    expect(w.text()).toContain('Contrat')
    expect(w.text()).toContain('retirée')
    expect(w.find('.palette').exists()).toBe(false)
  })
  it('sans droit d\'écriture servi, aucun bouton « Modifier la structure »', () => {
    const w = mount(StructureDonnee, { global: { plugins: [i18n] }, props: props({ peutModifier: false }) })
    expect(w.findAll('button').some((b) => b.text().includes('Modifier la structure'))).toBe(false)
    expect(w.findAll('button').some((b) => b.text().includes('Enregistrer') || b.text().includes('Fermer'))).toBe(false)
  })
  it('à l\'envoi, les libellés sont rognés et les attributs vides retirés', () => {
    const s: Structure = { attributs: [' Statut ', '  '], valueObjects: [{ cle: 'a', nom: ' Adresse ', cardinalite: 'un', attributs: ['', 'Rue'] }], references: ['DM-02'] }
    expect(pourEnvoi(s)).toEqual({ attributs: ['Statut'], valueObjects: [{ cle: 'a', nom: 'Adresse', cardinalite: 'un', attributs: ['Rue'] }], references: ['DM-02'] })
  })
  it('en édition, ajoute un Value object et n\'émet qu\'à « Enregistrer »', async () => {
    const w = mount(StructureDonnee, { global: { plugins: [i18n] }, props: props() })
    await bouton(w, 'Modifier la structure').trigger('click')
    expect(w.find('.palette').exists()).toBe(true)
    await w.find('.palette button').trigger('click')
    expect(w.findAll('.vo')).toHaveLength(5)
    expect(w.emitted('enregistrer')).toBeUndefined()
    await bouton(w, 'Enregistrer').trigger('click')
    const emis = w.emitted('enregistrer')?.[0]?.[0] as Structure
    expect(emis.valueObjects).toHaveLength(5)
    expect(emis.references).toEqual(['DM-02', 'DM-03'])
  })
  it('une structure vide propose le brouillon de départ en édition, sans rien émettre', async () => {
    const w = mount(StructureDonnee, { global: { plugins: [i18n] }, props: props({ structure: { attributs: [], valueObjects: [], references: [] }, refs: [] }) })
    await bouton(w, 'Modifier la structure').trigger('click')
    expect(w.findAll('.vo')).toHaveLength(1)
    expect(w.text()).toContain('Identifiant client (clé)')
    expect(w.emitted('enregistrer')).toBeUndefined()
  })
  it('l\'erreur de l\'envoi est affichée et l\'édition reste ouverte', async () => {
    const w = mount(StructureDonnee, { global: { plugins: [i18n] }, props: props() })
    await bouton(w, 'Modifier la structure').trigger('click')
    await w.setProps({ envoi: true })
    await w.setProps({ envoi: false, erreur: 'Modifié entre-temps' })
    expect(w.text()).toContain('Modifié entre-temps')
    expect(w.find('.palette').exists()).toBe(true)
  })
  it('un envoi réussi referme l\'édition et le dit', async () => {
    const w = mount(StructureDonnee, { global: { plugins: [i18n] }, props: props() })
    await bouton(w, 'Modifier la structure').trigger('click')
    await w.setProps({ envoi: true })
    await w.setProps({ envoi: false })
    expect(w.find('.palette').exists()).toBe(false)
    expect(w.text()).toContain('Structure enregistrée')
  })
})

describe('vue Ensemble', () => {
  const fiche = {
    id: 'DM-1', titre: 'Client', domaine: 'Ventes',
    circulation: {
      elements: [el('donnee', 'Client', null), el('app_1', 'CRM', 'APP-001'), el('app_2', 'ERP', 'APP-002')],
      relations: [{ de: 'app_1', vers: 'donnee', libelle: 'Crée', technologie: '', mode: null }, { de: 'donnee', vers: 'app_2', libelle: 'Lit', technologie: '', mode: null }],
      revision: 1, genese: null, maitres: ['app_1'], disposition: {}, roles: ['cree', 'lit'],
    },
    structure: SERVIE,
  } as unknown as FicheDonneeMaitreApi
  const monter = (f: FicheDonneeMaitreApi) => mount(VueEnsemble, { global: { plugins: [i18n], stubs: { NuxtLink: { template: '<a><slot /></a>' } } }, props: { fiche: f } })
  it('classe les applications selon leur rôle et montre pétales, références et « référencée par »', () => {
    const w = monter(fiche)
    const t = w.text()
    expect(t).toContain('CRM')
    expect(t).toContain('★ Maître')
    expect(t).toContain('ERP')
    expect(t).toContain('Identité')
    expect(t).toContain('Commande')
    expect(t).toContain('DM-03 · retirée')
    expect(w.findAll('.petale')).toHaveLength(4)
    expect(w.find('[data-testid="referencee-par"]').text()).toContain('Facture')
  })
  it('une référence disparue est dite introuvable ; un pétale s\'ouvre au clavier (Entrée, Espace)', async () => {
    const w = monter({ ...fiche, structure: { ...SERVIE, references: [{ id: 'DM-09', titre: null, statut: null }] } } as FicheDonneeMaitreApi)
    expect(w.text()).toContain('DM-09 · introuvable')
    const petale = w.find('g[role="button"]')
    await petale.trigger('keydown', { key: ' ' })
    await petale.trigger('keydown', { key: 'Enter' })
    expect(w.emitted('ouvrir-vo')).toEqual([['identite'], ['identite']])
    expect(w.find('svg').attributes('role')).toBe('group')
  })
  it('dit qu\'aucune autre donnée ne la cite', () => {
    const w = monter({ ...fiche, structure: { ...SERVIE, referenceePar: [] } } as FicheDonneeMaitreApi)
    expect(w.find('[data-testid="referencee-par"]').text()).toContain('Aucune autre donnée')
  })
})

describe('vue Structure : annuler et glisser-déposer', () => {
  it('« Annuler » défait le dernier geste', async () => {
    const w = mount(StructureDonnee, { global: { plugins: [i18n] }, props: props() })
    await bouton(w, 'Modifier la structure').trigger('click')
    await w.find('.palette button').trigger('click')
    expect(w.findAll('.vo')).toHaveLength(5)
    await bouton(w, 'Annuler').trigger('click')
    expect(w.findAll('.vo')).toHaveLength(4)
  })
  it('un Value object glissé sur la toile est ajouté', async () => {
    const w = mount(StructureDonnee, { global: { plugins: [i18n] }, props: props() })
    await bouton(w, 'Modifier la structure').trigger('click')
    await w.find('.toile').trigger('drop', { dataTransfer: { getData: () => 'vo' } })
    expect(w.findAll('.vo')).toHaveLength(5)
  })
  it('le zoom et « Ouvrir en grand » sont dans la barre', async () => {
    const w = mount(StructureDonnee, { global: { plugins: [i18n] }, props: props() })
    expect(w.find('.niveau').text()).toBe('100 %')
    await w.find('button[aria-label="Agrandir"]').trigger('click')
    expect(w.find('.niveau').text()).toBe('125 %')
    await w.find('[data-testid="graphe-ouvrir-en-grand"]').trigger('click')
    expect(w.find('section.structure').classes()).toContain('plein')
  })
})
