import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ChoixPersonne from '~/components/socle/ChoixPersonne.vue'
import { creerI18n } from '~/i18n/options'
import { champsEnEdition, construireModification, valeurInitiale } from '~/utils/edition'
import { construireFiche } from '~/utils/fiches/construire'
import type { FicheApi, ObjetApi } from '~/utils/fiches/types'
import { construireCorps, type ActionConfig } from '~/utils/actions'
import { decoderPersonne, encoderPersonne, idAnnuaireSaisi, libellePersonne, PERSONNES_DELAI_MS, type ResultatRecherchePersonnes } from '~/utils/personnes'
import { configActionRevue } from '~/utils/revues'

// Annuaire partout (LLD annuaire-partout § 4) : choisir une personne dans l'annuaire, avec repli sur le texte libre. Données fictives.
const global = { plugins: [creerI18n()] }
const INES = { id: 'u-ines', nom: 'Inès Roux', direction: 'Direction des systèmes d\'information' }
const LEA = { id: 'u-lea', nom: 'Léa Moreau', direction: null }
const reponse = (...personnes: (typeof INES | typeof LEA)[]): ResultatRecherchePersonnes => ({ personnes, annuaireActif: true })

describe('ChoixPersonne', () => {
  const appels: string[] = []
  let lire: (chemin: string) => Promise<ResultatRecherchePersonnes>
  beforeEach(() => {
    vi.useFakeTimers()
    appels.length = 0
    lire = async (chemin) => {
      appels.push(chemin)
      return reponse(INES, LEA)
    }
    vi.stubGlobal('useApi', () => ({ lire: (c: string) => lire(c) }))
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })
  const monter = (props: Record<string, unknown> = {}) => mount(ChoixPersonne, { props: { modelValue: '', id: 'f-porteur', ...props }, global, attachTo: document.body })
  const taper = async (w: ReturnType<typeof monter>, texte: string) => {
    await w.find('input').setValue(texte)
    await vi.advanceTimersByTimeAsync(PERSONNES_DELAI_MS + 10)
    await flushPromises()
  }

  it('anti-rebond de 250 ms : une seule recherche pour une frappe rapide, aucune sous 2 caractères', async () => {
    const w = monter()
    await w.find('input').setValue('i')
    await w.find('input').setValue('in')
    await w.find('input').setValue('ine')
    await vi.advanceTimersByTimeAsync(PERSONNES_DELAI_MS - 50)
    expect(appels).toEqual([])
    await vi.advanceTimersByTimeAsync(100)
    await flushPromises()
    expect(appels).toEqual(['personnes/recherche?q=ine'])
    await taper(w, 'x')
    expect(appels).toHaveLength(1)
    w.unmount()
  })

  it('les suggestions montrent le nom et la direction, jamais d\'adresse ni de rôle', async () => {
    const w = monter()
    await taper(w, 'ro')
    const options = w.findAll('[role="option"]')
    expect(options).toHaveLength(2)
    expect(options[0]?.text()).toContain('Inès Roux')
    expect(options[0]?.text()).toContain('Direction des systèmes d\'information')
    expect(options[1]?.text()).toBe('Léa Moreau')
    expect(w.text()).not.toContain('@')
    expect(w.find('input').attributes('role')).toBe('combobox')
    w.unmount()
  })

  it('un clic sur une suggestion retient la personne de l\'annuaire (forme annuaire) et l\'affiche par son nom', async () => {
    const w = monter()
    await taper(w, 'ro')
    await w.findAll('[role="option"]')[0]?.trigger('click')
    const valeur = w.emitted('update:modelValue')?.at(-1)?.[0] as string
    expect(idAnnuaireSaisi(valeur)).toBe('u-ines')
    expect(decoderPersonne(valeur)).toEqual({ annuaire: 'u-ines' })
    await w.setProps({ modelValue: valeur })
    expect(w.find('input').exists()).toBe(false)
    expect(w.text()).toContain('Inès Roux')
    expect(w.text()).not.toContain('u-ines')
    // Retirer la personne rend le champ de texte, vide.
    await w.find('button.retirer').trigger('click')
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual([''])
    w.unmount()
  })

  it('une valeur déjà en forme annuaire s\'affiche par le nom servi par l\'API (repli sur l\'identifiant)', () => {
    const noms = { 'u-ines': { nom: 'Inès Roux', direction: null } }
    expect(monter({ modelValue: encoderPersonne({ annuaire: 'u-ines' }), noms }).text()).toContain('Inès Roux')
    expect(monter({ modelValue: encoderPersonne({ annuaire: 'u-inconnu' }) }).text()).toContain('u-inconnu')
  })

  it('sans choix, le texte tapé est gardé tel quel (texte libre)', async () => {
    const w = monter()
    await taper(w, 'Direction commerciale')
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual(['Direction commerciale'])
    expect(decoderPersonne('Direction commerciale')).toBe('Direction commerciale')
    w.unmount()
  })

  it('la dernière réponse gagne : une réponse tardive d\'une saisie périmée est ignorée', async () => {
    let finPremiere: (r: ResultatRecherchePersonnes) => void = () => undefined
    lire = (chemin) => {
      appels.push(chemin)
      return appels.length === 1 ? new Promise((resolve) => { finPremiere = resolve }) : Promise.resolve(reponse(LEA))
    }
    const w = monter()
    await taper(w, 'in')
    await taper(w, 'lea')
    expect(w.findAll('[role="option"]').map((o) => o.text())).toEqual(['Léa Moreau'])
    finPremiere(reponse(INES))
    await flushPromises()
    expect(w.findAll('[role="option"]').map((o) => o.text())).toEqual(['Léa Moreau'])
    w.unmount()
  })

  it('annuaire inactif ou en échec : aucune suggestion, la saisie libre reste possible', async () => {
    lire = async () => ({ personnes: [], annuaireActif: false })
    const w = monter()
    await taper(w, 'ine')
    expect(w.findAll('[role="option"]')).toHaveLength(0)
    lire = async () => { throw new Error('indisponible') }
    await taper(w, 'ines')
    expect(w.findAll('[role="option"]')).toHaveLength(0)
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual(['ines'])
    w.unmount()
  })

  it('clavier : flèches puis Entrée choisissent ; Entrée sans suggestion active appartient au formulaire ; Échap ferme sans remonter', async () => {
    const w = monter()
    await taper(w, 'ro')
    const entree = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true, bubbles: true })
    w.find('input').element.dispatchEvent(entree)
    expect(entree.defaultPrevented).toBe(false)
    await w.find('input').trigger('keydown', { key: 'ArrowDown' })
    await w.find('input').trigger('keydown', { key: 'ArrowDown' })
    expect(w.find('input').attributes('aria-activedescendant')).toBe(w.findAll('[role="option"]')[1]?.attributes('id'))
    await w.find('input').trigger('keydown', { key: 'Enter' })
    expect(idAnnuaireSaisi(w.emitted('update:modelValue')?.at(-1)?.[0] as string)).toBe('u-lea')
    w.unmount()
    const w2 = monter()
    await taper(w2, 'ro')
    expect(w2.find('input').attributes('aria-expanded')).toBe('true')
    const echap = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true, bubbles: true })
    w2.find('input').element.dispatchEvent(echap)
    await flushPromises()
    expect(echap.defaultPrevented).toBe(true)
    expect(w2.find('input').attributes('aria-expanded')).toBe('false')
    w2.unmount()
  })
})

describe('personne désignée : formulaires et fiche', () => {
  const objet = (porteur: unknown): ObjetApi => ({ id: 'ENJ-01', type: 'enjeu', titre: 'Fiabiliser', statut: 'valide', origine: 'sdsi', porteur, horizon: 2027, tags: [], corps: '' })

  it('encoder / décoder : texte libre inchangé, forme annuaire reconnue, un texte ne devient jamais une référence', () => {
    expect(decoderPersonne('  Inès Roux ')).toBe('Inès Roux')
    expect(decoderPersonne(encoderPersonne({ annuaire: 'u-ines' }))).toEqual({ annuaire: 'u-ines' })
    expect(idAnnuaireSaisi('annuaire:u-ines')).toBeNull()
    expect(encoderPersonne(null)).toBe('')
  })
  it('libellé : texte, nom d\'annuaire, repli sur l\'identifiant', () => {
    const noms = { 'u-ines': { nom: 'Inès Roux', direction: null } }
    expect(libellePersonne('Direction commerciale', noms)).toBe('Direction commerciale')
    expect(libellePersonne({ annuaire: 'u-ines' }, noms)).toBe('Inès Roux')
    expect(libellePersonne({ annuaire: 'u-x' }, noms)).toBe('u-x')
    expect(libellePersonne(null, noms)).toBe('')
  })
  it('la modification d\'un porteur : texte libre, ou forme annuaire envoyée au serveur ; inchangé, rien n\'est envoyé', () => {
    const champs = champsEnEdition('enjeu', ['porteur'])
    expect(champs.map((c) => c.kind)).toEqual(['personne'])
    const o = objet('Inès Roux')
    expect(construireModification('enjeu', champs, { porteur: 'Léa Moreau' }, o).corps).toEqual({ id: 'ENJ-01', champs: { porteur: 'Léa Moreau' } })
    expect(construireModification('enjeu', champs, { porteur: encoderPersonne({ annuaire: 'u-lea' }) }, o).corps).toEqual({ id: 'ENJ-01', champs: { porteur: { annuaire: 'u-lea' } } })
    expect(construireModification('enjeu', champs, { porteur: '' }, o).corps).toEqual({ id: 'ENJ-01', champs: { porteur: null } })
    const deja = objet({ annuaire: 'u-ines' })
    expect(valeurInitiale(deja, 'porteur')).toBe(encoderPersonne({ annuaire: 'u-ines' }))
    expect(construireModification('enjeu', champs, { porteur: valeurInitiale(deja, 'porteur') }, deja).vide).toBe(true)
  })
  it('les champs personne de nc, capacité et initiative sont décrits', () => {
    expect(champsEnEdition('nc', ['responsable']).map((c) => c.kind)).toEqual(['personne'])
    expect(champsEnEdition('capacite', ['responsableMetier']).map((c) => c.kind)).toEqual(['personne'])
    expect(champsEnEdition('initiative', ['porteur', 'sponsor']).map((c) => c.kind)).toEqual(['texte', 'personne'])
  })
  it('l\'action d\'une revue : le responsable se désigne comme une personne ; la valeur actuelle reprend la forme annuaire', () => {
    const config: ActionConfig = configActionRevue('modifier', { libelle: 'Livrer', responsable: { annuaire: 'u-ines' }, echeance: '2027-01-15', statut: 'a_faire' }, 0)
    const responsable = config.champs.find((c) => c.cle === 'action.responsable')
    expect(responsable?.kind).toBe('personne')
    const saisie = { 'action.libelle': 'Livrer', 'action.responsable': responsable?.defaut ?? '', 'action.echeance': '2027-01-15', 'action.statut': 'a_faire' }
    expect(construireCorps(config, saisie, 'REV-2026-12').corps).toMatchObject({ action: { responsable: { annuaire: 'u-ines' } } })
    expect(construireCorps(config, { ...saisie, 'action.responsable': 'Direction commerciale' }, 'REV-2026-12').corps).toMatchObject({ action: { responsable: 'Direction commerciale' } })
  })
  it('la fiche affiche le nom de l\'annuaire à la place de l\'identifiant', () => {
    const fiche: FicheApi = { objet: objet({ annuaire: 'u-ines' }), sortants: [], entrants: [], modifiable: [], statutsAtteignables: [], noms: { 'u-ines': { nom: 'Inès Roux', direction: null } } } as unknown as FicheApi
    const vue = construireFiche(fiche)
    expect(vue.attributs.find((a) => a.cle === 'porteur')?.valeur).toBe('Inès Roux')
    const libre = construireFiche({ ...fiche, objet: objet('Direction commerciale') })
    expect(libre.attributs.find((a) => a.cle === 'porteur')?.valeur).toBe('Direction commerciale')
    // Rejeu 19/12 (F2) : un porteur resté en identifiant brut se lit par son nom, jamais par l'identifiant.
    const brut = construireFiche({ ...fiche, objet: objet('59e14adf-8259-4b96-a3e8-3f23a95180d7'), noms: { '59e14adf-8259-4b96-a3e8-3f23a95180d7': { nom: 'Jean Hornecker', direction: null } } } as unknown as FicheApi)
    expect(brut.attributs.find((a) => a.cle === 'porteur')?.valeur).toBe('Jean Hornecker')
  })
})
