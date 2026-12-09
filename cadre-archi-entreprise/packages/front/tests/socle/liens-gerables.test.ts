import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import SectionLiens from '~/components/fiches/SectionLiens.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import Tableau from '~/components/socle/Tableau.vue'
import { creerI18n } from '~/i18n/options'
import { messages } from '~/i18n/messages'
import { construireFiche } from '~/utils/fiches/construire'
import type { FicheApi } from '~/utils/fiches/types'
import { actionAjoutLien, ATTRIBUTS_LIEN, corpsRetraitLien } from '~/utils/liens'
import { construireCorps } from '~/utils/actions'

const fr = messages['fr'] as Record<string, Record<string, unknown>>
const adr = (liensGerables: FicheApi['liensGerables']): FicheApi => ({
  objet: { id: 'ADR-001', type: 'decision', titre: 'Choix du SaaS', statut: 'soumise' },
  sortants: [
    { lien: { type: 'agit_sur', cible: 'REG-SAAS-02', action: 'modifie' }, cible: { id: 'REG-SAAS-02', type: 'regle', titre: 'Réversibilité', statut: 'active' } },
    { lien: { type: 'inscrit_a', cible: 'REV-2026-12', ordre: 1, dureeMin: null, issue: null }, cible: { id: 'REV-2026-12', type: 'instance', titre: 'DA décembre', statut: 'planifiee' } },
  ],
  entrants: [],
  ...(liensGerables === undefined ? {} : { liensGerables }),
})
const GERABLES: NonNullable<FicheApi['liensGerables']> = [
  { lien: 'decide_pour', cibles: ['initiative'] }, { lien: 'inscrit_a', cibles: ['instance'] }, { lien: 'agit_sur', cibles: ['regle'] }, { lien: 'modifie', cibles: ['application'] },
]

describe('listes de liens gérables (configuration)', () => {
  it('seules les listes sortantes annoncées par le serveur sont gérables, avec leurs types de cibles', () => {
    const v = construireFiche(adr(GERABLES))
    const gerables = Object.fromEntries(v.sections.map((s) => [s.cle, s.gerable]))
    expect(gerables['sortant_agit_sur']).toEqual({ lien: 'agit_sur', cibles: ['regle'] })
    expect(gerables['sortant_decide_pour']).toEqual({ lien: 'decide_pour', cibles: ['initiative'] })
    // `accepte` et `remplace` gardent leurs commandes dédiées ; les listes entrantes ne se gèrent pas ici.
    expect(gerables['sortant_accepte']).toBeUndefined()
    expect(gerables['sortant_remplace']).toBeUndefined()
    expect(v.sections.filter((s) => s.sens === 'entrant').every((s) => s.gerable === undefined)).toBe(true)
  })
  it('sans annonce du serveur (lecture seule), aucune liste n\'est gérable', () => {
    expect(construireFiche(adr(undefined)).sections.every((s) => s.gerable === undefined)).toBe(true)
    expect(construireFiche(adr([])).sections.every((s) => s.gerable === undefined)).toBe(true)
  })
  it('un formulaire par type de lien : cible par recherche libre (jamais un ID tapé), attributs requis, textes présents', () => {
    const titres = (fr['action']?.['titre'] ?? {}) as Record<string, string>
    const libelles = (fr['action']?.['libelle'] ?? {}) as Record<string, Record<string, string>>
    const choix = fr['choix'] as Record<string, Record<string, string>>
    const manquants: string[] = []
    for (const lien of Object.keys(ATTRIBUTS_LIEN)) {
      const a = actionAjoutLien(lien, ['gap'])
      expect(a.champs[0]).toMatchObject({ cle: 'lien.cible', kind: 'reference', requis: true, types: ['gap'] })
      expect(a.champs.some((c) => c.kind === 'id')).toBe(false)
      if (!titres[a.cle]) manquants.push(`titre ${a.cle}`)
      if (!libelles[a.cle]?.['lien_cible']) manquants.push(`libellé cible ${a.cle}`)
      for (const c of a.champs) for (const o of c.options ?? []) if (!choix[c.espace ?? '']?.[o]) manquants.push(`${a.cle} ${c.espace}.${o}`)
    }
    expect(manquants).toEqual([])
  })
  it('construit le corps de la commande : ajout avec attributs, retrait par type et cible', () => {
    const a = actionAjoutLien('decide_pour', ['initiative'])
    expect(construireCorps(a, { 'lien.cible': 'ini-004', 'lien.bloquant': true, 'lien.requisAvant': 'fin_instruction' }, 'ADR-001').corps).toEqual({
      id: 'ADR-001', action: 'ajouter', lien: { type: 'decide_pour', cible: 'INI-004', bloquant: true, requisAvant: 'fin_instruction' },
    })
    expect(construireCorps(a, { 'lien.cible': 'INI-004' }, 'ADR-001').corps).toMatchObject({ lien: { bloquant: false } })
    expect(construireCorps(actionAjoutLien('inscrit_a', ['instance']), { 'lien.cible': 'REV-2026-12', 'lien.ordre': '2' }, 'ADR-001').corps).toMatchObject({ lien: { type: 'inscrit_a', cible: 'REV-2026-12', ordre: 2 } })
    expect(corpsRetraitLien('ADR-001', 'agit_sur', 'REG-SAAS-02')).toEqual({ id: 'ADR-001', action: 'retirer', lien: { type: 'agit_sur', cible: 'REG-SAAS-02' } })
  })
})

describe('lien modifie : champ et valeur', () => {
  it('la valeur est saisie en même temps que le champ, et affichée dans la liste', () => {
    expect(actionAjoutLien('modifie', ['application']).champs.map((c) => c.cle)).toEqual(['lien.cible', 'lien.champ', 'lien.valeur'])
    // La valeur proposée dépend du champ : matrice TIME ou statut d'application.
    expect(actionAjoutLien('modifie', ['application']).champs[2]?.dependDe).toEqual({ cle: 'lien.champ', options: { time: ['tolerate', 'invest', 'migrate', 'eliminate'], statut: ['actuelle', 'cible', 'a_decommissionner', 'decommissionnee'] } })
    const adrApi = construireFiche({ objet: { id: 'ADR-001', type: 'decision', titre: 'x', statut: 'soumise' }, sortants: [{ lien: { type: 'modifie', cible: 'APP-001', champ: 'time', valeur: 'migrate' }, cible: null }], entrants: [] })
    const s = adrApi.sections.find((x) => x.cle === 'sortant_modifie')
    expect(s?.colonnes.map((c) => c.cle)).toEqual(['modification'])
    expect(s?.lignes[0]?.champs.map((c) => c.valeur)).toEqual(['time|migrate'])
  })
})

describe('SectionLiens gérable', () => {
  let ecrire: ReturnType<typeof vi.fn>
  beforeEach(() => {
    ecrire = vi.fn(async () => ({}))
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(async () => [{ id: 'REG-SAAS-03', type: 'regle', titre: 'Autre règle', statut: 'active' }]), ecrire }))
    vi.stubGlobal('useSession', () => ({ etat: ref({ roles: ['architecte'] }) }))
    vi.stubGlobal('useFormatChamp', () => (c: { valeur: unknown }) => String(c.valeur ?? ''))
    vi.stubGlobal('useI18nStatut', () => ({ libelleStatut: (_t: string, s: string) => s }))
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('ref', ref)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const global = { plugins: [creerI18n()], components: { Carte, EtatVide, Tableau }, stubs: { IdLink: { props: ['id'], template: '<a>{{ id }}</a>' }, Pill: true, TexteAvecIds: true, FormulaireCommande: { props: ['action', 'idObjet'], emits: ['fait', 'ferme'], template: '<div class="formulaire-stub">{{ action.cle }}</div>' } } }
  const section = (gerable: boolean) => construireFiche(adr(gerable ? GERABLES : undefined)).sections.find((s) => s.cle === 'sortant_agit_sur') ?? { cle: '', sens: 'sortant' as const, colonnes: [], lignes: [] }

  it('liste gérable : le « + » ouvre l\'écran de recherche commun, puis le formulaire des seuls attributs ; chaque ligne a son « Retirer »', async () => {
    const w = mount(SectionLiens, { props: { section: section(true), idObjet: 'ADR-001' }, global, attachTo: document.body })
    expect(w.find('.btn-retirer').attributes('aria-label')).toBe('Retirer REG-SAAS-02 de la liste')
    await w.find('.carte-action button').trigger('click')
    await flushPromises()
    expect(document.querySelector('dialog h2')?.textContent).toBe('Viser une règle')
    ;(document.querySelector('.resultats button') as HTMLButtonElement).click()
    await flushPromises()
    expect(w.find('.formulaire-stub').text()).toBe('lier_agit_sur')
    w.unmount()
  })
  it('un lien sans attribut part directement après le choix dans la recherche (aucun formulaire)', async () => {
    const gap = { objet: { id: 'G-01', type: 'gap', titre: 'g', statut: 'ouvert' }, sortants: [], entrants: [], liensGerables: [{ lien: 'sert', cibles: ['enjeu'] }] } as never
    const s = construireFiche(gap).sections.find((x) => x.cle === 'sortant_sert') ?? { cle: '', sens: 'sortant' as const, colonnes: [], lignes: [] }
    const w = mount(SectionLiens, { props: { section: s, idObjet: 'G-01' }, global, attachTo: document.body })
    await w.find('.carte-action button').trigger('click')
    await flushPromises()
    ;(document.querySelector('.resultats button') as HTMLButtonElement).click()
    await flushPromises()
    expect(w.find('.formulaire-stub').exists()).toBe(false)
    expect(ecrire).toHaveBeenCalledWith('commandes/gererLien', 'POST', { id: 'G-01', action: 'ajouter', lien: { type: 'sert', cible: 'REG-SAAS-03' } })
    expect(w.emitted('change')).toHaveLength(1)
    w.unmount()
  })
  it('retirer appelle gererLien avec type et cible, puis demande de relire la fiche', async () => {
    const w = mount(SectionLiens, { props: { section: section(true), idObjet: 'ADR-001' }, global })
    await w.find('.btn-retirer').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/gererLien', 'POST', { id: 'ADR-001', action: 'retirer', lien: { type: 'agit_sur', cible: 'REG-SAAS-02' } })
    expect(w.emitted('change')).toHaveLength(1)
  })
  it('un refus du serveur est affiché, la liste reste inchangée', async () => {
    ecrire.mockRejectedValueOnce({ statusCode: 409, data: { code: 'etat_incompatible' } })
    const w = mount(SectionLiens, { props: { section: section(true), idObjet: 'ADR-001' }, global })
    await w.find('.btn-retirer').trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(w.emitted('change')).toBeUndefined()
  })
  it('dans l\'ADR, « Non-conformités acceptées » : le « + » propose de créer une non-conformité, qui est ajoutée avec la date de revue', async () => {
    const adrApi = { objet: { id: 'ADR-001', type: 'decision', titre: 'x', statut: 'soumise' }, sortants: [], entrants: [], liensGerables: [{ lien: 'accepte', cibles: ['nc'] }] } as never
    const s = construireFiche(adrApi).sections.find((x) => x.cle === 'sortant_accepte') ?? { cle: '', sens: 'sortant' as const, colonnes: [], lignes: [] }
    expect(s.gerable).toEqual({ lien: 'accepte', cibles: ['nc'] })
    const w = mount(SectionLiens, { props: { section: s, idObjet: 'ADR-001' }, global, attachTo: document.body })
    await w.find('.carte-action button').trigger('click')
    await flushPromises()
    expect(document.querySelector('dialog button.creer')?.textContent).toContain('Nouvelle non-conformité')
    ;(document.querySelector('.resultats button') as HTMLButtonElement).click()
    await flushPromises()
    expect(w.find('.formulaire-stub').text()).toBe('lier_accepte')
    w.unmount()
  })
  it('liste en lecture seule : ni « Ajouter » ni « Retirer »', () => {
    const w = mount(SectionLiens, { props: { section: section(false), idObjet: 'ADR-001' }, global })
    expect(w.find('.btn-lien').exists()).toBe(false)
  })
})

describe('liens des capacités (formulaires)', () => {
  it('un enjeu vise une capacité sans niveau ; une application la sert avec sa couverture', () => {
    expect(actionAjoutLien('vise', ['capacite']).champs.map((c) => c.cle)).toEqual(['lien.cible'])
    expect(actionAjoutLien('vise', ['gap']).champs.map((c) => c.cle)).toEqual(['lien.cible', 'lien.niveau'])
    expect(actionAjoutLien('sert', ['capacite']).champs.map((c) => c.cle)).toEqual(['lien.cible', 'lien.couverture'])
    expect(actionAjoutLien('sert', ['enjeu']).champs.map((c) => c.cle)).toEqual(['lien.cible'])
  })
  it('les options de couverture ont leur libellé', () => {
    const choix = fr['choix'] as Record<string, Record<string, string>>
    for (const o of ['totale', 'partielle']) expect(choix['lien_couverture']?.[o]).toMatch(/\S/)
  })
})
