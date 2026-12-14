import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, nextTick, onMounted, ref, watch } from 'vue'
import OngletCommentaires from '~/components/fiches/OngletCommentaires.vue'
import OngletDocuments from '~/components/fiches/OngletDocuments.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import IdLink from '~/components/socle/IdLink.vue'
import TexteAvecIds from '~/components/socle/TexteAvecIds.vue'
import ZoneDepot from '~/components/socle/ZoneDepot.vue'
import { creerI18n } from '~/i18n/options'
import { EXTENSIONS_ACCEPTEES, extensionDe, familleDe, trierFichiers } from '~/utils/depot'
import { hauteurAuto, initiales } from '~/utils/personnes'

const NuxtLink = defineComponent({ props: { to: { type: String, required: true } }, setup: (p, { slots }) => () => h('a', { href: p.to }, slots['default']?.()) })
const global = { plugins: [creerI18n()], stubs: { NuxtLink }, components: { EtatVide, IdLink, TexteAvecIds } }
const fichier = (nom: string, contenu = 'x'): File => new File([contenu], nom)

describe('utils du dépôt', () => {
  it('extension : insensible à la casse, vide sans point ou fichier caché', () => {
    expect(extensionDe('Plan.PDF')).toBe('pdf')
    expect(extensionDe('archive.tar.gz')).toBe('gz')
    for (const n of ['LISEZMOI', '.env', 'fin.']) expect(extensionDe(n)).toBe('')
  })
  it('trie acceptés et refusés (types du serveur)', () => {
    const r = trierFichiers([fichier('a.docx'), fichier('b.exe'), fichier('c.PNG'), fichier('d')], EXTENSIONS_ACCEPTEES)
    expect(r.acceptes.map((f) => f.name)).toEqual(['a.docx', 'c.PNG'])
    expect(r.refuses).toEqual(['b.exe', 'd'])
  })
  it('famille de couleur par type', () => {
    expect([familleDe('xlsx'), familleDe('pptx'), familleDe('png'), familleDe('md'), familleDe('pdf')]).toEqual(['tableur', 'presentation', 'image', 'texte', 'document'])
  })
})

describe('utils des personnes', () => {
  it('initiales : identifiant, nom, un seul mot, vide', () => {
    expect(initiales('a.durand')).toBe('AD')
    expect(initiales('Anne Durand')).toBe('AD')
    expect(initiales('marie-claire.petit-jean')).toBe('MC')
    expect(initiales('systeme')).toBe('S')
    expect(initiales('')).toBe('?')
    expect(initiales(null)).toBe('?')
    expect(initiales('123')).toBe('?')
  })
  it('hauteur automatique bornée', () => {
    expect(hauteurAuto(10, 76, 280)).toBe(76)
    expect(hauteurAuto(150, 76, 280)).toBe(150)
    expect(hauteurAuto(900, 76, 280)).toBe(280)
  })
})

describe('ZoneDepot', () => {
  const monter = (props: Record<string, unknown> = {}) => mount(ZoneDepot, { props: { acceptees: EXTENSIONS_ACCEPTEES, ...props }, global })
  const deposer = async (w: ReturnType<typeof monter>, fichiers: File[]) => {
    const e = new Event('drop', { bubbles: true, cancelable: true }) as Event & { dataTransfer: { files: File[] } }
    e.dataTransfer = { files: fichiers }
    w.find('label').element.dispatchEvent(e)
    await nextTick()
  }

  it('l\'input natif reste accessible (masqué visuellement), avec les extensions acceptées', () => {
    const w = monter()
    const input = w.find('input[type="file"]')
    expect(input.classes()).toContain('visuel-cache')
    expect(input.attributes('accept')).toBe('.docx,.pptx,.xlsx,.pdf,.md,.png,.jpg')
    expect(w.text()).toContain('Glissez vos fichiers ici')
    expect(w.text()).toContain('DOCX, PPTX, XLSX, PDF, MD, PNG, JPG')
  })
  it('un dépôt émet les fichiers acceptés et signale les refusés', async () => {
    const w = monter({ multiple: true })
    await deposer(w, [fichier('plan.pdf'), fichier('virus.exe')])
    expect(w.emitted('fichiers')?.[0]?.[0]).toHaveLength(1)
    expect((w.emitted('fichiers')?.[0]?.[0] as File[])[0]?.name).toBe('plan.pdf')
    expect(w.emitted('refus')?.[0]).toEqual([['virus.exe']])
    // Ordre : les fichiers d'abord, puis le refus (le refus ne doit pas être effacé par le dépôt qui suit).
    const ordre = w.emitted()
    expect(Object.keys(ordre).filter((k) => k === 'fichiers' || k === 'refus')).toEqual(['fichiers', 'refus'])
  })
  it('sans « multiple », un seul fichier est retenu', async () => {
    const w = monter()
    await deposer(w, [fichier('a.pdf'), fichier('b.pdf')])
    expect(w.emitted('fichiers')?.[0]?.[0]).toHaveLength(1)
  })
  it('occupée : rien n\'est émis, l\'input est désactivé', async () => {
    const w = monter({ occupe: true })
    await deposer(w, [fichier('a.pdf')])
    expect(w.emitted('fichiers')).toBeUndefined()
    expect(w.find('input').attributes('disabled')).toBeDefined()
  })
  it('survol : le texte invite à relâcher ; la sortie le retire (compteur d\'entrées)', async () => {
    const w = monter()
    const l = w.find('label')
    await l.trigger('dragenter'); await l.trigger('dragenter')
    expect(w.text()).toContain('Relâchez pour déposer')
    await l.trigger('dragleave')
    expect(w.text()).toContain('Relâchez pour déposer')
    await l.trigger('dragleave')
    expect(w.text()).toContain('Glissez vos fichiers ici')
  })
})

describe('OngletDocuments', () => {
  let ecrire: ReturnType<typeof vi.fn>
  beforeEach(() => {
    ecrire = vi.fn(async () => ({}))
    vi.stubGlobal('useApi', () => ({ ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: () => true }))
    vi.stubGlobal('useFormat', () => ({ date: (d: string) => d }))
    vi.stubGlobal('computed', computed); vi.stubGlobal('ref', ref)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const piece = (nom: string) => ({ nom, chemin: `documents/INI-001/${nom}`, ajoutePar: 'a.durand', date: '2026-11-20' })
  const montes: ReturnType<typeof mount>[] = []
  afterEach(() => { montes.splice(0).forEach((m) => m.unmount()) })
  const monter = (pieces = [piece('Plan.pdf'), piece('Budget.xlsx')]) => {
    const w = mount(OngletDocuments, { props: { id: 'INI-001', pieces }, global })
    montes.push(w)
    return w
  }
  it('annuaire : « ajouté par » montre le nom complet de l\'auteur de la pièce', () => {
    const w = mount(OngletDocuments, { props: { id: 'INI-001', pieces: [piece('Plan.pdf')], noms: { 'a.durand': { nom: 'Camille Durand', direction: null } } }, global })
    montes.push(w)
    expect(w.find('.meta').text()).toContain('Camille Durand')
    expect(w.find('.meta').text()).not.toContain('a.durand')
  })
  const deposer = async (w: ReturnType<typeof monter>, fichiers: File[]) => {
    const input = w.find('input[type="file"]')
    Object.defineProperty(input.element, 'files', { value: fichiers, configurable: true })
    await input.trigger('change')
    await flushPromises()
  }

  it('la liste montre le type de chaque document et un lien de téléchargement', () => {
    const w = monter()
    const types = w.findAll('.type').map((t) => t.text())
    expect(types).toEqual(['pdf', 'xlsx'])
    expect(w.find('.type--tableur').exists()).toBe(true)
    expect(w.find('a').attributes('href')).toContain('/api/objects/INI-001/documents?chemin=')
  })
  it('dossier de porte en construction : indicateur, puis relecture de la liste à la fin', async () => {
    const { useGenerationDossier } = await import('~/composables/useGenerationDossier')
    const w = monter()
    const g = useGenerationDossier(() => 'INI-001')
    let fin: () => void = () => undefined
    const p = g.suivre('b', () => new Promise<void>((r) => { fin = r }))
    await nextTick()
    expect(w.find('p.encours').text()).toContain('Dossier de porte B en cours de construction')
    fin()
    await p
    await flushPromises()
    expect(w.find('p.encours').exists()).toBe(false)
    expect(w.emitted('change')).toHaveLength(1)
  })
  it('dépose plusieurs fichiers un par un puis prévient une seule fois', async () => {
    const w = monter()
    await deposer(w, [fichier('a.pdf'), fichier('b.docx')])
    expect(ecrire).toHaveBeenCalledTimes(2)
    expect(ecrire).toHaveBeenNthCalledWith(1, 'commandes/joindreDocument', 'POST', expect.objectContaining({ id: 'INI-001', nom: 'a.pdf', contenuBase64: 'eA==' }))
    expect(w.emitted('change')).toHaveLength(1)
    expect(w.find('.envois').exists()).toBe(false)
  })
  it('un échec reste visible avec son nom, les autres passent ; la file se vide des succès', async () => {
    ecrire.mockRejectedValueOnce(new Error('413'))
    const w = monter()
    await deposer(w, [fichier('gros.pdf'), fichier('ok.pdf')])
    expect(ecrire).toHaveBeenCalledTimes(2)
    expect(w.emitted('change')).toHaveLength(1)
    const lignes = w.findAll('.envois li')
    expect(lignes).toHaveLength(1)
    expect(lignes[0]?.text()).toContain('gros.pdf')
    expect(lignes[0]?.text()).toContain('Échec')
    expect(lignes[0]?.attributes('role')).toBe('alert')
    await lignes[0]?.find('button').trigger('click')
    expect(w.find('.envois').exists()).toBe(false)
  })
  it('tous échouent : aucune notification de changement', async () => {
    ecrire.mockRejectedValue(new Error('x'))
    const w = monter()
    await deposer(w, [fichier('a.pdf')])
    expect(w.emitted('change')).toBeUndefined()
  })
  it('un type refusé est signalé tout de suite, sans appel au serveur', async () => {
    const w = monter()
    await deposer(w, [fichier('script.exe')])
    expect(ecrire).not.toHaveBeenCalled()
    expect(w.find('[role="alert"]').text()).toContain('script.exe')
  })
  it('un fichier valide et un refusé déposés ensemble : le valide part ET le refus reste affiché', async () => {
    const w = monter()
    await deposer(w, [fichier('ok.pdf'), fichier('virus.exe')])
    expect(ecrire).toHaveBeenCalledTimes(1)
    expect(w.find('[role="alert"]').text()).toContain('virus.exe')
    // Un dépôt suivant, entièrement valide, efface l'ancien refus.
    await deposer(w, [fichier('autre.pdf')])
    expect(w.text()).not.toContain('virus.exe')
  })
  it('sans droit de dépôt : pas de zone', () => {
    vi.stubGlobal('useSession', () => ({ aRole: () => false }))
    expect(monter().find('input[type="file"]').exists()).toBe(false)
  })
})

describe('OngletCommentaires', () => {
  let ecrire: ReturnType<typeof vi.fn>
  beforeEach(() => {
    ecrire = vi.fn(async () => ({}))
    vi.stubGlobal('useApi', () => ({ ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: () => true, etat: ref({ nom: 'Anne Durand' }) }))
    vi.stubGlobal('useFormat', () => ({ date: (d: string) => d }))
    for (const [n, f] of Object.entries({ computed, ref, watch, nextTick, onMounted })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const coms = [{ auteur: 'm.martin', date: '2026-11-20', source: 'manuel', texte: 'Premier commentaire' }]
  const monter = () => mount(OngletCommentaires, { props: { id: 'INI-001', commentaires: coms }, global, attachTo: document.body })

  it('chaque commentaire a son avatar (initiales) ; le compositeur aussi (utilisateur courant)', () => {
    const w = monter()
    expect(w.findAll('.avatar').map((a) => a.text())).toEqual(['MM', 'AD'])
    expect(w.find('textarea').attributes('id')).toBe('commentaire-texte')
    w.unmount()
  })
  it('annuaire : l\'auteur se montre par son nom complet (avatar et texte), l\'inconnu par son identifiant', () => {
    const noms = { 'm.martin': { nom: 'Marie Martin', direction: null } }
    const avecNom = mount(OngletCommentaires, { props: { id: 'INI-001', commentaires: coms, noms }, global, attachTo: document.body })
    expect(avecNom.find('.bulle strong').text()).toBe('Marie Martin')
    expect(avecNom.find('.avatar').text()).toBe('MM')
    avecNom.unmount()
    const inconnu = mount(OngletCommentaires, { props: { id: 'INI-001', commentaires: coms, noms: {} }, global, attachTo: document.body })
    expect(inconnu.find('.bulle strong').text()).toBe('m.martin')
    inconnu.unmount()
  })
  it('Envoyer désactivé tant que la saisie est vide ; Ctrl+Entrée et Cmd+Entrée envoient', async () => {
    const w = monter()
    expect(w.find('button[type="submit"]').attributes('disabled')).toBeDefined()
    await w.find('textarea').setValue('  Mon avis  ')
    expect(w.find('button[type="submit"]').attributes('disabled')).toBeUndefined()
    await w.find('textarea').trigger('keydown', { key: 'Enter', ctrlKey: true })
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/ajouterCommentaire', 'POST', { id: 'INI-001', texte: 'Mon avis' })
    expect(w.emitted('change')).toHaveLength(1)
    expect((w.find('textarea').element as HTMLTextAreaElement).value).toBe('')
    await w.find('textarea').setValue('Autre')
    await w.find('textarea').trigger('keydown', { key: 'Enter', metaKey: true })
    await flushPromises()
    expect(ecrire).toHaveBeenCalledTimes(2)
    w.unmount()
  })
  it('Entrée seule n\'envoie pas (retour à la ligne)', async () => {
    const w = monter()
    await w.find('textarea').setValue('texte')
    await w.find('textarea').trigger('keydown', { key: 'Enter' })
    expect(ecrire).not.toHaveBeenCalled()
    w.unmount()
  })
  it('erreur : message d\'alerte relié à la zone, saisie conservée', async () => {
    ecrire.mockRejectedValueOnce(new Error('400'))
    const w = monter()
    await w.find('textarea').setValue('texte')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(w.find('textarea').attributes('aria-describedby')).toBe('commentaire-erreur')
    expect((w.find('textarea').element as HTMLTextAreaElement).value).toBe('texte')
    w.unmount()
  })
})
