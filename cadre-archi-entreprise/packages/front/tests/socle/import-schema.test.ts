import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { creerI18n } from '~/i18n/options'
import { boitesLibres, boitesRapprochees, compterDiapositives, depasse, genreDe, tailleLisible, versBase64 } from '~/utils/import-schema'
import type { PropositionImportApi, VueSchemaApi } from '~/utils/schemas'

const el = (cle: string, type: string, nom: string, application: string | null = null, x = 40, y = 40) => ({ cle, nom, type, description: '', application, technologies: '', x, y })
const PROPOSITION: PropositionImportApi = {
  contenu: {
    elements: [el('dist', 'personne', 'Distributeur'), el('portail', 'application', 'Portail web', 'APP-031', 300), el('suivi', 'externe', 'Outil de suivi', null, 600), el('base', 'base', 'Base portail')],
    relations: [{ de: 'dist', vers: 'portail', libelle: 'Commande', technologie: 'HTTPS', mode: null }],
  },
  marques: {}, rapprochees: ['portail'], explication: 'Formes reliées reprises avec leur position.',
}

/** Archive zip minimale : seul le répertoire central compte pour compter les diapositives. */
const zip = (noms: string[]): Uint8Array => {
  const enc = new TextEncoder()
  const parties = noms.map((n) => {
    const b = new Uint8Array(46 + n.length)
    const v = new DataView(b.buffer)
    v.setUint32(0, 0x02014b50, true)
    v.setUint16(28, n.length, true)
    b.set(enc.encode(n), 46)
    return b
  })
  const taille = parties.reduce((s, p) => s + p.length, 0)
  const fin = new Uint8Array(22)
  const v = new DataView(fin.buffer)
  v.setUint32(0, 0x06054b50, true)
  v.setUint16(10, noms.length, true)
  v.setUint32(12, taille, true)
  v.setUint32(16, 0, true)
  return Uint8Array.from([...parties.flatMap((p) => [...p]), ...fin])
}

describe('import d\'un fichier : utilitaires', () => {
  it('reconnaît le genre par l\'extension et applique les plafonds 5 Mo / 20 Mo', () => {
    expect([genreDe('a.PNG'), genreDe('b.jpg'), genreDe('c.jpeg'), genreDe('d.pptx'), genreDe('e.pdf'), genreDe('sans')]).toEqual(['png', 'jpeg', 'jpeg', 'pptx', null, null])
    expect([depasse('png', 5 * 1024 * 1024), depasse('png', 5 * 1024 * 1024 + 1), depasse('pptx', 20 * 1024 * 1024), depasse('pptx', 20 * 1024 * 1024 + 1)]).toEqual([false, true, false, true])
    expect([tailleLisible(2_516_582), tailleLisible(40_000)]).toEqual([{ valeur: '2,4', unite: 'mo' }, { valeur: '39', unite: 'ko' }])
  })

  it('encode en base64 sans limite de pile, compte les diapositives du répertoire central', () => {
    expect(versBase64(new Uint8Array([72, 105]))).toBe('SGk=')
    expect(versBase64(new Uint8Array(300_000).fill(65)).length).toBe(400_000)
    expect(compterDiapositives(zip(['[Content_Types].xml', 'ppt/slides/slide1.xml', 'ppt/slides/slide2.xml', 'ppt/slides/_rels/slide1.xml.rels', 'ppt/slideLayouts/slideLayout1.xml']))).toBe(2)
    expect(compterDiapositives(zip(['a.xml']))).toBeNull()
    expect(compterDiapositives(new Uint8Array([1, 2, 3]))).toBeNull()
  })

  it('rapprochées : celles du serveur ; libres : application ou système externe sans fiche', () => {
    expect(boitesRapprochees(PROPOSITION)).toEqual([{ cle: 'portail', nom: 'Portail web', application: 'APP-031' }])
    expect(boitesLibres(PROPOSITION).map((b) => b.cle)).toEqual(['suivi'])
  })
})

const vue = (): VueSchemaApi => ({
  source: {
    niveau: 'c2', titre: 'C2 · Portail', origine: 'manuel', genereLe: '2026-12-13', face: 'actuel', genese: null, revision: 3,
    elements: [el('web', 'application', 'WEB', null, 410, 40), el('api', 'composant', 'API', null, 410, 300)],
    relations: [{ de: 'web', vers: 'api', libelle: 'Appelle', technologie: '', mode: null }],
  },
  disposition: { largeur: 900, hauteur: 600, noeuds: [], perimetre: null, liens: [] }, pptx: null, fichierSource: { nom: 's.md', chemin: 's.md', ajoutePar: 'a.durand', date: '2026-12-13' },
  revision: 3, derniereVersion: { genese: { origine: 'assistant', le: '2026-12-12' }, le: '2026-12-13', origine: 'manuel', par: 'a.durand' }, cible: null, ecart: null,
})

describe('EditeurSchema : refaire depuis un fichier', () => {
  const monter = async (ecrire: (...a: unknown[]) => unknown, lire: (...a: unknown[]) => unknown = async () => ({ actif: true })) => {
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    const { default: EditeurSchema } = await import('~/components/schemas/EditeurSchema.vue')
    return mount(EditeurSchema, { props: { vue: vue(), niveau: 'c2', occupe: false, erreur: '', meta: '', initiative: 'INI-001', titreInitiative: 'Portail', niveauxDispo: { c1: true, c2: true } }, global: { plugins: [creerI18n()], stubs: { RechercheApplication: true } } })
  }
  const bouton = (w: Awaited<ReturnType<typeof monter>>, texte: string) => w.findAll('button').filter((b) => b.text() === texte)[0] ?? w.get('nope')
  const deposer = async (w: Awaited<ReturnType<typeof monter>>, fichier: File) => {
    const entree = w.get('input[type="file"]')
    Object.defineProperty(entree.element, 'files', { value: [fichier], configurable: true })
    await entree.trigger('change')
  }
  const IMPORT = '⇪ Importer une image ou une diapo'
  const png = (): File => new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'schema.png', { type: 'image/png' })

  it('ouvre le panneau, envoie l\'image en base64 avec la consigne, montre la proposition en aperçu puis Appliquer la garde et Annuler la défait', async () => {
    const ecrire = vi.fn(async () => PROPOSITION)
    const w = await monter(ecrire)
    await vi.waitFor(() => expect(bouton(w, IMPORT).attributes('disabled')).toBeUndefined())
    await bouton(w, IMPORT).trigger('click')
    expect(w.text()).toContain('Refaire depuis un fichier')
    expect(w.text()).toContain('Le fichier n\'est pas conservé')
    expect(bouton(w, 'Lire et proposer').attributes('disabled')).toBeDefined()
    await deposer(w, png())
    await vi.waitFor(() => expect(w.text()).toContain('schema.png'))
    await w.get('textarea').setValue('Ignorer les légendes')
    await bouton(w, 'Lire et proposer').trigger('click')
    await vi.waitFor(() => expect(w.text()).toContain('Proposition de l\'assistant'))
    expect(ecrire).toHaveBeenCalledWith('commandes/reconstruireSchemaDepuisFichier', 'POST', { initiative: 'INI-001', niveau: 'c2', fichier: 'iVBORw==', consigne: 'Ignorer les légendes' })
    expect(w.text()).toContain('Portail web → APP-031')
    expect(w.text()).toContain('Outil de suivi : aucune application de ce nom')
    expect(w.text()).toContain('2 boîtes et 1 flux aujourd\'hui')
    expect(w.findAll('g.element')).toHaveLength(4)
    await bouton(w, 'Appliquer').trigger('click')
    expect(w.text()).not.toContain('Proposition de l\'assistant')
    expect(w.findAll('g.element')).toHaveLength(4)
    expect(bouton(w, 'Enregistrer').attributes('disabled')).toBeUndefined()
    await w.findAll('button').filter((b) => b.text().includes('Annuler'))[0]?.trigger('click')
    await nextTick()
    expect(w.findAll('g.element')).toHaveLength(2)
  })

  it('Refuser rend la face d\'avant sans pas d\'historique ; une diapositive pptx est choisie parmi celles du fichier', async () => {
    const ecrire = vi.fn(async () => PROPOSITION)
    const w = await monter(ecrire)
    await bouton(w, IMPORT).trigger('click')
    const pptx = new File([new Uint8Array(zip(['ppt/slides/slide1.xml', 'ppt/slides/slide2.xml', 'ppt/slides/slide3.xml']))], 'flux.pptx')
    await deposer(w, pptx)
    await vi.waitFor(() => expect(w.text()).toContain('3 diapositives'))
    expect(w.findAll('#import-diapo option')).toHaveLength(3)
    await w.get('#import-diapo').setValue('3')
    await bouton(w, 'Lire et proposer').trigger('click')
    await vi.waitFor(() => expect(w.text()).toContain('Lu dans flux.pptx, diapositive 3.'))
    expect(ecrire).toHaveBeenCalledWith('commandes/reconstruireSchemaDepuisFichier', 'POST', expect.objectContaining({ diapositive: 3 }))
    await bouton(w, 'Refuser').trigger('click')
    expect(w.findAll('g.element')).toHaveLength(2)
    expect(bouton(w, 'Enregistrer').attributes('disabled')).toBeDefined()
    expect(w.findAll('button').filter((b) => b.text().includes('Annuler'))[0]?.attributes('disabled')).toBeDefined()
  })

  it('refuse tout de suite un format inconnu ou un fichier trop gros ; le refus du serveur est expliqué', async () => {
    const ecrire = vi.fn(async () => { throw Object.assign(new Error('x'), { statusCode: 400, data: { erreur: { code: 'validation', detail: 'assistant_inactif' } } }) })
    const w = await monter(ecrire)
    await bouton(w, IMPORT).trigger('click')
    await deposer(w, new File(['x'], 'notes.pdf'))
    await vi.waitFor(() => expect(w.get('[role="alert"]').text()).toContain('Ce format n\'est pas pris en charge'))
    const gros = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'gros.png')
    await deposer(w, gros)
    await vi.waitFor(() => expect(w.get('[role="alert"]').text()).toContain('dépasse 5 Mo'))
    await deposer(w, png())
    await vi.waitFor(() => expect(w.text()).toContain('schema.png'))
    await bouton(w, 'Lire et proposer').trigger('click')
    await vi.waitFor(() => expect(w.get('[role="alert"]').text()).toContain('L\'assistant n\'est pas disponible'))
    expect(w.text()).not.toContain('Proposition de l\'assistant')
  })

  it('bouton grisé sans assistant (état connu), actif si l\'état est inconnu', async () => {
    const sans = await monter(vi.fn(), async () => ({ actif: false }))
    await vi.waitFor(() => expect(bouton(sans, IMPORT).attributes('disabled')).toBeDefined())
    const inconnu = await monter(vi.fn(), async () => { throw new Error('x') })
    await nextTick()
    expect(bouton(inconnu, IMPORT).attributes('disabled')).toBeUndefined()
  })
})
