import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import IdLink from '~/components/socle/IdLink.vue'
import ReferenceRecherche from '~/components/socle/ReferenceRecherche.vue'
import { REFERENCES_DELAI_MS, useReferences } from '~/composables/useReferences'
import { creerI18n } from '~/i18n/options'
import { ACTIONS, CREATIONS, construireCorps, type ActionConfig } from '~/utils/actions'
import { estId } from '~/utils/ids'
import { etiquette, suggestionExacte, urlReferences, type Reference } from '~/utils/references'

const NuxtLink = defineComponent({ props: { to: { type: String, required: true } }, setup: (p, { slots }) => () => h('a', { href: p.to }, slots['default']?.()) })
const global = { plugins: [creerI18n()], stubs: { NuxtLink } }

const R = (id: string, titre: string, extra: Partial<Reference> = {}): Reference => ({ id, type: id.startsWith('REG') ? 'regle' : 'revue', titre, statut: id.startsWith('REG') ? 'active' : 'planifiee', ...extra })
const REGLES = [R('REG-DON-01', 'Un référentiel maître par donnée'), R('REG-DON-02', 'Données hébergées dans l\'UE')]

describe('utils des références', () => {
  it('étiquette « ID · libellé » ; ID seul si le libellé est vide', () => {
    expect(etiquette({ id: 'INI-006', titre: 'Référentiel client unique' })).toBe('INI-006 · Référentiel client unique')
    expect(etiquette({ id: 'INI-006', titre: '' })).toBe('INI-006')
  })
  it('URL : types obligatoires, statuts et limite facultatifs, saisie encodée', () => {
    expect(urlReferences('3 décembre', ['revue'], ['planifiee', 'ordre_du_jour_valide'], 8)).toBe('references?texte=3+d%C3%A9cembre&types=revue&statuts=planifiee%2Cordre_du_jour_valide&limite=8')
    expect(urlReferences('', ['regle', 'gap'])).toBe('references?texte=&types=regle%2Cgap')
  })
  it('ID saisi en entier : reconnu sans tenir compte de la casse ; sinon rien', () => {
    expect(suggestionExacte(' reg-don-01 ', REGLES)?.id).toBe('REG-DON-01')
    expect(suggestionExacte('REG-DON', REGLES)).toBeUndefined()
    expect(suggestionExacte('', REGLES)).toBeUndefined()
  })
})

describe('useReferences', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })
  const cible = () => ({ types: ['regle'] as const, statuts: undefined })

  it('temporise la saisie : une seule requête pour une rafale de frappes', async () => {
    const lire = vi.fn(async () => REGLES) as never
    const { saisir, suggestions } = useReferences(lire, cible)
    saisir('r'); saisir('re'); saisir('reg')
    await vi.advanceTimersByTimeAsync(REFERENCES_DELAI_MS - 1)
    expect(lire).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(lire).toHaveBeenCalledTimes(1)
    expect(suggestions.value).toEqual(REGLES)
  })

  it('ignore la réponse tardive d\'une saisie périmée', async () => {
    let finir: (v: Reference[]) => void = () => undefined
    const lire = vi.fn()
      .mockImplementationOnce(() => new Promise<Reference[]>((r) => { finir = r }))
      .mockImplementationOnce(async () => [R('REG-DON-02', 'Données')]) as never
    const { saisir, suggestions, chercher } = useReferences(lire, cible)
    const premiere = chercher('don')
    saisir('donn')
    await vi.advanceTimersByTimeAsync(REFERENCES_DELAI_MS)
    finir(REGLES)
    await premiere
    expect(suggestions.value.map((s) => s.id)).toEqual(['REG-DON-02'])
  })

  it('réutilise le résultat d\'une saisie déjà cherchée ; une erreur vide les suggestions', async () => {
    const lire = vi.fn(async () => REGLES) as never
    const u = useReferences(lire, cible)
    await u.chercher('reg'); await u.chercher('REG')
    expect(lire).toHaveBeenCalledTimes(1)
    const casse = useReferences((async () => { throw new Error('x') }) as never, cible)
    await casse.chercher('reg')
    expect(casse.etat.value).toBe('erreur')
    expect(casse.suggestions.value).toEqual([])
  })
})

describe('ReferenceRecherche', () => {
  beforeEach(() => {
    vi.stubGlobal('useApi', () => ({ lire: async (chemin: string) => (chemin.includes('types=revue') ? REVUES : chemin.includes('texte=REG-DON-01') ? [REGLES[0]] : chemin.includes('texte=zzz') ? [] : REGLES) }))
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })
  const REVUES = [R('REV-2026-09', 'Revue de décembre', { date: '2026-12-03', instance: 'design_authority' })]
  const monter = (props: Record<string, unknown> = {}) => mount(ReferenceRecherche, { props: { modelValue: '', types: ['regle'], id: 'f-regle', ...props }, global, attachTo: document.body })
  const taper = async (w: ReturnType<typeof monter>, texte: string) => {
    await w.find('input').setValue(texte)
    await vi.advanceTimersByTimeAsync(REFERENCES_DELAI_MS + 10)
    await flushPromises()
  }

  it('on tape, les suggestions « ID · libellé · statut » apparaissent, un clic retient l\'ID', async () => {
    vi.useFakeTimers()
    const w = monter()
    await taper(w, 'reg')
    const options = w.findAll('[role="option"]')
    expect(options).toHaveLength(2)
    expect(options[0]?.text()).toContain('REG-DON-01')
    expect(options[0]?.text()).toContain('Un référentiel maître par donnée')
    await options[1]?.trigger('click')
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual(['REG-DON-02'])
    expect((w.find('input').element as HTMLInputElement).value).toBe('REG-DON-02 · Données hébergées dans l\'UE')
    w.unmount()
  })

  it('clavier : flèches puis Entrée retient la suggestion sans envoyer le formulaire', async () => {
    vi.useFakeTimers()
    const w = monter()
    await taper(w, 'reg')
    const entree = (touche: string) => { const e = new KeyboardEvent('keydown', { key: touche, cancelable: true, bubbles: true }); w.find('input').element.dispatchEvent(e); return e }
    entree('ArrowDown'); entree('ArrowDown')
    await w.vm.$nextTick()
    expect(w.find('input').attributes('aria-activedescendant')).toBeDefined()
    const e = entree('Enter')
    expect(e.defaultPrevented).toBe(true)
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual(['REG-DON-02'])
    w.unmount()
  })

  it('Échap ferme la liste et n\'atteint pas le dialogue qui porte le champ', async () => {
    vi.useFakeTimers()
    const w = monter()
    await taper(w, 'reg')
    const e = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true, bubbles: true })
    w.find('input').element.dispatchEvent(e)
    await w.vm.$nextTick()
    expect(e.defaultPrevented).toBe(true)
    expect(w.find('input').attributes('aria-expanded')).toBe('false')
    w.unmount()
  })

  it('annonce le nombre de suggestions aux lecteurs d\'écran (une seule zone d\'état)', async () => {
    vi.useFakeTimers()
    const w = monter()
    await taper(w, 'reg')
    expect(w.find('[role="status"]').text()).toBe('2 suggestions')
    expect(w.findAll('[role="status"]')).toHaveLength(1)
    await taper(w, 'zzz')
    expect(w.find('[role="status"]').text()).toContain('Aucun objet ne correspond')
    w.unmount()
  })

  it('un texte sans correspondance n\'est jamais retenu : message, valeur vide', async () => {
    vi.useFakeTimers()
    const w = monter()
    await taper(w, 'zzz')
    expect(w.text()).toContain('Aucun objet ne correspond à « zzz »')
    await w.find('input').trigger('blur')
    expect(w.emitted('update:modelValue')?.at(-1) ?? ['']).toEqual([''])
    w.unmount()
  })

  it('un ID saisi en entier est retenu à la sortie du champ', async () => {
    vi.useFakeTimers()
    const w = monter()
    await taper(w, 'reg-don-01')
    await w.find('input').trigger('focusout')
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual(['REG-DON-01'])
    w.unmount()
  })

  it('modifier la saisie après un choix efface la valeur retenue ; la croix efface tout', async () => {
    vi.useFakeTimers()
    const w = monter()
    await taper(w, 'reg')
    await w.findAll('[role="option"]')[0]?.trigger('click')
    await taper(w, 'autre')
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual([''])
    await w.find('button.effacer').trigger('click')
    expect((w.find('input').element as HTMLInputElement).value).toBe('')
    w.unmount()
  })

  it('valeur initiale : retrouve son libellé', async () => {
    vi.useFakeTimers()
    const w = monter({ modelValue: 'REG-DON-01' })
    await flushPromises()
    await vi.advanceTimersByTimeAsync(10)
    await flushPromises()
    expect((w.find('input').element as HTMLInputElement).value).toBe('REG-DON-01 · Un référentiel maître par donnée')
    w.unmount()
  })

  it('une revue se présente par sa date et son instance', async () => {
    vi.useFakeTimers()
    const w = monter({ types: ['revue'], statuts: ['planifiee'] })
    await taper(w, '3 décembre')
    expect(w.find('[role="option"]').text()).toContain('3 décembre 2026')
    expect(w.find('[role="option"]').text()).toContain('Design authority')
    w.unmount()
  })

  it('valeur fixe : « À la fin de l\'instruction » proposée avec les revues, retenue telle quelle (minuscules)', async () => {
    vi.useFakeTimers()
    const w = monter({ types: ['revue'], fixes: ['fin_instruction'] })
    await taper(w, 'fin')
    const options = w.findAll('[role="option"]')
    expect(options[0]?.text()).toBe('À la fin de l\'instruction')
    expect(options[0]?.find('.id').exists()).toBe(false)
    await options[0]?.trigger('click')
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual(['fin_instruction'])
    expect((w.find('input').element as HTMLInputElement).value).toBe('À la fin de l\'instruction')
    w.unmount()
  })

  it('valeur initiale fixe : retrouve son libellé sans appeler le serveur', async () => {
    vi.useFakeTimers()
    const w = monter({ types: ['revue'], fixes: ['fin_instruction'], modelValue: 'fin_instruction' })
    await flushPromises()
    expect((w.find('input').element as HTMLInputElement).value).toBe('À la fin de l\'instruction')
    w.unmount()
  })

  it('accessibilité : combobox relié à sa liste, invalide signalé', async () => {
    vi.useFakeTimers()
    const w = monter({ invalide: true, decrit: 'e-regle' })
    const champ = w.find('input')
    expect(champ.attributes('role')).toBe('combobox')
    expect(champ.attributes('aria-controls')).toBe(w.find('[role="listbox"]').attributes('id'))
    expect(champ.attributes('aria-invalid')).toBe('true')
    expect(champ.attributes('aria-describedby')).toBe('e-regle')
    w.unmount()
  })
})

describe('configuration des formulaires', () => {
  const toutes: ActionConfig[] = [...Object.values(ACTIONS).flat(), ...Object.values(CREATIONS)]
  it('plus aucun ID existant à taper : chaque champ qui désigne un objet est une recherche à autocomplétion', () => {
    const idsTapes = toutes.flatMap((a) => a.champs.filter((c) => c.kind === 'id').map((c) => `${a.cle}.${c.cle}`))
    // Seul l'identifiant d'un objet À CRÉER reste saisi.
    expect(idsTapes).toEqual(['creer_application.id'])
  })
  it('aucun champ texte ne demande un identifiant d\'objet existant (même déguisé par son exemple)', () => {
    const deguises = toutes.flatMap((a) => a.champs.filter((c) => c.kind !== 'reference' && c.kind !== 'id' && c.exemple !== undefined && estId(c.exemple)).map((c) => `${a.cle}.${c.cle}`))
    expect(deguises).toEqual([])
  })
  it('« requis avant » : recherche de revue à venir, avec « fin d\'instruction » en valeur fixe', () => {
    const champs = [ACTIONS.initiative.find((a) => a.cle === 'rediger_adr'), ACTIONS.initiative.find((a) => a.cle === 'rediger_adr_assistant')].flatMap((a) => a?.champs.filter((c) => c.cle.endsWith('requisAvant')) ?? [])
    expect(champs).toHaveLength(2)
    for (const c of champs) expect(c).toMatchObject({ kind: 'reference', types: ['revue'], statuts: ['planifiee', 'ordre_du_jour_valide'], fixes: ['fin_instruction'] })
    const rediger = ACTIONS.initiative.find((a) => a.cle === 'rediger_adr') as ActionConfig
    expect(construireCorps(rediger, { titre: 'x', decideur: 'y', 'initiative.bloquant': true, 'initiative.requisAvant': 'fin_instruction' }, 'INI-001').corps).toMatchObject({ initiative: { requisAvant: 'fin_instruction' } })
    expect(construireCorps(rediger, { titre: 'x', decideur: 'y', 'initiative.bloquant': true, 'initiative.requisAvant': 'rev-2026-09' }, 'INI-001').corps).toMatchObject({ initiative: { requisAvant: 'REV-2026-09' } })
  })
  it('chaque champ `reference` déclare au moins un type d\'objet', () => {
    for (const a of toutes) for (const c of a.champs.filter((x) => x.kind === 'reference')) expect(c.types?.length, `${a.cle}.${c.cle}`).toBeGreaterThan(0)
  })
  it('les revues proposées pour inscrire un ADR sont celles à venir', () => {
    const inscrire = ACTIONS.adr.find((a) => a.cle === 'inscrire')
    expect(inscrire?.champs.find((c) => c.cle === 'revue')?.statuts).toEqual(['planifiee', 'ordre_du_jour_valide'])
  })
  it('l\'ID retenu part en majuscules dans le corps de la commande', () => {
    const viser = ACTIONS.initiative.find((a) => a.cle === 'viser_gap') as ActionConfig
    expect(construireCorps(viser, { 'lien.cible': 'g-05', 'lien.niveau': 'reduit' }, 'INI-006').corps).toMatchObject({ lien: { cible: 'G-05' } })
  })
})

describe('IdLink avec libellé', () => {
  it('affiche « ID · libellé », libellé complet en infobulle ; sans libellé, inchangé', () => {
    const w = mount(IdLink, { props: { id: 'INI-006', titre: 'Référentiel client unique' }, global })
    expect(w.text()).toContain('INI-006')
    expect(w.text()).toContain('Référentiel client unique')
    expect(w.find('.ref').attributes('title')).toBe('INI-006 · Référentiel client unique')
    expect(w.find('a').attributes('href')).toBe('/fiches/INI-006')
    const seul = mount(IdLink, { props: { id: 'INI-006' }, global })
    expect(seul.find('.ref').exists()).toBe(false)
    expect(seul.text()).toBe('INI-006')
  })
})
