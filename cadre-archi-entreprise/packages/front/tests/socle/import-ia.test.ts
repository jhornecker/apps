import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref, watch } from 'vue'
import SignalAgent from '~/components/import/SignalAgent.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau from '~/components/socle/Tableau.vue'
import ZoneDepot from '~/components/socle/ZoneDepot.vue'
import { creerI18n } from '~/i18n/options'
import Page from '~/pages/import.vue'
import {
  circuitDuDepot, compter, filtrer, objetArbitrable, repartition, sansAlerte, validable, type LotApi, type ObjetImporteApi,
} from '~/utils/import'

const objet = (cle: string, type: string, titre: string, extra: Partial<ObjetImporteApi> = {}): ObjetImporteApi => ({
  cle, type, feuille: 'ia', ligne: Number(cle.split(':')[1]), id: '', statut: 'a_revoir', brut: { titre }, erreurs: [], doublons: [], integreAvec: null,
  origine: 'assistant', source: { document: 'sdsi.pptx', repere: 'diapositive 6', extrait: 'extrait source' }, signaux: [], avertissements: [], adr: null, ...extra,
})
const LOT: LotApi = {
  id: 'IMP-2026-001', fichier: 'sdsi.pptx', auteur: 'a.durand', deposeLe: '2026-11-29', modele: 'modele-test', versionPrompt: '1',
  documents: [{ nom: 'sdsi.pptx', format: 'pptx', caracteres: 1200 }],
  objets: [
    objet('ia:1', 'regle', 'Échanges par API', { signaux: [{ nature: 'doublon', avec: ['REG-INT-03'], detail: '' }] }),
    objet('ia:2', 'regle', 'Accès direct autorisé', { signaux: [{ nature: 'contradiction', avec: ['REG-DON-04'], detail: 'Contredit la règle' }] }),
    objet('ia:3', 'initiative', 'Portail distributeur', { signaux: [{ nature: 'lien_suppose', avec: ['G-03', 'G-01'], detail: 'vise' }] }),
    objet('ia:4', 'gap', 'Pas de plan de réversibilité'),
    objet('ia:5', 'enjeu', 'Vision client', { statut: 'valide', integreAvec: 'ENJ-04' }),
    objet('ia:6', 'application', 'Portail', { erreurs: [{ colonne: 'nature', code: 'code_inconnu' }] }),
  ],
}
const RESUMES = [{ id: 'IMP-2026-001', fichier: 'sdsi.pptx', deposeLe: '2026-11-29', total: 6, aRevoir: 5, valides: 1, rejetes: 0, fusionnes: 0, arbitres: 0 }]

describe('vues du lot (utils/import)', () => {
  it('classe et compte les objets par signal', () => {
    expect(compter(LOT.objets)).toEqual({ tous: 6, contradiction: 1, doublon: 1, lien_suppose: 1 })
    expect(filtrer(LOT.objets, 'contradiction').map((o) => o.cle)).toEqual(['ia:2'])
    expect(filtrer(LOT.objets, 'tous')).toHaveLength(6)
    expect(repartition(LOT.objets)).toEqual([{ type: 'regle', n: 2 }, { type: 'initiative', n: 1 }, { type: 'gap', n: 1 }, { type: 'enjeu', n: 1 }, { type: 'application', n: 1 }])
  })
  it('« sans alerte » exclut signaux, erreurs et objets déjà traités', () => {
    expect(LOT.objets.filter(sansAlerte).map((o) => o.cle)).toEqual(['ia:4'])
    expect(validable(LOT.objets[5] as ObjetImporteApi)).toBe(false)
    expect(validable(LOT.objets[0] as ObjetImporteApi)).toBe(true)
    expect(objetArbitrable(LOT.objets[1] as ObjetImporteApi)).toBe(true)
    expect(objetArbitrable(LOT.objets[3] as ObjetImporteApi)).toBe(false)
  })
  it('choisit le circuit du dépôt : documents, gabarit xlsx seul, ou refus', () => {
    expect(circuitDuDepot(['a.pptx', 'b.PDF'])).toBe('documents')
    expect(circuitDuDepot(['a.xlsx'])).toBe('gabarit')
    expect(circuitDuDepot(['a.xlsx', 'b.md'])).toBe('melange')
    expect(circuitDuDepot(['a.xlsx', 'b.xlsx'])).toBe('melange')
    expect(circuitDuDepot(['1.md', '2.md', '3.md', '4.md', '5.md', '6.md'])).toBe('trop')
  })
})

const stubs = {
  NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
  Chargement: { template: '<div class="chargement" />' },
  Erreur: { emits: ['reessayer'], template: '<button class="erreur" @click="$emit(\'reessayer\')" />' },
  FormulaireCommande: { props: ['action'], emits: ['fait', 'ferme'], template: '<div class="formulaire" :data-commande="action.commande" />' },
}
const global = () => ({ plugins: [creerI18n()], components: { Carte, EtatVide, IdLink, Pill, Tableau, ZoneDepot, SignalAgent }, stubs })

describe('SignalAgent', () => {
  it('rend les signaux avec leurs références et échappe le texte venu du document', () => {
    const o = objet('ia:9', 'regle', 'x', { signaux: [{ nature: 'contradiction', avec: ['REG-DON-04'], detail: '<img src=x onerror=alert(1)>' }, { nature: 'lien_suppose', avec: ['G-03'], detail: 'vise' }] })
    const w = mount(SignalAgent, { props: { objet: o }, global: global() })
    expect(w.text()).toContain('Contradiction')
    expect(w.text()).toContain('avec')
    expect(w.text()).toContain('Lien supposé')
    expect(w.text()).toContain('vise')
    expect(w.findAll('a').map((a) => a.attributes('href'))).toEqual(['/fiches/REG-DON-04', '/fiches/G-03'])
    expect(w.find('img').exists()).toBe(false)
    expect(w.text()).toContain('<img src=x onerror=alert(1)>')
  })
  it('UX-E11 : une colonne Budget ignorée (extension inactive) est signalée', () => {
    const w = mount(SignalAgent, { props: { objet: objet('initiatives:3', 'initiative', 'x', { avertissements: [{ colonne: 'coutBuild', code: 'extension_inactive' }] }) }, global: global() })
    expect(w.text()).toContain('coutBuild : ignorée, l\'extension Budget est inactive')
  })
  it('montre un tiret sans signal, et les erreurs de cellules', () => {
    expect(mount(SignalAgent, { props: { objet: objet('ia:1', 'gap', 'x') }, global: global() }).text()).toBe('—')
    expect(mount(SignalAgent, { props: { objet: LOT.objets[5] as ObjetImporteApi }, global: global() }).text()).toContain('nature : code inconnu')
  })
})

describe('page Import et revue', () => {
  const ecrire = vi.fn()
  const lire = vi.fn()
  beforeEach(() => {
    ecrire.mockReset()
    lire.mockReset()
    lire.mockImplementation(async (chemin: string) => (chemin === 'import/lots' ? RESUMES : LOT))
    vi.stubGlobal('ref', ref); vi.stubGlobal('computed', computed); vi.stubGlobal('watch', watch)
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    vi.stubGlobal('useFormat', () => ({ date: (d: string) => d }))
    vi.stubGlobal('useSession', () => ({ etat: ref({ chargee: true, roles: ['architecte'] }), aRole: (r: string) => r === 'architecte' }))
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const monter = async () => {
    const w = mount(Page, { global: global() })
    await flushPromises()
    return w
  }
  const ouvrir = async (w: Awaited<ReturnType<typeof monter>>) => {
    await w.find('.lots button').trigger('click')
    await flushPromises()
  }

  it('réservé à l\'architecte', async () => {
    vi.stubGlobal('useSession', () => ({ etat: ref({ chargee: true, roles: ['lecteur'] }), aRole: () => false }))
    const w = await monter()
    expect(w.text()).toContain('Réservé aux architectes')
    expect(lire).not.toHaveBeenCalled()
  })

  it('affiche la zone de dépôt, les lots et l\'état vide de la revue', async () => {
    const w = await monter()
    expect(w.find('label.depot').exists()).toBe(true)
    expect(w.find('input[type=file]').attributes('accept')).toBe('.pptx,.docx,.pdf,.md,.xlsx')
    expect(w.text()).toContain('IMP-2026-001')
    expect(w.text()).toContain('Aucun lot ouvert')
  })

  it('ouvre un lot : documents versés, objets proposés par type, filtres comptés, signaux et sources', async () => {
    const w = await monter()
    await ouvrir(w)
    expect(w.text()).toContain('sdsi.pptx')
    expect(w.text()).toContain('Analysé')
    expect(w.text()).toContain('Proposé par modele-test (prompt v1)')
    expect(w.find('.comptes').text()).toContain('Règle')
    expect(w.text()).toContain('1 validés · 5 à revoir · 0 à arbitrer')
    const filtres = w.findAll('.filtres button').map((f) => f.text())
    expect(filtres).toEqual(['Tous 6', 'Contradictions 1', 'Doublons 1', 'Liens supposés 1'])
    const lignes = w.findAll('tbody tr')
    expect(lignes).toHaveLength(6)
    expect(lignes[1]?.text()).toContain('Accès direct autorisé')
    expect(lignes[1]?.text()).toContain('sdsi.pptx · diapositive 6')
    expect(lignes[1]?.text()).toContain('Contradiction')
    expect(lignes[1]?.find('.source').attributes('title')).toBe('extrait source')
    expect(lignes[0]?.text()).toContain('proche de')
    expect(lignes[2]?.text()).toContain('Lien supposé')
    expect(lignes[4]?.text()).toContain('Validé')
    expect(lignes[4]?.find('a').attributes('href')).toBe('/fiches/ENJ-04')
  })

  it('filtre par signal', async () => {
    const w = await monter()
    await ouvrir(w)
    await w.find('.filtre--contradiction').trigger('click')
    expect(w.findAll('tbody tr')).toHaveLength(1)
    expect(w.find('.filtre--contradiction').attributes('aria-pressed')).toBe('true')
    await w.find('.filtre--doublon').trigger('click')
    expect(w.findAll('tbody tr')[0]?.text()).toContain('Échanges par API')
  })

  it('actions par objet : accepter, corriger, fusionner, arbitrer (contradiction seulement), rejeter', async () => {
    const w = await monter()
    await ouvrir(w)
    const lignes = w.findAll('tbody tr')
    const boutons = (i: number) => lignes[i]?.findAll('.actions button').map((b) => b.text())
    expect(boutons(1)).toEqual(['Accepter', 'Corriger', 'Fusionner', 'Arbitrer → décision d\'architecture', 'Rejeter'])
    expect(boutons(3)).toEqual(['Accepter', 'Corriger', 'Fusionner', 'Rejeter'])
    expect(lignes[5]?.find('.accepter').attributes('disabled')).toBeDefined()
    expect(lignes[4]?.findAll('.actions button')).toHaveLength(0)
    ecrire.mockResolvedValue({})
    await lignes[3]?.find('.accepter').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/validerObjetImporte', 'POST', { lot: 'IMP-2026-001', cle: 'ia:4' })
    await lignes[3]?.findAll('.actions button')[3]?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/rejeterObjetImporte', 'POST', { lot: 'IMP-2026-001', cle: 'ia:4' })
    await lignes[1]?.findAll('.actions button')[3]?.trigger('click')
    expect(w.find('.formulaire').attributes('data-commande')).toBe('arbitrerObjetImporteParAdr')
  })

  it('« Tout accepter (sans alerte) » n\'envoie que les objets sans alerte', async () => {
    const w = await monter()
    await ouvrir(w)
    ecrire.mockResolvedValue({ integres: ['ia:4'], refuses: [] })
    await w.find('.principal').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/validerObjetsImportes', 'POST', { lot: 'IMP-2026-001', cles: ['ia:4'] })
  })

  it('dépose des documents : une seule requête d\'extraction, puis le lot s\'ouvre', async () => {
    ecrire.mockResolvedValue({ degrade: false, lot: LOT })
    const w = await monter()
    const fichier = new File(['# Titre'], 'plan.md', { type: 'text/markdown' })
    w.findComponent(ZoneDepot).vm.$emit('fichiers', [fichier, new File(['x'], 'b.pdf')])
    await flushPromises()
    expect(ecrire).toHaveBeenCalledTimes(1)
    const [chemin, methode, corps] = ecrire.mock.calls[0] as [string, string, { documents: Array<{ nom: string; contenuBase64: string }> }]
    expect([chemin, methode]).toEqual(['commandes/extraireDepuisDocuments', 'POST'])
    expect(corps.documents.map((d) => d.nom)).toEqual(['plan.md', 'b.pdf'])
    expect(corps.documents[0]?.contenuBase64).toBe(btoa('# Titre'))
    expect(w.text()).toContain('Revue du lot IMP-2026-001')
  })

  it('capacités : la case demande à l\'assistant des capacités seulement ; sans case, aucun type n\'est envoyé', async () => {
    ecrire.mockResolvedValue({ degrade: false, lot: LOT })
    const w = await monter()
    expect(w.text()).toContain('arborescence des capacités métier')
    await w.find('input[type=checkbox]').setValue(true)
    w.findComponent(ZoneDepot).vm.$emit('fichiers', [new File(['# Capacités'], 'capacites.pptx')])
    await flushPromises()
    expect(ecrire.mock.calls[0]?.[2]).toMatchObject({ types: ['capacite'] })
  })

  it('dépose un classeur xlsx seul par le circuit des gabarits ; refuse un mélange sans envoi', async () => {
    ecrire.mockResolvedValue({ ...LOT, documents: [] })
    const w = await monter()
    w.findComponent(ZoneDepot).vm.$emit('fichiers', [new File(['x'], 'regles.xlsx')])
    await flushPromises()
    expect(ecrire.mock.calls[0]?.[0]).toBe('commandes/importerDocuments')
    ecrire.mockClear()
    w.findComponent(ZoneDepot).vm.$emit('fichiers', [new File(['x'], 'regles.xlsx'), new File(['x'], 'a.md')])
    await flushPromises()
    expect(ecrire).not.toHaveBeenCalled()
    expect(w.find('[role=alert]').text()).toContain('se dépose seul')
  })

  it('mode dégradé : message clair, aucun lot ouvert', async () => {
    ecrire.mockResolvedValue({ degrade: true, lot: null })
    const w = await monter()
    w.findComponent(ZoneDepot).vm.$emit('fichiers', [new File(['x'], 'a.md')])
    await flushPromises()
    expect(w.find('[role=status]').text()).toContain('n\'est pas disponible')
    expect(w.text()).not.toContain('Revue du lot')
  })

  it('erreurs de l\'API : sortie invalide et fichier refusé, en clair', async () => {
    const w = await monter()
    ecrire.mockRejectedValueOnce({ data: { erreur: { code: 'validation', chemin: 'sortie', detail: 'sortie_assistant_invalide' } } })
    w.findComponent(ZoneDepot).vm.$emit('fichiers', [new File(['x'], 'a.md')])
    await flushPromises()
    expect(w.find('[role=alert]').text()).toContain('rejetée')
    ecrire.mockRejectedValueOnce({ data: { erreur: { code: 'import_refuse', raison: 'illisible' } } })
    w.findComponent(ZoneDepot).vm.$emit('fichiers', [new File(['x'], 'a.pdf')])
    await flushPromises()
    expect(w.find('[role=alert]').text()).toContain('Aucun texte exploitable')
  })

  it('échappe un titre malveillant venu d\'un document et n\'utilise jamais v-html ni couleur en dur', async () => {
    const piege = objet('ia:1', 'regle', '<script>alert(1)</script><b>gras</b>')
    lire.mockImplementation(async (chemin: string) => (chemin === 'import/lots' ? RESUMES : { ...LOT, objets: [piege] }))
    const w = await monter()
    await ouvrir(w)
    expect(w.find('tbody script').exists()).toBe(false)
    expect(w.find('tbody b').exists()).toBe(false)
    expect(w.find('tbody').text()).toContain('<script>alert(1)</script>')
    expect(w.html()).not.toMatch(/#[0-9a-f]{3,6}\b/i)
  })

  it('un lot sans objet : message dédié', async () => {
    lire.mockImplementation(async (chemin: string) => (chemin === 'import/lots' ? RESUMES : { ...LOT, objets: [] }))
    const w = await monter()
    await ouvrir(w)
    expect(w.text()).toContain('n\'a proposé aucun objet')
  })
})
