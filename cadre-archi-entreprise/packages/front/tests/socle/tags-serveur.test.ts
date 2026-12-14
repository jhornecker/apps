import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import { ref } from 'vue'
import tags from '~/locales/fr/tags.json'
import enjeux from '~/locales/fr/enjeux.json'
import OngletTags from '~/components/parametrage/OngletTags.vue'
import FenetreEnjeuxServis from '~/components/fiches/FenetreEnjeuxServis.vue'
import { codeEnjeu, corpsLienEnjeu } from '~/utils/enjeux-servis'
import { useTagsParc } from '~/composables/useTagsParc'

const i18n = createI18n({ legacy: false, locale: 'fr', messages: { fr: { tags, enjeux, action: { lien: { retirer: 'Retirer' } }, erreur: { generique: 'Erreur' } } }, missingWarn: false, fallbackWarn: false })
const Dialogue = { template: '<div><slot /><slot name="pied" /></div>', methods: { fermer() { /* stub */ } } }
const Carte = { template: '<div><slot /></div>' }
const LISTE = [{ id: 'INI-001', tags: ['Impact : finance', 'Nature : obligatoire'] }, { id: 'INI-002', tags: ['Impact : logistique'] }]

describe('useTagsParc : une seule lecture, les tags viennent de la liste', () => {
  it('lit la liste des initiatives sans lire aucune fiche', async () => {
    const lire = vi.fn(async () => LISTE)
    vi.stubGlobal('useApi', () => ({ lire, ecrire: vi.fn() }))
    const { parc, charger } = useTagsParc()
    await charger(true)
    expect(lire).toHaveBeenCalledTimes(1)
    expect(lire).toHaveBeenCalledWith('objets?type=initiative')
    expect(parc.value['INI-002']).toEqual(['Impact : logistique'])
  })
})

describe('Paramétrage › Tags : un seul appel transformerTags', () => {
  const monter = (ecrire: ReturnType<typeof vi.fn>) => {
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(async () => LISTE), ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: () => true, etat: ref({ chargee: true, connecte: true, nom: null, roles: ['architecte'] }) }))
    return mount(OngletTags, { global: { plugins: [i18n], stubs: { Dialogue, Carte } } })
  }
  const ouvrirRenommer = async (w: ReturnType<typeof monter>, valeur: string): Promise<void> => {
    await w.findAll('button').find((b) => b.text().includes(tags.parametrage.renommer))?.trigger('click')
    await flushPromises()
    await w.find('#tag-saisie').setValue(valeur)
    w.findComponent(Dialogue).vm.$emit('soumet')
    await flushPromises()
  }
  it('renomme une famille en une commande et affiche le bilan rendu par le serveur', async () => {
    const ecrire = vi.fn(async () => ({ modifies: 1 }))
    const w = monter(ecrire)
    await flushPromises()
    await ouvrirRenommer(w, 'Effet')
    expect(ecrire).toHaveBeenCalledTimes(1)
    expect(ecrire).toHaveBeenCalledWith('commandes/transformerTags', 'POST', { type: 'initiative', transformation: { type: 'renommer_famille', de: 'Impact', vers: 'Effet' } })
    expect(w.find('[role="status"]').text()).toContain('1')
  })
  it('un refus du serveur est affiché et rien n\'est annoncé comme fait', async () => {
    const ecrire = vi.fn(async () => { throw Object.assign(new Error('x'), { statusCode: 403, data: { erreur: { code: 'non_autorise' } } }) })
    const w = monter(ecrire)
    await flushPromises()
    await ouvrirRenommer(w, 'Effet')
    expect(ecrire).toHaveBeenCalledTimes(1)
    expect(w.find('[role="status"]').exists()).toBe(false)
  })
})

describe('enjeux servis : lecture et écriture par les vraies routes', () => {
  it('un code nul s\'affiche par l\'ID ; le corps de gererLien porte le lien « sert »', () => {
    expect(codeEnjeu({ id: 'ENJ-03', code: null })).toBe('ENJ-03')
    expect(codeEnjeu({ id: 'ENJ-03', code: 'O1.2' })).toBe('O1.2')
    expect(corpsLienEnjeu('INI-001', 'ENJ-02', 'ajouter')).toEqual({ id: 'INI-001', action: 'ajouter', lien: { type: 'sert', cible: 'ENJ-02' } })
  })

  it('la fenêtre émet une commande gererLien par ajout et par retrait', async () => {
    const ecrire = vi.fn(async () => ({}))
    const arbre = { strategiques: [{ id: 'ENJ-01', code: 'S1', titre: 'Un', operationnels: [{ id: 'ENJ-02', code: 'O1.1', titre: 'Deux' }] }] }
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(async () => arbre), ecrire }))
    const lignes = [{ id: 'ENJ-01', code: 'S1', titre: 'Un', niveau: 'strategique' as const, statut: 'valide', lien: 'direct' as const }]
    const w = mount(FenetreEnjeuxServis, { props: { initiative: 'INI-001', titre: 'Essai', lignes }, global: { plugins: [i18n], stubs: { Dialogue } } })
    await flushPromises()
    const cases = w.findAll('input[type="checkbox"]')
    await cases[0]?.setValue(false)
    await cases[1]?.setValue(true)
    const dlg = w.findComponent(Dialogue)
    dlg.vm.$emit('soumet')
    await flushPromises()
    expect(ecrire.mock.calls).toEqual([
      ['commandes/gererLien', 'POST', { id: 'INI-001', action: 'ajouter', lien: { type: 'sert', cible: 'ENJ-02' } }],
      ['commandes/gererLien', 'POST', { id: 'INI-001', action: 'retirer', lien: { type: 'sert', cible: 'ENJ-01' } }],
    ])
  })
})

describe('liste des initiatives : export produit par le serveur', () => {
  it('envoie les colonnes affichées et les filtres à exports/liste, sans aucune ligne, puis télécharge le fichier reçu', async () => {
    const declencher = vi.fn()
    vi.doMock('~/utils/telechargement', () => ({ declencherTelechargement: declencher, octetsDepuisBase64: (b: string) => Uint8Array.from(atob(b), (c) => c.codePointAt(0) as number) }))
    vi.resetModules()
    const { default: ListeInitiatives } = await import('~/components/socle/ListeInitiatives.vue')
    const ecrire = vi.fn(async () => ({ nom: 'initiatives-2026-12-10.csv', type: 'text/csv; charset=utf-8', contenuBase64: btoa('a;b'), taille: 3, lignes: 2 }))
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(async (c: string) => (c.startsWith('enjeux-servis') ? { lignes: [] } : LISTE)), ecrire }))
    const ListeObjets = { template: '<div><slot name="outils" /></div>', emits: ['affichage'] }
    const w = mount(ListeInitiatives, { global: { plugins: [i18n], stubs: { ListeObjets, BandeauDoublonsInitiatives: true } } })
    await flushPromises()
    w.findComponent(ListeObjets).vm.$emit('affichage', {
      colonnes: [{ cle: 'id', libelle: 'ID' }, { cle: 'titre', libelle: 'Titre' }, { cle: 'tag_0', libelle: 'Impact' }, { cle: 'statutTexte', libelle: 'Statut' }],
      lignes: [{ id: 'INI-001' }],
      requete: { statut: 'en_cours', filtres: { portefeuille: 'data' } },
    })
    const declencheurs = w.findAll('button.declencheur')
    await declencheurs[declencheurs.length - 1]?.trigger('click')
    await w.findAll('button.choix').find((b) => b.text().includes('CSV'))?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledTimes(1)
    const [chemin, methode, corps] = ecrire.mock.calls[0] as unknown as [string, string, Record<string, unknown>]
    expect([chemin, methode]).toEqual(['exports/liste', 'POST'])
    expect(corps).toEqual({ type: 'initiative', format: 'csv', colonnes: ['id', 'titre', 'tag:Impact', 'statut'], statut: 'en_cours', filtres: { portefeuille: 'data' } })
    expect(declencher).toHaveBeenCalledWith('initiatives-2026-12-10.csv', 'text/csv; charset=utf-8', expect.any(Uint8Array))
    vi.doUnmock('~/utils/telechargement')
  })
})
