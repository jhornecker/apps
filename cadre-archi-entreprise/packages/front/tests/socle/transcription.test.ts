import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CarteTranscription from '~/components/fiches/CarteTranscription.vue'
import PropositionsTranscription from '~/components/fiches/PropositionsTranscription.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Carte from '~/components/socle/Carte.vue'
import { creerI18n } from '~/i18n/options'
import { base64 } from '~/utils/base64'
import { limiteCorps } from '../../server/bff/proxy'

const VUE = {
  transcription: {
    fournisseur: 'teams', reference: 'teams:t1', importeLe: '2026-12-03', importePar: 'a.durand',
    intervenants: ['Alice <img src=x onerror=alert(1)>'],
    segments: [{ locuteur: 'Alice <img src=x onerror=alert(1)>', debut: '00:00:05', texte: '<script>alert(2)</script> Accepté.' }],
  },
  empreinte: 'abc',
}
const appels: { url: string; corps?: unknown }[] = []
let reponses: Record<string, unknown> = {}
let roles: string[] = ['architecte']
beforeEach(() => {
  appels.length = 0
  roles = ['architecte']
  reponses = {
    'instances/REV-2026-12/transcription': { vue: null },
    'transcriptions/fournisseurs': { fournisseurs: ['teams', 'manuel'], defaut: 'teams' },
    'instances/REV-2026-12/invitation': { sujet: 'Invitation', texte: 'Cette séance est enregistrée et transcrite.' },
  }
  vi.stubGlobal('useApi', () => ({
    lire: async (chemin: string) => {
      const r = reponses[chemin]
      if (r instanceof Error) throw r
      return r
    },
    ecrire: async (chemin: string, _m: string, corps: unknown) => {
      appels.push({ url: chemin, corps })
      const r = reponses[chemin]
      if (r instanceof Error) throw r
      return r
    },
  }))
  vi.stubGlobal('useSession', () => ({ aRole: (...r: string[]) => r.some((x) => roles.includes(x)) }))
  vi.stubGlobal('useFormat', () => ({ date: (d: string) => d }))
})
const monter = (statut = 'ordre_du_jour_valide') =>
  mount(CarteTranscription, { props: { revue: 'REV-2026-12', statut }, global: { plugins: [creerI18n()], components: { Carte } } })

describe('CarteTranscription', () => {
  it('état vide, Teams proposé par défaut, invitation avec la mention d\'enregistrement', async () => {
    const w = monter()
    await flushPromises()
    await w.vm.$nextTick()
    expect(w.text()).toContain('Aucune transcription pour cette séance')
    expect(w.text()).toContain('Lien d\'invitation Teams')
    expect(w.text()).toContain('enregistrée et transcrite')
  })

  it('importe par Teams : envoie le lien, recharge, affiche le résumé', async () => {
    const w = monter()
    await flushPromises()
    reponses['commandes/importerTranscription'] = { transcription: { nombreSegments: 1 } }
    await w.find('input[type="text"]').setValue('https://teams.microsoft.com/l/x')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(appels).toEqual([{ url: 'commandes/importerTranscription', corps: { revue: 'REV-2026-12', fournisseur: 'teams', reunion: 'https://teams.microsoft.com/l/x' } }])
    expect(w.text()).toContain('Transcription importée : 1 segments.')
  })

  it('montre le nom de la personne qui a importé la transcription (annuaire), son identifiant à défaut', async () => {
    reponses['instances/REV-2026-12/transcription'] = { vue: { ...VUE, noms: { 'a.durand': { nom: 'Camille Durand', direction: null } } } }
    const avec = monter()
    await flushPromises()
    expect(avec.text()).toContain('Camille Durand')
    expect(avec.text()).not.toContain('a.durand')
    reponses['instances/REV-2026-12/transcription'] = { vue: VUE }
    const sans = monter()
    await flushPromises()
    expect(sans.text()).toContain('a.durand')
  })

  it('échappe le contenu d\'une transcription (aucun HTML interprété)', async () => {
    reponses['instances/REV-2026-12/transcription'] = { vue: VUE }
    const w = monter()
    await flushPromises()
    await w.find('button.discret').trigger('click')
    expect(w.find('img').exists()).toBe(false)
    expect(w.find('script').exists()).toBe(false)
    expect(w.text()).toContain('<script>alert(2)</script> Accepté.')
    expect(w.text()).toContain('Source : Teams · importée le 2026-12-03 par a.durand')
  })

  it('erreur de l\'API traduite ; dépôt manuel sans source Teams ; revue planifiée : pas d\'import', async () => {
    reponses['transcriptions/fournisseurs'] = { fournisseurs: ['manuel'], defaut: 'manuel' }
    const w = monter()
    await flushPromises()
    expect(w.find('input[type="file"]').exists()).toBe(true)
    const planifiee = monter('planifiee')
    await flushPromises()
    expect(planifiee.find('form').exists()).toBe(false)
    reponses['transcriptions/fournisseurs'] = { fournisseurs: ['teams', 'manuel'], defaut: 'teams' }
    const e = Object.assign(new Error('x'), { statusCode: 503, data: { erreur: { code: 'transcription_indisponible' } } })
    reponses['commandes/importerTranscription'] = e
    const t = monter()
    await flushPromises()
    await t.find('input[type="text"]').setValue('x')
    await t.find('form').trigger('submit')
    await flushPromises()
    expect(t.find('[role="alert"]').exists()).toBe(true)
  })

  it('le décideur lit sans importer ni invitation', async () => {
    roles = ['decideur']
    reponses['instances/REV-2026-12/transcription'] = { vue: VUE }
    const w = monter()
    await flushPromises()
    expect(w.find('form').exists()).toBe(false)
    expect(w.text()).not.toContain('Invitation à la revue')
  })
})

describe('utilitaires', () => {
  it('base64 par blocs ; le BFF relaie un fichier de transcription de 5 Mo', () => {
    expect(base64(new TextEncoder().encode('Alice: x'))).toBe(btoa('Alice: x'))
    expect(base64(new Uint8Array(100_000).fill(65)).length).toBeGreaterThan(130_000)
    expect(limiteCorps('commandes/importerTranscription', 20 * 1024 * 1024)).toBeGreaterThan(5 * 1024 * 1024)
    expect(limiteCorps('commandes/autre', 20 * 1024 * 1024)).toBe(1_048_576)
  })
})

const PROPOSITIONS = {
  vue: {
    obsolete: false,
    propositions: {
      modele: 'modele-test', versionPrompt: '1',
      issues: [
        { adr: 'ADR-001', issue: 'accepte', citation: { segment: 2, extrait: "Nous acceptons <img src=x onerror=alert(1)>" }, motif: 'Décision <b>claire</b>', statut: 'soumise', issueRetenue: null, taches: [], commentaire: '' },
        { adr: 'ADR-002', issue: 'reporte', citation: { segment: 3, extrait: 'il manque l\'étude' }, motif: 'Report', statut: 'retenue', issueRetenue: 'reporte', taches: [], commentaire: '' },
      ],
      actions: [{ libelle: 'Envoyer le compte rendu', responsable: '', echeance: null, citation: { segment: 4, extrait: 'enverra' }, statut: 'propose' }],
    },
  },
}
const monterPropositions = (statut = 'ordre_du_jour_valide') =>
  mount(PropositionsTranscription, { props: { revue: 'REV-2026-12', statut }, global: { plugins: [creerI18n()], components: { Carte, IdLink }, stubs: { NuxtLink: { template: '<a><slot /></a>' } } } })

describe('PropositionsTranscription', () => {
  beforeEach(() => { reponses['instances/REV-2026-12/propositions'] = PROPOSITIONS })

  it('affiche issues citées et actions ; le contenu du modèle et de la transcription n\'est jamais du HTML', async () => {
    const w = monterPropositions()
    await flushPromises()
    expect(w.text()).toContain('Accepté')
    expect(w.text()).toContain('Segment 2 : « Nous acceptons <img src=x onerror=alert(1)> »')
    expect(w.text()).toContain('Décision <b>claire</b>')
    expect(w.find('img').exists()).toBe(false)
    expect(w.find('b').exists()).toBe(false)
    expect((w.findAll('tbody')[1]?.find('input').element as HTMLInputElement).value).toBe('Envoyer le compte rendu')
  })

  it('l\'architecte retient une issue (corrigée) avec sa tâche, puis une action avec responsable et échéance', async () => {
    const w = monterPropositions()
    await flushPromises()
    reponses['commandes/validerPropositionsRevue'] = { propositions: {}, actionsAjoutees: 1 }
    const select = w.findAll('select')[0]
    await select?.setValue('complement_demande')
    const champs = w.findAll('tbody tr')[0]?.findAll('input[type="text"],input[type="date"]') ?? []
    await champs[0]?.setValue('Sous réserve')
    await champs[1]?.setValue('Fournir le chiffrage')
    await champs[2]?.setValue('b.durand')
    await champs[3]?.setValue('2027-01-15')
    await w.findAll('button').find((b) => b.text() === 'Retenir')?.trigger('click')
    await flushPromises()
    expect(appels[0]).toEqual({ url: 'commandes/validerPropositionsRevue', corps: {
      revue: 'REV-2026-12', actions: [],
      issues: [{ adr: 'ADR-001', decision: 'retenir', issue: 'complement_demande', commentaire: 'Sous réserve', taches: [{ libelle: 'Fournir le chiffrage', responsable: 'b.durand', echeance: '2027-01-15' }] }],
    } })
    appels.length = 0
    const action = w.findAll('tbody')[1]?.findAll('input') ?? []
    await action[1]?.setValue('Dominique')
    await action[2]?.setValue('2026-12-10')
    await w.findAll('tbody')[1]?.findAll('button').find((b) => b.text() === 'Retenir')?.trigger('click')
    await flushPromises()
    expect(appels[0]?.corps).toEqual({ revue: 'REV-2026-12', issues: [], actions: [{ index: 0, decision: 'retenir', libelle: 'Envoyer le compte rendu', responsable: 'Dominique', echeance: '2026-12-10' }] })
    expect(w.text()).toContain('1 action ajoutée à la revue.')
  })

  it('« Commenter la décision d\'architecture avec ce passage » importe le segment cité', async () => {
    const w = monterPropositions()
    await flushPromises()
    reponses['commandes/importerCommentaires'] = { importes: [{}], ignores: [] }
    await w.findAll('button').find((b) => b.text() === 'Commenter la décision d\'architecture avec ce passage')?.trigger('click')
    await flushPromises()
    expect(appels[0]).toEqual({ url: 'commandes/importerCommentaires', corps: { revue: 'REV-2026-12', commentaires: [{ objet: 'ADR-001', segments: [2] }] } })
    expect(w.text()).toContain('Commentaire ajouté.')
  })

  it('le décideur applique les issues retenues, sans pouvoir retenir ; l\'architecte ne peut pas appliquer', async () => {
    roles = ['decideur']
    const w = monterPropositions()
    await flushPromises()
    expect(w.findAll('button').some((b) => b.text() === 'Retenir')).toBe(false)
    reponses['commandes/appliquerIssuesRetenues'] = { appliquees: ['ADR-002'], refusees: [{ adr: 'ADR-001' }] }
    await w.findAll('button').find((b) => b.text() === 'Appliquer les issues retenues')?.trigger('click')
    await flushPromises()
    expect(appels[0]).toEqual({ url: 'commandes/appliquerIssuesRetenues', corps: { revue: 'REV-2026-12' } })
    expect(w.text()).toContain('1 issue appliquée.')
    expect(w.text()).toContain('ADR-001 : l\'issue n\'a pas pu être appliquée.')
    roles = ['architecte']
    const a = monterPropositions()
    await flushPromises()
    expect(a.findAll('button').some((b) => b.text() === 'Appliquer les issues retenues')).toBe(false)
  })

  it('propositions obsolètes : alerte et pas de décision ; mode dégradé annoncé ; erreur traduite', async () => {
    reponses['instances/REV-2026-12/propositions'] = { vue: { ...PROPOSITIONS.vue, obsolete: true } }
    const w = monterPropositions()
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('relancez les propositions')
    expect(w.findAll('button').some((b) => b.text() === 'Retenir')).toBe(false)
    reponses['instances/REV-2026-12/propositions'] = { vue: null }
    reponses['commandes/proposerIssuesDepuisTranscription'] = { degrade: true, propositions: null }
    const d = monterPropositions()
    await flushPromises()
    await d.findAll('button').find((b) => b.text() === 'Proposer avec l\'assistant')?.trigger('click')
    await flushPromises()
    expect(d.text()).toContain('L\'assistant n\'est pas disponible')
    reponses['commandes/proposerIssuesDepuisTranscription'] = Object.assign(new Error('x'), { statusCode: 400, data: { erreur: { code: 'validation', chemin: 'propositions', detail: 'transcription_absente' } } })
    await d.findAll('button').find((b) => b.text() === 'Proposer avec l\'assistant')?.trigger('click')
    await flushPromises()
    expect(d.find('[role="alert"]').text()).toContain('Importez d\'abord la transcription')
  })
})

describe('import de passages en commentaires', () => {
  it('cocher des segments, choisir l\'objet, importer ; au plus 5 segments cochés', async () => {
    reponses['instances/REV-2026-12/transcription'] = { vue: { ...VUE, transcription: { ...VUE.transcription, segments: Array.from({ length: 7 }, (_, i) => ({ locuteur: 'A', debut: null, texte: `Texte ${String(i)}` })) } } }
    const w = monter()
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Voir le texte')?.trigger('click')
    const cases = w.findAll('input[type="checkbox"]')
    for (const c of cases.slice(0, 5)) await c.setValue(true)
    expect(cases.slice(5).every((c) => (c.element as HTMLInputElement).disabled)).toBe(true)
    expect(w.text()).toContain('Importer des passages en commentaires')
  })
})
