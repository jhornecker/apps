import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import CalendrierSaisie from '~/components/fiches/CalendrierSaisie.vue'
import FormulaireEdition from '~/components/fiches/FormulaireEdition.vue'
import Carte from '~/components/socle/Carte.vue'
import { creerI18n } from '~/i18n/options'
import { construireFiche } from '~/utils/fiches/construire'
import type { FicheApi } from '~/utils/fiches/types'
import { transportMemoire } from './transport-memoire'

// Calendrier, champs calculés, noms et applications touchées : le front affiche ce que le serveur rend (UX-E20-F5), il ne calcule rien.
const calendrier = { debut: '2027-T3', duree: 2, fin: '2027-T4', provisoire: false, lotsFinissentLe: null }
const sortie = (c: Partial<typeof calendrier>, origine: 'saisie' | 'budget' = 'saisie') => ({ calendrier: { ...calendrier, ...c }, origineDuree: origine })
const ficheApi = (extra: Partial<FicheApi> = {}): FicheApi => ({
  objet: { id: 'INI-001', type: 'initiative', titre: 'Portail', statut: 'brouillon', categorie: 'evolution', sponsor: null, porteur: 'm.martin', tags: [], corps: 'T', creePar: 'a', creeLe: '2026-11-20', modifiePar: 'a', modifieLe: '2026-11-28' },
  sortants: [], entrants: [], modifiable: ['titre'], empreinte: 'emp-1', calendrier, calcules: { chargeInterneJh: 1200, taille: 'M', accompagnementPct: 15 }, maturiteChiffrage: 'macro',
  ...extra,
})
let transport: ReturnType<typeof transportMemoire>
const global = { plugins: [creerI18n()], components: { Carte } }
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('useFormat', () => ({ date: (d: string) => d, nombre: (n: number) => String(n) }))
  vi.stubGlobal('useSession', () => ({ etat: ref({ roles: ['architecte'] }) }))
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => ({ origines: [], portefeuilles: [], erreur: null, source: 'fichier' })), charger: async () => undefined, libelle: (c: string) => c }))
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
const avec = (reponses: Record<string, unknown>) => { transport = transportMemoire(reponses); vi.stubGlobal('useApi', () => transport) }

describe('CalendrierSaisie : aperçu du serveur', () => {
  it('début + durée : la fin affichée est celle de l\'aperçu (rien n\'est additionné dans le front) et la saisie est annoncée', async () => {
    avec({ 'initiatives/INI-001/calendrier/apercu?mode=debut&debut=2027-T1&duree=3': sortie({ debut: '2027-T1', duree: 3, fin: '2027-T3' }) })
    const w = mount(CalendrierSaisie, { props: { id: 'INI-001', calendrier }, global })
    expect(w.get('[data-testid="fin-calculee"]').text()).toContain('T4 2027')
    expect(transport.appels).toHaveLength(0)
    await w.get('#e-debut').setValue('2027-T1')
    await w.get('#e-duree').setValue('3')
    await vi.advanceTimersByTimeAsync(400)
    await flushPromises()
    expect(w.get('[data-testid="fin-calculee"]').text()).toContain('T3 2027')
    expect(w.emitted('update:saisie')?.at(-1)).toEqual([{ mode: 'debut', debut: '2027-T1', duree: 3 }])
    expect(w.get('[data-testid="fin-calculee"]').attributes('aria-live')).toBe('polite')
  })

  it('« Je connais la fin » sans durée : l\'aperçu est demandé sans durée, le début calculé et l\'origine « budget » sont dits', async () => {
    avec({ 'initiatives/INI-001/calendrier/apercu?mode=fin&fin=2027-T4': sortie({ debut: '2027-T2', duree: 3 }, 'budget') })
    const w = mount(CalendrierSaisie, { props: { id: 'INI-001', calendrier }, global })
    await w.get('[data-testid="mode-fin"]').setValue()
    await w.get('#e-duree').setValue('')
    await w.get('#e-fin-souhaitee').setValue('2027-T4')
    await vi.advanceTimersByTimeAsync(400)
    await flushPromises()
    expect(transport.appels.at(-1)?.chemin).toBe('initiatives/INI-001/calendrier/apercu?mode=fin&fin=2027-T4')
    const texte = w.get('[data-testid="fin-calculee"]').text()
    expect(texte).toContain('T2 2027')
    expect(texte).toContain('durée déduite du budget : 3 trimestres')
  })

  it('refus du serveur (sans équipe, pas de durée) : son motif est affiché, aucune saisie périmée', async () => {
    avec({ 'initiatives/INI-001/calendrier/apercu?mode=fin&fin=2027-T4': () => { throw { statusCode: 422, data: { erreur: { code: 'calendrier_incomplet', manque: 'duree' } } } } })
    const w = mount(CalendrierSaisie, { props: { id: 'INI-001', calendrier }, global })
    await w.get('[data-testid="mode-fin"]').setValue()
    await w.get('#e-duree').setValue('')
    await w.get('#e-fin-souhaitee').setValue('2027-T4')
    await vi.advanceTimersByTimeAsync(400)
    await flushPromises()
    expect(w.get('[data-testid="refus-calendrier"]').text()).toContain('sans équipe, Cadre ne peut pas la déduire du budget')
    // Le refus est annoncé (zone `status`) et rattaché aux champs, qui passent invalides tant que le serveur refuse.
    expect(w.get('#e-calendrier-calcule').attributes('role')).toBe('status')
    for (const champ of ['#e-fin-souhaitee', '#e-duree']) {
      expect(w.get(champ).attributes('aria-describedby')).toContain('e-calendrier-calcule')
      expect(w.get(champ).attributes('aria-invalid')).toBe('true')
    }
  })

  it('durée hors bornes : le refus du serveur est traduit', async () => {
    avec({ 'initiatives/INI-001/calendrier/apercu?mode=debut&debut=2027-T3&duree=99': () => { throw { statusCode: 422, data: { erreur: { code: 'duree_hors_bornes', duree: 99 } } } } })
    const w = mount(CalendrierSaisie, { props: { id: 'INI-001', calendrier }, global })
    await w.get('#e-duree').setValue('99')
    await vi.advanceTimersByTimeAsync(400)
    await flushPromises()
    expect(w.get('[data-testid="refus-calendrier"]').text()).toContain('entre 1 et 40 trimestres')
  })
})

describe('FormulaireEdition : calendrier, calculé par Cadre, coût', () => {
  const monter = (f: FicheApi) => mount(FormulaireEdition, { props: { fiche: construireFiche(f) }, global, attachTo: document.body })
  it('le calendrier s\'écrit par definirCalendrier (PATCH), pas par modifierObjet ; aucune saisie de coût, de devise ni d\'échéance', async () => {
    avec({ 'initiatives/INI-001/calendrier/apercu?mode=debut&debut=2027-T3&duree=4': sortie({ duree: 4, fin: '2028-T2' }) })
    const w = monter(ficheApi())
    for (const id of ['#e-valeur_cout_build', '#e-valeur_cout_runAnnuel', '#e-valeur_cout_devise', '#e-echeance', '#e-confiance']) expect(w.find(id).exists()).toBe(false)
    await w.get('#e-duree').setValue('4')
    await vi.advanceTimersByTimeAsync(400)
    await flushPromises()
    await w.get('form').trigger('submit')
    await flushPromises()
    const ecriture = transport.appels.find((a) => a.methode !== 'GET')
    expect(ecriture).toEqual({ methode: 'POST', chemin: 'commandes/definirCalendrier', corps: { id: 'INI-001', saisie: { mode: 'debut', debut: '2027-T3', duree: 4 }, empreinte: 'emp-1' } })
    expect(transport.appels.filter((a) => a.chemin === 'commandes/modifierObjet')).toEqual([])
    expect(w.emitted('enregistre')).toHaveLength(1)
    w.unmount()
  })

  it('refus du serveur à l\'enregistrement : message affiché, formulaire conservé', async () => {
    avec({
      'initiatives/INI-001/calendrier/apercu?mode=fin&fin=2027-T4': sortie({ debut: '2027-T2', duree: 3 }, 'budget'),
      'commandes/definirCalendrier': () => { throw { statusCode: 422, data: { erreur: { code: 'calendrier_incomplet', manque: 'cout_equipe' } } } },
    })
    const w = monter(ficheApi())
    await w.get('[data-testid="mode-fin"]').setValue()
    await w.get('#e-duree').setValue('')
    await w.get('#e-fin-souhaitee').setValue('2027-T4')
    await vi.advanceTimersByTimeAsync(400)
    await flushPromises()
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain('Le coût trimestriel de l\'équipe n\'est pas renseigné')
    expect(w.emitted('enregistre')).toBeUndefined()
    w.unmount()
  })

  it('calendrier refusé par l\'aperçu : rien n\'est écrit, pas même les autres champs modifiés', async () => {
    avec({ 'initiatives/INI-001/calendrier/apercu?mode=debut&debut=2027-T3&duree=1': () => { throw { statusCode: 400, data: { erreur: { code: 'validation', chemin: 'duree', detail: 'inferieure_aux_lots' } } } } })
    const w = monter(ficheApi())
    await w.get('#e-titre').setValue('Portail distributeurs')
    await w.get('#e-duree').setValue('1')
    await vi.advanceTimersByTimeAsync(400)
    await flushPromises()
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(transport.appels.filter((a) => a.methode !== 'GET')).toEqual([])
    expect(w.get('[role="alert"]').text()).toContain('plus courte que la somme des durées des lots')
    expect(w.emitted('enregistre')).toBeUndefined()
    w.unmount()
  })

  it('« Calculé par Cadre, non saisi » lit `calcules` de la fiche ; vide : le dit ; la maturité est en lecture seule', () => {
    avec({})
    const w = monter(ficheApi())
    const encart = w.get('[data-testid="calcule-par-cadre"]').text()
    expect(encart).toContain('taille M')
    expect(encart).toContain('charge interne (j/h) 1200')
    expect(encart).toContain('accompagnement (%) · paramètre de l\'exercice 15')
    expect(w.get('[data-testid="maturite"]').text()).toContain('Macro')
    expect(transport.appels).toHaveLength(0)
    w.unmount()
    const vide = monter(ficheApi({ calcules: {} }))
    expect(vide.get('[data-testid="calcule-par-cadre"]').text()).toContain('rien à calculer tant que le coût n\'est pas saisi')
    vide.unmount()
  })
})

describe('construireFiche : ce que le serveur rend est lu tel quel', () => {
  it('criticité et TIME des applications touchées viennent des liens (aucune relecture par application)', () => {
    const f = construireFiche(ficheApi({ sortants: [{ lien: { type: 'touche', cible: 'APP-001' }, cible: { id: 'APP-001', type: 'application', titre: 'ERP', statut: 'actuelle' }, criticite: 'haute', time: 'invest' }] }))
    const ligne = f.sections.find((s) => s.cle === 'sortant_touche')?.lignes[0]
    expect(ligne?.application).toEqual({ criticite: 'haute', time: 'invest' })
  })
  it('calendrier, calcules, maturité et réponses déduites sont portés par la fiche', () => {
    const f = construireFiche(ficheApi({ qualificationDeduite: { sponsor: 'DSI', nature: 'evolution' } }))
    expect(f.calendrier?.fin).toBe('2027-T4')
    expect(f.calcules?.taille).toBe('M')
    expect(f.maturiteChiffrage).toBe('macro')
    expect(f.qualificationDeduite).toEqual({ sponsor: 'DSI', nature: 'evolution' })
  })
})
