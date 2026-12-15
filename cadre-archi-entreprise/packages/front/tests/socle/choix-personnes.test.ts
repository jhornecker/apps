import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ChoixPersonnes from '~/components/socle/ChoixPersonnes.vue'
import { creerI18n } from '~/i18n/options'
import { configTache } from '~/utils/taches'
import { CREATIONS, construireCorps } from '~/utils/actions'
import { champsEnEdition, construireModification, valeurInitiale } from '~/utils/edition'
import { construireFiche } from '~/utils/fiches/construire'
import type { FicheApi, ObjetApi } from '~/utils/fiches/types'
import { decoderPersonnes, encoderPersonne, encoderPersonnes, joindrePersonnes, PERSONNES_DELAI_MS, separerPersonnes, type ResultatRecherchePersonnes } from '~/utils/personnes'

// Annuaire partout, suite (LLD annuaire-partout-suite § 2.2) : décideur, responsable de tâche, membres d'une instance, responsables d'une application. Données fictives.
const global = { plugins: [creerI18n()] }
const INES = { id: 'u-ines', nom: 'Inès Roux', direction: null }
const LEA = { id: 'u-lea', nom: 'Léa Moreau', direction: null }
const NOMS = { 'u-ines': { nom: 'Inès Roux', direction: null }, 'u-lea': { nom: 'Léa Moreau', direction: null } }
const instance = (membres: unknown): ObjetApi => ({ id: 'REV-2026-12', type: 'instance', titre: 'Comité', statut: 'planifiee', typeInstance: 'comite_dsi', date: '2026-12-20', dureeMin: 60, membres, actions: [], tags: [], corps: '' })

describe('valeur de formulaire d\'une liste de personnes', () => {
  it('encoder, séparer et décoder : textes libres et références d\'annuaire, sans doublon ni vide', () => {
    const saisie = encoderPersonnes(['a.durand', { annuaire: 'u-ines' }, 'a.durand', ' '])
    expect(separerPersonnes(saisie)).toHaveLength(3)
    expect(decoderPersonnes(saisie)).toEqual(['a.durand', { annuaire: 'u-ines' }])
    expect(decoderPersonnes('')).toEqual([])
    expect(encoderPersonnes(null)).toBe('')
  })
})

describe('modification des membres d\'une instance', () => {
  it('le champ est un choix multiple de personnes ; la valeur actuelle reprend les deux formes', () => {
    const champs = champsEnEdition('instance', ['membres'])
    expect(champs.map((c) => c.kind)).toEqual(['personnes'])
    const o = instance(['a.durand', { annuaire: 'u-ines' }])
    expect(valeurInitiale(o, 'membres', 'personnes')).toBe(joindrePersonnes(['a.durand', encoderPersonne({ annuaire: 'u-ines' })]))
    expect(construireModification('instance', champs, { membres: valeurInitiale(o, 'membres', 'personnes') }, o).vide).toBe(true)
    const modif = construireModification('instance', champs, { membres: joindrePersonnes(['a.durand', encoderPersonne({ annuaire: 'u-lea' })]) }, o)
    expect(modif.corps).toEqual({ id: 'REV-2026-12', champs: { membres: ['a.durand', { annuaire: 'u-lea' }] } })
    expect(construireModification('instance', champs, { membres: '' }, o).corps).toMatchObject({ champs: { membres: [] } })
  })
})

describe('champs personne des autres objets', () => {
  it('décideur de décision et responsables d\'application se désignent comme une personne', () => {
    expect(champsEnEdition('decision', ['decideur']).map((c) => [c.kind, c.requis])).toEqual([['personne', true]])
    expect(champsEnEdition('application', ['responsableMetier', 'responsableIt']).map((c) => c.kind)).toEqual(['personne', 'personne'])
    const o: ObjetApi = { id: 'ADR-001', type: 'decision', titre: 'Choix', statut: 'brouillon', typeDecision: 'adr', decideur: 'DSI', tags: [], corps: '' }
    const champs = champsEnEdition('decision', ['decideur'])
    expect(construireModification('decision', champs, { decideur: encoderPersonne({ annuaire: 'u-ines' }) }, o).corps).toEqual({ id: 'ADR-001', champs: { decideur: { annuaire: 'u-ines' } } })
    expect(construireModification('decision', champs, { decideur: '' }, o).erreurs).toEqual([{ cle: 'decideur', code: 'requis' }])
  })
  it('la création d\'une décision et le formulaire de tâche envoient la forme annuaire', () => {
    expect(CREATIONS['decision']?.champs.find((c) => c.cle === 'decideur')?.kind).toBe('personne')
    const config = configTache('modifier', { id: 'T-01', libelle: 'Compléter', responsable: { annuaire: 'u-ines' }, echeance: '2026-12-30', statut: 'todo', revue: null, issue: null, creeLe: '2026-12-01', creePar: 'a.durand', clotureLe: null, cloturePar: null, motif: '' })
    const responsable = config.champs.find((c) => c.cle === 'tache.responsable')
    expect(responsable?.kind).toBe('personne')
    expect(responsable?.defaut).toBe(encoderPersonne({ annuaire: 'u-ines' }))
    const saisie = { 'tache.libelle': 'Compléter', 'tache.responsable': responsable?.defaut ?? '', 'tache.echeance': '2026-12-30' }
    expect(construireCorps(config, saisie, 'ADR-001').corps).toMatchObject({ tache: { responsable: { annuaire: 'u-ines' } } })
    expect(construireCorps(config, { ...saisie, 'tache.responsable': 'k.leroy' }, 'ADR-001').corps).toMatchObject({ tache: { responsable: 'k.leroy' } })
  })
})

describe('lecture : noms', () => {
  const fiche = (objet: ObjetApi): FicheApi => ({ objet, sortants: [], entrants: [], modifiable: [], statutsAtteignables: [], noms: NOMS }) as unknown as FicheApi
  it('la fiche d\'une instance montre les membres par leur nom, un texte libre tel quel', () => {
    const vue = construireFiche(fiche(instance(['a.durand', { annuaire: 'u-ines' }])))
    expect(vue.attributs.find((a) => a.cle === 'membres')?.valeur).toEqual(['A. Durand', 'Inès Roux'])
  })
  it('la fiche d\'une décision montre le décideur par son nom', () => {
    const o: ObjetApi = { id: 'ADR-001', type: 'decision', titre: 'Choix', statut: 'brouillon', typeDecision: 'adr', decideur: { annuaire: 'u-lea' }, tags: [], corps: '' }
    expect(construireFiche(fiche(o)).attributs.find((a) => a.cle === 'decideur')?.valeur).toBe('Léa Moreau')
    expect(construireFiche(fiche({ ...o, decideur: 'DSI' })).attributs.find((a) => a.cle === 'decideur')?.valeur).toBe('DSI')
  })
})

describe('ChoixPersonnes', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    const reponse: ResultatRecherchePersonnes = { personnes: [INES, LEA], annuaireActif: true }
    vi.stubGlobal('useApi', () => ({ lire: async () => reponse }))
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })
  const monter = (props: Record<string, unknown> = {}) => mount(ChoixPersonnes, { props: { modelValue: '', id: 'f-membres', noms: NOMS, ...props }, global, attachTo: document.body })
  const taper = async (w: ReturnType<typeof monter>, texte: string) => {
    await w.find('input').setValue(texte)
    await vi.advanceTimersByTimeAsync(PERSONNES_DELAI_MS + 10)
    await flushPromises()
  }
  const dernier = (w: ReturnType<typeof monter>): string => (w.emitted('update:modelValue')?.at(-1)?.[0] as string | undefined) ?? ''

  it('les personnes choisies s\'affichent par leur nom et se retirent une à une', async () => {
    const w = monter({ modelValue: joindrePersonnes(['a.durand', encoderPersonne({ annuaire: 'u-ines' })]) })
    expect(w.findAll('li').map((l) => l.text())).toEqual(['a.durand', 'Inès Roux'])
    await w.findAll('li')[1]?.find('button').trigger('click')
    expect(decoderPersonnes(dernier(w))).toEqual(['a.durand'])
    w.unmount()
  })
  it('une suggestion de l\'annuaire s\'ajoute aussitôt, le champ se vide', async () => {
    const w = monter({ modelValue: joindrePersonnes(['a.durand']) })
    await taper(w, 'ro')
    await w.findAll('[role="option"]')[1]?.trigger('click')
    await flushPromises()
    expect(decoderPersonnes(dernier(w))).toEqual(['a.durand', { annuaire: 'u-lea' }])
    expect((w.find('input').element as HTMLInputElement).value).toBe('')
    w.unmount()
  })
  it('un texte libre s\'ajoute par le bouton ; le bouton est inactif sans texte ; pas de doublon', async () => {
    const w = monter({ modelValue: joindrePersonnes(['Direction distribution']) })
    expect(w.find('button.bouton-ajouter').attributes('disabled')).toBeDefined()
    await taper(w, 'Direction distribution')
    await w.find('button.bouton-ajouter').trigger('click')
    expect(w.emitted('update:modelValue')).toBeUndefined()
    await taper(w, 'Comité métier')
    await w.find('button.bouton-ajouter').trigger('click')
    expect(decoderPersonnes(dernier(w))).toEqual(['Direction distribution', 'Comité métier'])
    w.unmount()
  })
  it('Entrée sur un texte libre l\'ajoute sans valider le formulaire', async () => {
    const w = monter()
    await taper(w, 'Comité métier')
    const entree = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true, bubbles: true })
    w.find('input').element.dispatchEvent(entree)
    await flushPromises()
    expect(entree.defaultPrevented).toBe(true)
    expect(decoderPersonnes(dernier(w))).toEqual(['Comité métier'])
    w.unmount()
  })
})
