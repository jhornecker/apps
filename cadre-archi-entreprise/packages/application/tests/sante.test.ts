import type { EvenementObservabilite, Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AssistantFactice, DepotObjetsMemoire, HorlogeFixe, IdentiteMemoire, IndexMemoire, JournalAccesMemoire, lireSante, ObservatoireMemoire } from '../src/index.ts'

const MAINTENANT = '2026-12-01T10:30:00.000Z'
const monter = (roles: readonly Role[] = ['architecte'], extensions: readonly ('architecture' | 'capacite')[] = ['architecture']) => {
  const horloge = new HorlogeFixe(MAINTENANT)
  const observatoire = new ObservatoireMemoire()
  const journal = new JournalAccesMemoire()
  const deps = { depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, identite: IdentiteMemoire.avecRoles('ana.b', ...roles), journal, extensions, observabilite: observatoire, assistant: new AssistantFactice() }
  return { deps, observatoire, journal }
}
const req = (instant: string, route: string, statut: number, dureeMs: number): EvenementObservabilite => ({ type: 'requete', instant, methode: 'GET', route, statut, dureeMs })

describe('lireSante (L5-E02-F01, RG-OBS-06)', () => {
  it('rend la vue calculée pour l\'architecte, fenêtre de 60 minutes par défaut', async () => {
    const m = monter()
    m.observatoire.enregistrer(req('2026-12-01T10:20:00.000Z', '/objets/:id', 200, 40))
    m.observatoire.enregistrer(req('2026-12-01T08:20:00.000Z', '/objets/:id', 200, 40))
    const r = await lireSante(m.deps)()
    if (!r.ok) throw new Error('lecture attendue')
    expect(r.valeur).toMatchObject({ fenetreMin: 60, mesuresActives: true, statut: 'ok', demarreLe: '2026-12-01T08:00:00.000Z', depuis: '2026-12-01T09:30:00.000Z' })
    expect(r.valeur.observations.requetes.total).toBe(1)
    expect((await lireSante(m.deps)({ fenetre: 1440 }))).toMatchObject({ ok: true, valeur: { observations: { requetes: { total: 2 } } } })
  })
  it('refuse les autres rôles et l\'anonyme, et journalise le refus', async () => {
    for (const role of ['decideur', 'porteur', 'lecteur'] as const) {
      const m = monter([role])
      expect(await lireSante(m.deps)()).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'lireSante' } })
      expect(m.journal.refus_).toHaveLength(1)
    }
    const anonyme = monter([])
    expect((await lireSante({ ...anonyme.deps, identite: { utilisateur: () => undefined } })()).ok).toBe(false)
  })
  it('refuse une fenêtre invalide', async () => {
    const m = monter()
    expect(await lireSante(m.deps)({ fenetre: 7 })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'fenetre', detail: 'fenetre_invalide' } })
  })
  it('sans collecteur : vue vide, mesures inactives', async () => {
    const m = monter()
    const r = await lireSante({ ...m.deps, observabilite: undefined })()
    expect(r).toMatchObject({ ok: true, valeur: { mesuresActives: false, statut: 'ok', alertes: [] } })
  })
  it('lève des alertes sans rien bloquer', async () => {
    const m = monter()
    for (let i = 0; i < 20; i++) m.observatoire.enregistrer(req('2026-12-01T10:25:00.000Z', '/flash', i < 10 ? 500 : 200, 3000))
    const r = await lireSante(m.deps)()
    if (!r.ok) throw new Error('lecture attendue')
    expect(r.valeur.statut).toBe('critique')
    expect(r.valeur.alertes.map((a) => a.code)).toEqual(['erreurs_serveur', 'requetes_lentes'])
  })
  it('assistant inactif : mode dégradé sans alerte', async () => {
    const m = monter()
    const actif = await lireSante(m.deps)()
    const inactif = await lireSante({ ...m.deps, assistant: undefined })()
    expect(actif.ok && inactif.ok && !inactif.valeur.assistantActif && inactif.valeur.alertes.length === 0).toBe(true)
  })
  it('extension Capacité inactive : aucune trace', async () => {
    const m = monter()
    m.observatoire.enregistrer(req('2026-12-01T10:25:00.000Z', '/capacite/:scenario', 500, 99))
    const r = await lireSante(m.deps)()
    expect(JSON.stringify(r)).not.toMatch(/capacite\//)
    const actif = await lireSante({ ...m.deps, extensions: ['architecture', 'capacite'] })()
    expect(JSON.stringify(actif)).toMatch(/capacite\//)
  })
})
