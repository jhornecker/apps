import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createI18n } from 'vue-i18n'
import type { FicheDonneeMaitreApi } from '~/api/donnees-maitres.types'
import StructureDonnee from '~/components/donnees-maitres/StructureDonnee.vue'
import VueEnsemble from '~/components/donnees-maitres/VueEnsemble.vue'
import { messages } from '~/i18n/messages'
import { ajouterReference, ajouterValueObject, modifierValueObject, retirerReference, retirerValueObject, structureDe } from '~/utils/donnees-maitres-structure'

const bouton = (w: ReturnType<typeof mount>, texte: string) => {
  const b = w.findAll('button').find((x) => x.text().includes(texte))
  if (!b) throw new Error(`bouton introuvable : ${texte}`)
  return b
}
const i18n = createI18n({ legacy: false, locale: 'fr', messages })
const el = (cle: string, nom: string, application: string | null) => ({ cle, nom, type: application === null ? 'systeme' : 'application', description: '', application, technologies: '', x: 0, y: 0 })

describe('structure simulée d\'une donnée maître', () => {
  it('une donnée du jeu a ses Value objects ; une inconnue part d\'une identité seule', () => {
    expect(structureDe('Client').valueObjects.map((v) => v.nom)).toEqual(['Identité', 'Adresse', 'Contact', 'Consentement'])
    expect(structureDe('Truc inconnu').valueObjects.map((v) => v.nom)).toEqual(['Identité'])
  })
  it('les gestes d\'édition sont purs et ne touchent pas la structure d\'origine', () => {
    const s = structureDe('Client')
    const { structure, cle } = ajouterValueObject(s, 'Nouveau')
    expect(s.valueObjects).toHaveLength(4)
    expect(structure.valueObjects).toHaveLength(5)
    expect(modifierValueObject(structure, cle, { cardinalite: 'zero_n' }).valueObjects.at(-1)?.cardinalite).toBe('zero_n')
    expect(retirerValueObject(structure, cle).valueObjects).toHaveLength(4)
    expect(ajouterReference(ajouterReference(s, 'Produit'), 'Produit').references.filter((r) => r === 'Produit')).toHaveLength(1)
    expect(retirerReference(s, 'Commande').references).toEqual(['Contrat'])
  })
})

describe('vue Structure', () => {
  it('en consultation, montre l\'agrégat et ses Value objects sans outils d\'édition', () => {
    const w = mount(StructureDonnee, { global: { plugins: [i18n] }, props: { titre: 'Client', structure: structureDe('Client'), autres: ['Commande', 'Client'] } })
    expect(w.text()).toContain('Racine de l\'agrégat')
    expect(w.findAll('.vo')).toHaveLength(4)
    expect(w.text()).toContain('Value object')
    expect(w.find('.palette').exists()).toBe(false)
  })
  it('en édition, ajoute un Value object et ne garde la modification qu\'à « Enregistrer »', async () => {
    const w = mount(StructureDonnee, { global: { plugins: [i18n] }, props: { titre: 'Client', structure: structureDe('Client'), autres: [] } })
    await bouton(w, 'Modifier la structure').trigger('click')
    expect(w.find('.palette').exists()).toBe(true)
    await w.find('.palette button').trigger('click')
    expect(w.findAll('.vo')).toHaveLength(5)
    expect(w.emitted('update:structure')).toBeUndefined()
    await bouton(w, 'Enregistrer').trigger('click')
    const emis = w.emitted('update:structure')?.[0]?.[0] as { valueObjects: unknown[] }
    expect(emis.valueObjects).toHaveLength(5)
  })
})

describe('vue Ensemble', () => {
  it('classe les applications selon leur rôle et montre pétales et références', () => {
    const fiche = {
      id: 'DM-1', titre: 'Client', domaine: 'Ventes',
      circulation: {
        elements: [el('donnee', 'Client', null), el('app_1', 'CRM', 'APP-001'), el('app_2', 'ERP', 'APP-002')],
        relations: [{ de: 'app_1', vers: 'donnee', libelle: 'Crée', technologie: '', mode: null }, { de: 'donnee', vers: 'app_2', libelle: 'Lit', technologie: '', mode: null }],
        revision: 1, genese: null, maitres: ['app_1'], disposition: {}, roles: ['cree', 'lit'],
      },
    } as unknown as FicheDonneeMaitreApi
    const w = mount(VueEnsemble, { global: { plugins: [i18n] }, props: { fiche, structure: structureDe('Client') } })
    const t = w.text()
    expect(t).toContain('CRM')
    expect(t).toContain('★ Maître')
    expect(t).toContain('ERP')
    expect(t).toContain('Identité')
    expect(t).toContain('Commande')
    expect(w.findAll('.petale')).toHaveLength(4)
  })
})

describe('vue Structure : annuler et glisser-déposer', () => {
  it('« Annuler » défait le dernier geste', async () => {
    const w = mount(StructureDonnee, { global: { plugins: [i18n] }, props: { titre: 'Client', structure: structureDe('Client'), autres: ['Commande'] } })
    await bouton(w, 'Modifier la structure').trigger('click')
    await w.find('.palette button').trigger('click')
    expect(w.findAll('.vo')).toHaveLength(5)
    await bouton(w, 'Annuler').trigger('click')
    expect(w.findAll('.vo')).toHaveLength(4)
  })
  it('un Value object glissé sur la toile est ajouté', async () => {
    const w = mount(StructureDonnee, { global: { plugins: [i18n] }, props: { titre: 'Client', structure: structureDe('Client'), autres: [] } })
    await bouton(w, 'Modifier la structure').trigger('click')
    await w.find('.toile').trigger('drop', { dataTransfer: { getData: () => 'vo' } })
    expect(w.findAll('.vo')).toHaveLength(5)
  })
  it('le zoom et « Ouvrir en grand » sont dans la barre', async () => {
    const w = mount(StructureDonnee, { global: { plugins: [i18n] }, props: { titre: 'Client', structure: structureDe('Client'), autres: [] } })
    expect(w.find('.niveau').text()).toBe('100 %')
    await w.find('button[aria-label="Agrandir"]').trigger('click')
    expect(w.find('.niveau').text()).toBe('125 %')
    await w.find('[data-testid="graphe-ouvrir-en-grand"]').trigger('click')
    expect(w.find('section.structure').classes()).toContain('plein')
  })
})
