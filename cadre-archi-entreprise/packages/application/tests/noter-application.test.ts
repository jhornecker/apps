import { describe, expect, it } from 'vitest'
import type { Application, ObjetId } from '@cadre/domaine'
import { noterApplication } from '../src/index.ts'
import { mondeParc } from './parc-fictif.ts'

// UX-E10-L4, audit M2 : la saisie de l'onglet Notation s'écrit en une fois (noterApplication), ou pas du tout.

type Monde = Awaited<ReturnType<typeof mondeParc>>
const versions = async (m: Monde, id = 'APP-002') => m.depot.versions(id as ObjetId)
const lire = async (m: Monde, id = 'APP-002'): Promise<Application> => {
  const r = await m.depot.lire(id as ObjetId)
  if (!r.ok || r.valeur.type !== 'application') throw new Error('introuvable')
  return r.valeur
}

describe('noterApplication', () => {
  it('écrit tout en une seule version, note « noterApplication » ; la proposée suit les critères envoyés', async () => {
    const m = await mondeParc()
    const avant = (await versions(m)).length
    const r = await noterApplication(m.deps)({
      id: 'APP-002',
      criticite: 'moyenne',
      nombreUtilisateurs: 1500,
      // Dette forte : la santé proposée tombe à 2 (plafond) ; « = proposée » la retient dans la même écriture.
      criteres: { dette: 'forte' },
      architecte: 4,
      familles: [{ cible: 'integration', avis: 'conforme' }],
      sante: { choix: 'proposee' },
      adequation: { choix: 'proposee' },
    })
    expect(r.ok).toBe(true)
    const v = await versions(m)
    expect(v.length).toBe(avant + 1)
    expect(v.at(-1)?.note).toMatchObject({ action: 'noterApplication' })
    const app = await lire(m)
    expect(app).toMatchObject({ criticite: 'moyenne', santeTechnique: 2, retenueSante: { mode: 'proposee', proposee: 2, motif: null }, revueNotationLe: '2026-12-06' })
    expect(app.nombreUtilisateurs?.valeur).toBe(1500)
    expect(app.criteres.dette?.valeur).toBe('forte')
    expect(app.architecture.noteArchitecte?.note).toBe(4)
    expect(app.architecture.avisFamilles.map((a) => `${a.cible}:${a.avis}`)).toEqual(['integration:conforme'])
  })

  it('forcer garde le motif ; rien de changé : rien d\'écrit', async () => {
    const m = await mondeParc()
    const avant = (await versions(m)).length
    // État lu d'APP-002 : santé forcée à 3 (motif posé), adéquation « = proposée ».
    expect(await noterApplication(m.deps)({ id: 'APP-002', criticite: 'haute', sante: { choix: '3', motif: 'Montée de version du socle planifiée en T1 2027 (INI-001)' }, adequation: { choix: 'proposee' } })).toMatchObject({ ok: true })
    expect((await versions(m)).length).toBe(avant)
    await noterApplication(m.deps)({ id: 'APP-002', sante: { choix: '2', motif: 'Socle fragile' } })
    expect(await lire(m)).toMatchObject({ santeTechnique: 2, retenueSante: { mode: 'forcee', proposee: 4, motif: 'Socle fragile' } })
    expect((await versions(m)).at(-1)?.note).toMatchObject({ action: 'noterApplication', motif: 'Socle fragile' })
  })

  it('atomique : un refus n\'écrit rien, même si d\'autres champs étaient valides', async () => {
    const m = await mondeParc()
    const avant = await lire(m)
    const n = (await versions(m)).length
    const refus = [
      await noterApplication(m.deps)({ id: 'APP-002', criticite: 'moyenne', criteres: { dette: 'forte' }, sante: { choix: 'proposee' }, familles: [{ cible: 'inconnue', avis: 'conforme' }] }),
      await noterApplication(m.deps)({ id: 'APP-002', criticite: 'moyenne', architecte: 9 }),
      await noterApplication(m.deps)({ id: 'APP-002', nombreUtilisateurs: -4, criteres: { stabilite: 'mauvaise' } }),
      await noterApplication(m.deps)({ id: 'APP-002', criticite: 'extreme' }),
      // Pas de note proposée en adéquation pour APP-010 : « = proposée » est refusé, les critères envoyés avec ne sont pas écrits.
      await noterApplication(m.deps)({ id: 'APP-010', criteres: { dette: 'faible' }, adequation: { choix: 'proposee' } }),
    ]
    expect(refus.map((r) => r.ok)).toEqual([false, false, false, false, false])
    expect((await versions(m)).length).toBe(n)
    expect(await lire(m)).toEqual(avant)
    expect((await lire(m, 'APP-010')).criteres.dette).toBeNull()
  })

  it('réservée à l\'architecte', async () => {
    const m = await mondeParc(['lecteur'])
    expect(await noterApplication(m.deps)({ id: 'APP-002', criticite: 'moyenne' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})
