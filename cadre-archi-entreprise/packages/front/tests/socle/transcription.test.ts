import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CarteTranscription from '~/components/fiches/CarteTranscription.vue'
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
    'revues/REV-2026-12/transcription': { vue: null },
    'transcriptions/fournisseurs': { fournisseurs: ['teams', 'manuel'], defaut: 'teams' },
    'revues/REV-2026-12/invitation': { sujet: 'Invitation', texte: 'Cette séance est enregistrée et transcrite.' },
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

  it('échappe le contenu d\'une transcription (aucun HTML interprété)', async () => {
    reponses['revues/REV-2026-12/transcription'] = { vue: VUE }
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
    reponses['revues/REV-2026-12/transcription'] = { vue: VUE }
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
