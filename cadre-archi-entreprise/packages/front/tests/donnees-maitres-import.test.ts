import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'
import type { FicheDonneeMaitreApi } from '~/api/donnees-maitres.types'
import EditeurCirculation from '~/components/donnees-maitres/EditeurCirculation.vue'
import { messages } from '~/i18n/messages'
import type { PropositionImportApi } from '~/utils/schemas'

// Import d'une image dans la circulation (UX-E23 × UX-E22 lot 5) : l'aperçu remplace la face, les maîtres lus sont proposés cochés, rien n'est écrit. Données fictives.
const boite = (cle: string, nom: string, type: string, application: string | null, x: number, y: number) => ({ cle, nom, type, description: '', application, technologies: '', x, y })
const PROPOSITION: PropositionImportApi = {
  contenu: {
    elements: [boite('crm', 'CRM client', 'application', null, 40, 80), boite('portail', 'Portail distributeurs', 'application', 'APP-002', 400, 80), boite('donnee', 'Commande', 'systeme', null, 220, 280)],
    relations: [{ de: 'crm', vers: 'donnee', libelle: 'Crée', technologie: '', mode: null }],
  },
  marques: { maitre: ['crm'] }, rapprochees: ['portail'], explication: 'Deux boîtes lues.',
}
const geste = { permis: true, raison: null }
const fiche = (): FicheDonneeMaitreApi => ({
  id: 'DM-02', titre: 'Commande', description: '', resume: '', domaine: 'Ventes', statut: 'active', etat: 'unique', maitres: [], comptes: { cree: 0, modifie: 0, lit: 0 }, applications: 1,
  circulation: {
    elements: [boite('donnee', 'Commande', 'systeme', null, 320, 150), boite('erp', 'ERP', 'application', 'APP-001', 20, 180)], relations: [], revision: 3, genese: null, maitres: ['erp'],
    disposition: { noeuds: [], liens: [] } as never, roles: [],
  },
  cible: null, ecart: null, derniereVersion: { le: '2026-12-01', par: 'archi' }, gestes: { modifier: geste, enregistrer: geste, proposerMiseEnPage: geste, retirer: geste, restaurer: geste },
}) as unknown as FicheDonneeMaitreApi

type Interne = { imp: { choisir: (f: File) => Promise<void>; fichier: { value: unknown } }; maitres: string[] }

describe('éditeur de circulation : refaire depuis un fichier', () => {
  const ecrire = vi.fn(async (...args: unknown[]) => (args[0] === 'commandes/reconstruireCirculationDepuisFichier' ? PROPOSITION : {}))
  beforeEach(() => {
    ecrire.mockClear()
    vi.stubGlobal('useApi', () => ({
      lire: async (chemin: string) => (chemin.startsWith('chat') ? { actif: true } : chemin.startsWith('notation/parc') ? { lignes: [] } : []),
      ecrire, flux: async () => new Response(), oublier: () => undefined,
    }))
  })
  /** L'éditeur s'ouvre en consultation : « Modifier le graphe » passe en édition (comme les schémas C1/C2). */
  const monter = () => {
    const w = mount(EditeurCirculation, { global: { plugins: [createI18n({ legacy: false, locale: 'fr', messages })] }, props: { fiche: fiche() } })
    void w.findAll('button').find((b) => b.text().includes('Modifier le graphe'))?.trigger('click')
    return w
  }
  const interne = (w: ReturnType<typeof monter>): Interne => w.vm as unknown as Interne
  const bouton = (w: ReturnType<typeof monter>, texte: string) => w.findAll('button').find((b) => b.text().includes(texte))
  const proposer = async (w: ReturnType<typeof monter>) => {
    await bouton(w, 'Importer une image')?.trigger('click')
    await interne(w).imp.choisir(new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'schema.png', { type: 'image/png' }))
    await flushPromises()
    await bouton(w, 'Lire et proposer')?.trigger('click')
    await flushPromises()
  }

  it('le bouton ouvre le panneau d\'import commun ; la proposition va à la commande de la donnée', async () => {
    const w = monter()
    await flushPromises()
    expect(bouton(w, 'Importer une image')?.exists()).toBe(true)
    await proposer(w)
    expect(ecrire).toHaveBeenCalledWith('commandes/reconstruireCirculationDepuisFichier', 'POST', expect.objectContaining({ id: 'DM-02', fichier: expect.any(String) }))
    expect(w.text()).toContain('Deux boîtes lues.')
  })

  it('l\'aperçu remplace la face courante, les maîtres lus sont proposés cochés, rien n\'est enregistré', async () => {
    const w = monter()
    await flushPromises()
    await proposer(w)
    const toile = w.find('svg.toile').text()
    expect(toile).toContain('CRM client')
    expect(toile).not.toContain('ERP')
    expect(w.find('svg.toile').text()).toContain('★ Maître')
    expect(w.find('.note').text()).toContain('CRM client')
    expect(ecrire.mock.calls.filter((c) => c[0] === 'commandes/enregistrerCirculation')).toHaveLength(0)
  })

  it('« Refuser » rend l\'état et les cases d\'avant', async () => {
    const w = monter()
    await flushPromises()
    await proposer(w)
    await w.find('aside.proposition .boutons button:last-child').trigger('click')
    await flushPromises()
    const toile = w.find('svg.toile').text()
    expect(toile).toContain('ERP')
    expect(toile).not.toContain('CRM client')
    expect(w.find('svg.toile').text().match(/★ Maître/g)).toHaveLength(1)
    expect(w.find('aside.proposition').exists()).toBe(false)
  })

  it('« Appliquer » garde l\'aperçu et les cases ; enregistrer envoie le graphe et la case lue', async () => {
    const w = monter()
    await flushPromises()
    await proposer(w)
    await w.find('aside.proposition .boutons button.principal').trigger('click')
    await flushPromises()
    expect(w.find('aside.proposition').exists()).toBe(false)
    expect(w.find('svg.toile').text()).toContain('CRM client')
    await bouton(w, 'Enregistrer')?.trigger('click')
    await flushPromises()
    const envoi = ecrire.mock.calls.find((c) => c[0] === 'commandes/enregistrerCirculation')
    expect(envoi?.[2]).toMatchObject({ id: 'DM-02', face: 'actuel', revision: 3, maitres: ['crm'] })
  })
})
