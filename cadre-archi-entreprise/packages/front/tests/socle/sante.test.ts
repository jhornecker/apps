import { flushPromises, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import { describe, expect, it, vi } from 'vitest'
import { datetimeFormats, numberFormats } from '~/i18n/options'
import { messages } from '~/i18n/messages'
import { rubriquesVisibles } from '~/utils/menu'
import { couleurSante, decomposerDuree, part, type VueSanteApi } from '~/utils/sante'
import { couleurNiveauAlerte } from '~/utils/statuts'

const fr = messages['fr'] as Record<string, Record<string, unknown>>

describe('utilitaires de santé', () => {
  it('durées : ms puis secondes au-delà de 10 s', () => {
    expect(decomposerDuree(850.4)).toEqual({ cle: 'ms', valeur: 850 })
    expect(decomposerDuree(9999)).toEqual({ cle: 'ms', valeur: 9999 })
    expect(decomposerDuree(12_345)).toEqual({ cle: 's', valeur: 12.3 })
  })
  it('part et couleurs', () => {
    expect(part(1, 3)).toBe(33.3)
    expect(part(1, 0)).toBe(0)
    expect(couleurSante('ok')).toBe('conforme')
    expect(couleurSante('degrade')).toBe('attente')
    expect(couleurSante('critique')).toBe('ecart')
    expect(couleurNiveauAlerte('information')).toBe('brouillon')
  })
})

describe('rubrique Santé', () => {
  it('visible de l\'architecte seulement, jamais tant que les rôles sont inconnus', () => {
    const a = (roles?: readonly string[]) => rubriquesVisibles(['architecture'], roles).some((r) => r.cle === 'sante')
    expect(a(['architecte'])).toBe(true)
    expect(a(['decideur'])).toBe(false)
    expect(a(['porteur', 'lecteur'])).toBe(false)
    expect(a([])).toBe(false)
    expect(a()).toBe(false)
  })
  it('a son libellé de navigation', () => {
    expect((fr['navigation'] as Record<string, string>)['sante']).toBe('Santé')
  })
})

describe('libellés de santé', () => {
  it('toute alerte, tout document de rendu et toute origine d\'erreur a son libellé', () => {
    const s = fr['sante'] as Record<string, Record<string, Record<string, string> | string>>
    const alertes = ['requetes_lentes', 'erreurs_serveur', 'ia_en_echec', 'rendu_en_echec', 'index_lent', 'index_en_echec', 'fenetre_tronquee']
    const documents = ['schema', 'dossier_pptx', 'dossier_docx', 'dossier_porte', 'note_arbitrage', 'roadmap', 'slide_decision', 'pack_revue', 'slide_objet']
    expect(alertes.filter((a) => !(s['alerte'] as Record<string, string>)[a])).toEqual([])
    expect(documents.filter((x) => !((s['rendu'] as Record<string, Record<string, string>>)['document'] as Record<string, string>)[x])).toEqual([])
    expect(['requete', 'ia', 'rendu', 'index'].filter((x) => !((s['erreurs'] as Record<string, Record<string, string>>)['source'] as Record<string, string>)[x])).toEqual([])
  })
})

const VUE: VueSanteApi = {
  instant: '2026-12-01T10:00:00.000Z', demarreLe: '2026-12-01T08:00:00.000Z', depuis: '2026-12-01T09:00:00.000Z', fenetreMin: 60, mesuresActives: true, assistantActif: false, statut: 'degrade',
  alertes: [{ code: 'erreurs_serveur', gravite: 'avertissement', valeur: 8, seuil: 5 }],
  observations: {
    requetes: { total: 100, succes: 90, erreursClient: 2, erreursServeur: 8, duree: { n: 100, moyenneMs: 40, p50Ms: 30, p95Ms: 400, maxMs: 12_345 }, routes: [{ methode: 'GET', route: '/objets/:id', n: 100, erreursServeur: 8, moyenneMs: 40, p95Ms: 400, maxMs: 12_345 }] },
    ia: { appels: 0, echecs: 0, indisponibles: 0, jetonsEntree: 0, jetonsSortie: 0, duree: { n: 0, moyenneMs: 0, p50Ms: 0, p95Ms: 0, maxMs: 0 }, modeles: [], usages: [] },
    rendu: { generations: 1, echecs: 0, duree: { n: 1, moyenneMs: 900, p50Ms: 900, p95Ms: 900, maxMs: 900 }, documents: [{ document: 'roadmap', generations: 1, echecs: 0, dureeMoyenneMs: 900, dureeMaxMs: 900 }] },
    index: { reconstructions: 1, echecs: 0, derniere: { instant: '2026-12-01T08:00:01.000Z', objets: 42, dureeMs: 350, issue: 'ok' }, duree: { n: 1, moyenneMs: 350, p50Ms: 350, p95Ms: 350, maxMs: 350 } },
    erreurs: [{ source: 'requete', code: 'http_500', n: 8, dernierLe: '2026-12-01T09:59:00.000Z' }],
    fenetreTronquee: false,
  },
}

const monter = async (lire: (chemin: string) => Promise<unknown>) => {
  vi.stubGlobal('useApi', () => ({ lire }))
  vi.stubGlobal('definirEcran', () => undefined)
  const { default: Page } = await import('~/pages/sante.vue')
  const i18n = createI18n({ legacy: false, locale: 'fr', fallbackLocale: 'fr', messages, datetimeFormats, numberFormats })
  const globalStubs = { Carte: { template: '<section><slot name="action" /><slot /></section>' }, Chargement: { template: '<p>chargement</p>' }, Erreur: { template: '<p role="alert">erreur</p>' }, EtatVide: { props: ['titre', 'texte'], template: '<p>{{ titre }} {{ texte }}</p>' }, Pill: { props: ['libelle'], template: '<span class="pill">{{ libelle }}</span>' }, Tableau: { props: ['lignes'], template: '<div class="tableau">{{ lignes.length }}</div>' } }
  const w = mount(Page, { global: { plugins: [i18n], stubs: globalStubs } })
  await flushPromises()
  return w
}

describe('page Santé', () => {
  it('affiche statut, alertes et chiffres calculés par le serveur', async () => {
    const lire = vi.fn(async () => VUE)
    const w = await monter(lire)
    expect(lire).toHaveBeenCalledWith('observabilite/sante?fenetre=60')
    const texte = w.text()
    expect(texte).toContain('Dégradé')
    expect(texte).toContain('Erreurs serveur : 8 % des requêtes (seuil : 5 %).')
    expect(texte).toContain('Assistant inactif')
    expect(texte).toContain('12,3 s')
  })
  it('recharge à la demande avec la fenêtre choisie', async () => {
    const lire = vi.fn(async () => VUE)
    const w = await monter(lire)
    await w.find('select').setValue('1440')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('observabilite/sante?fenetre=1440')
  })
  it('un refus 403 montre la page réservée, sans détail', async () => {
    const w = await monter(async () => { throw { statusCode: 403, data: { erreur: { code: 'non_autorise' } } } })
    expect(w.text()).toContain('Page réservée à l\'administrateur')
  })
  it('une autre erreur montre l\'erreur annoncée', async () => {
    const w = await monter(async () => { throw { statusCode: 502 } })
    expect(w.find('[role="alert"]').exists()).toBe(true)
  })
})
