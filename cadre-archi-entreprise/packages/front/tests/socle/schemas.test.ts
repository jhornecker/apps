import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import OngletSchemas from '~/components/fiches/OngletSchemas.vue'
import SchemaSvg from '~/components/schemas/SchemaSvg.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import Chargement from '~/components/socle/Chargement.vue'
import { creerI18n } from '~/i18n/options'
import { contenuEditable, couper, lireContenu, points, type DispositionApi, type VueSchemaApi } from '~/utils/schemas'

const DISPOSITION: DispositionApi = {
  largeur: 800, hauteur: 300,
  noeuds: [
    { cle: 'u', nom: 'Distributeur <img src=x onerror=alert(1)>', type: 'personne', description: '', technologies: '', interne: false, x: 40, y: 100, l: 220, h: 92 },
    { cle: 's', nom: 'Portail', type: 'systeme', description: 'progiciel', technologies: '', interne: true, x: 400, y: 100, l: 220, h: 92 },
  ],
  perimetre: { x: 380, y: 60, l: 260, h: 170 },
  liens: [{ de: 'u', vers: 's', libelle: 'utilise', technologie: 'HTTPS', mode: null, x1: 260, y1: 146, x2: 400, y2: 146, via: null, lx: 330, ly: 146 }],
}
const SOURCE = {
  niveau: 'c1', titre: 'C1 · Portail', origine: 'assistant', genereLe: '2026-11-29', face: 'actuel', genese: null, revision: 2,
  elements: [{ cle: 's', nom: 'Portail', type: 'systeme', description: '', application: null, technologies: '', x: null, y: null }], relations: [],
} as const
const VUE: VueSchemaApi = {
  source: SOURCE as never, disposition: DISPOSITION,
  pptx: { nom: 'schema-c1-INI-001.pptx', chemin: 'documents/INI-001/0001.pptx', ajoutePar: 'a.durand', date: '2026-11-29' },
  fichierSource: { nom: 'schema-c1-INI-001.source.md', chemin: 'documents/INI-001/0002.md', ajoutePar: 'a.durand', date: '2026-11-29' },
  revision: 2, derniereVersion: { genese: { origine: 'assistant', le: '2026-11-29' }, le: '2026-11-29', origine: 'assistant', par: 'a.durand' }, cible: null, ecart: null,
}

const appels: { url: string; corps?: unknown }[] = []
let reponses: Record<string, unknown> = {}
/** Réponses des écritures par « MÉTHODE chemin » (une lecture et une écriture peuvent partager un chemin). */
let ecritures: Record<string, unknown> = {}
let roles: string[] = ['architecte']
beforeEach(() => {
  appels.length = 0
  ecritures = {}
  reponses = { 'initiatives/INI-001/schemas/c1': { schema: VUE }, 'initiatives/INI-001/schemas/c2': { schema: null } }
  roles = ['architecte']
  vi.stubGlobal('useApi', () => ({
    lire: async (chemin: string) => reponses[chemin],
    ecrire: async (chemin: string, methode: string, corps: unknown) => {
      appels.push({ url: methode === 'POST' ? chemin : `${methode} ${chemin}`, corps })
      const r = ecritures[`${methode} ${chemin}`] ?? reponses[chemin]
      if (r instanceof Error) throw r
      return r
    },
  }))
  vi.stubGlobal('useSession', () => ({ aRole: (...r: string[]) => r.some((x) => roles.includes(x)) }))
  vi.stubGlobal('useFormat', () => ({ date: (d: string) => d }))
})

const monter = () => mount(OngletSchemas, { props: { id: 'INI-001' }, global: { plugins: [creerI18n()], components: { Carte, EtatVide, Chargement } } })

describe('utils des schémas', () => {
  it('points : avec et sans point de passage ; coupe ; contenu éditable', () => {
    expect(points(DISPOSITION.liens[0] as never)).toBe('260,146 400,146')
    expect(points({ ...(DISPOSITION.liens[0] as object), via: { x: 330, y: 20 } } as never)).toBe('260,146 330,20 400,146')
    expect(couper('abcdef', 4)).toBe('abc…')
    expect(JSON.parse(contenuEditable(SOURCE as never))).toEqual({ elements: SOURCE.elements, relations: [] })
  })
  it('lireContenu : JSON avec elements et relations seulement', () => {
    expect(lireContenu('{"elements":[],"relations":[]}')).toEqual({ elements: [], relations: [] })
    for (const t of ['{oops', '[]', '{"elements":1,"relations":[]}', 'null']) expect(lireContenu(t)).toBeNull()
  })
})

describe('SchemaSvg', () => {
  it('dessine formes, relation fléchée et périmètre ; le texte est échappé (aucun HTML injecté)', () => {
    const w = mount(SchemaSvg, { props: { disposition: DISPOSITION, titre: 'C1' }, global: { plugins: [creerI18n()] } })
    expect(w.findAll('g.element')).toHaveLength(2)
    expect(w.findAll('polyline')).toHaveLength(1)
    expect(w.find('g.perimetre text').text()).toBe('Système étudié')
    expect(w.find('polyline').attributes('marker-end')).toMatch(/^url\(#fleche-/)
    expect(w.find('img').exists()).toBe(false)
    expect(w.html()).not.toContain('<img')
    expect(w.text()).toContain('[Personne]')
    expect(w.html()).not.toMatch(/style="/)
  })
})

describe('OngletSchemas', () => {
  it('affiche le C1 conservé (aperçu, liens de téléchargement) et un état vide pour le C2', async () => {
    const w = monter()
    await flushPromises()
    expect(w.findAll('svg.schema')).toHaveLength(1)
    const liens = w.findAll('a').map((a) => a.attributes('href'))
    expect(liens).toContain('/api/objects/INI-001/documents?chemin=documents%2FINI-001%2F0001.pptx')
    expect(w.text()).toContain('Aucun schéma pour l\'instant')
    expect(w.text()).toContain('Régénérer avec l\'assistant')
    expect(w.text()).toContain('Générer')
  })

  it('génère : envoie la précision, recharge, signale le mode dégradé', async () => {
    reponses['commandes/genererSchema'] = { degrade: true, source: SOURCE, pieces: [] }
    const w = monter()
    await flushPromises()
    const zone = w.findAll('textarea')[1] // précision du C2 (le C1 a la sienne en premier)
    await zone?.setValue('  s\'appuie sur le CRM ')
    const bouton = w.findAll('button').find((b) => b.text() === 'Générer')
    await bouton?.trigger('click')
    await flushPromises()
    expect(appels).toEqual([{ url: 'commandes/genererSchema', corps: { initiative: 'INI-001', niveau: 'c2', precision: 's\'appuie sur le CRM' } }])
    expect(w.text()).toContain('squelette pré-rempli des faits')
    expect(w.emitted('change')).toHaveLength(1)
  })

  it('redessine sans IA, et ouvre l\'éditeur graphique du schéma', async () => {
    reponses['commandes/regenererSchema'] = { degrade: false, source: SOURCE, pieces: [] }
    const w = monter()
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Redessiner depuis la source')?.trigger('click')
    await flushPromises()
    expect(appels[0]).toEqual({ url: 'commandes/regenererSchema', corps: { initiative: 'INI-001', niveau: 'c1' } })
    // La source ne se saisit plus en JSON : l'éditeur graphique s'ouvre (le contenu enregistré est testé dans editeur-schema.test.ts).
    await w.findAll('button').find((b) => b.text() === 'Modifier le schéma')?.trigger('click')
    await flushPromises()
    expect(w.find('[role="dialog"]').exists()).toBe(true)
    expect(w.find('textarea.json').exists()).toBe(false)
  })

  it('enregistre depuis l\'éditeur : PATCH avec la révision lue, positions comprises, puis relecture et fermeture', async () => {
    ecritures['PATCH initiatives/INI-001/schemas/c1'] = { source: SOURCE, pieces: [], revision: 3 }
    const w = monter()
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Modifier le schéma')?.trigger('click')
    await flushPromises()
    await w.findAll('g.element')[0]?.trigger('keydown', { key: 'ArrowRight' })
    await w.findAll('button').find((b) => b.text() === 'Enregistrer')?.trigger('click')
    await flushPromises()
    expect(appels).toHaveLength(1)
    expect(appels[0]?.url).toBe('PATCH initiatives/INI-001/schemas/c1')
    expect(appels[0]?.corps).toMatchObject({ face: 'actuel', revision: 2, contenu: { elements: [{ cle: 's', technologies: '' }] } })
    expect(w.find('[role="dialog"]').exists()).toBe(false)
    expect(w.emitted('change')).toHaveLength(1)
  })

  it('conflit de version (409) : message clair, l\'éditeur reste ouvert et propose de recharger', async () => {
    ecritures['PATCH initiatives/INI-001/schemas/c1'] = Object.assign(new Error('x'), { statusCode: 409, data: { erreur: { code: 'conflit_version', revision: 5, par: 'm.martin' } } })
    const w = monter()
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Modifier le schéma')?.trigger('click')
    await flushPromises()
    await w.findAll('g.element')[0]?.trigger('keydown', { key: 'ArrowRight' })
    await w.findAll('button').find((b) => b.text() === 'Enregistrer')?.trigger('click')
    await flushPromises()
    expect(w.find('[role="dialog"]').exists()).toBe(true)
    expect(w.get('p.erreurs').text()).toContain('modifié par quelqu\'un d\'autre')
    await w.findAll('button').find((b) => b.text() === 'Recharger la dernière version')?.trigger('click')
    await flushPromises()
    expect(w.find('p.erreurs').exists()).toBe(false)
  })

  it('« Dernière version » : genèse, dernière écriture et auteur composés de ce que le serveur sert', async () => {
    reponses['initiatives/INI-001/schemas/c1'] = { schema: { ...VUE, derniereVersion: { genese: { origine: 'assistant', le: '2026-11-29' }, le: '2026-12-02', origine: 'manuel', par: 'a.durand' } } }
    const w = monter()
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Modifier le schéma')?.trigger('click')
    await flushPromises()
    expect(w.text()).toMatch(/Générée par l'assistant le .*, modifiée à la main le .* \(a\.durand\)\./)
  })

  it('affiche l\'erreur du serveur traduite', async () => {
    reponses['commandes/genererSchema'] = Object.assign(new Error('x'), { statusCode: 422, data: { erreur: { code: 'validation', detail: 'sortie_assistant_invalide' } } })
    const w = monter()
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Générer')?.trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('réponse inutilisable')
  })

  it('lecture seule hors architecte : aucun bouton, aperçu et téléchargements visibles', async () => {
    roles = ['lecteur']
    const w = monter()
    await flushPromises()
    expect(w.findAll('button')).toHaveLength(0)
    expect(w.findAll('svg.schema')).toHaveLength(1)
  })
})


import GenererDossier from '~/components/fiches/GenererDossier.vue'

describe('GenererDossier', () => {
  const monterD = () => mount(GenererDossier, { props: { id: 'INI-001' }, global: { plugins: [creerI18n()], components: { Carte } } })
  it('génère un format, annonce la version, signale le dégradé et prévient la fiche', async () => {
    reponses['commandes/genererDossier'] = { degrade: true, version: 2, piece: { nom: 'dossier-INI-001-v2.docx' } }
    const w = monterD()
    await w.findAll('button').find((b) => b.text() === 'Générer le dossier (docx)')?.trigger('click')
    await flushPromises()
    expect(appels).toEqual([{ url: 'commandes/genererDossier', corps: { initiative: 'INI-001', format: 'docx' } }])
    expect(w.text()).toContain('Version 2 générée : dossier-INI-001-v2.docx')
    expect(w.text()).toContain('faits mis en forme')
    expect(w.emitted('change')).toHaveLength(1)
  })
  it('affiche l\'erreur traduite', async () => {
    reponses['commandes/genererDossier'] = Object.assign(new Error('x'), { statusCode: 422, data: { erreur: { code: 'validation', detail: 'trop_de_versions' } } })
    const w = monterD()
    await w.findAll('button')[0]?.trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('99 versions')
  })
})
