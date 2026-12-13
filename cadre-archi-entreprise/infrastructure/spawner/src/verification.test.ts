import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Contexte } from './commandes.ts'
import { schemaEtat, type NomBrique } from './echanges.ts'
import { texteExemple } from './essais/fixtures.ts'
import type { BriqueObservee, Pilotage } from './etat.ts'
import { verifierStack } from './verification.ts'
import { valeurBrique } from './commandes-ecs.ts'

const montage = (): { ctx: Contexte; sorties: string[]; erreurs: string[]; racine: string } => {
  const racine = mkdtempSync(join(tmpdir(), 'cadre-verif-'))
  mkdirSync(join(racine, 'clients', 'acme'), { recursive: true })
  writeFileSync(join(racine, 'clients', 'acme', 'client.yaml'), texteExemple())
  const sorties: string[] = []
  const erreurs: string[] = []
  const ctx = { racine, ecrire: (l: string) => sorties.push(l), ecrireErreur: (l: string) => erreurs.push(l), maintenant: () => new Date(Date.UTC(2026, 11, 13, 9, 0, 0)) } as unknown as Contexte
  return { ctx, sorties, erreurs, racine }
}

const pilotage = (tours: (n: number) => ReadonlyMap<NomBrique, BriqueObservee>): Pilotage => {
  let n = 0
  return { appliquee: () => Promise.resolve(true), briques: () => Promise.resolve(tours(++n)) }
}
const toutes = (v: BriqueObservee): ReadonlyMap<NomBrique, BriqueObservee> => new Map<NomBrique, BriqueObservee>([['front', v], ['api', v], ['rendu', v], ['mcp', 'desactivee']])

describe('verifierStack : contrôle automatique après création', () => {
  it('attend que les briques répondent, journalise chaque tour et écrit l\'état', async () => {
    const { ctx, sorties } = montage()
    let t = 0
    const message = await verifierStack(ctx, 'acme', pilotage((n) => toutes(n < 3 ? { valeur: 'demarrage', detail: 'ALB : initial' } : 'repond')), 'ecs', { delaiMs: 600_000, intervalleMs: 10_000, attendre: () => Promise.resolve(), maintenant: () => (t += 10_000) })
    expect(message).toBeNull()
    expect(sorties.filter((l) => l.includes('tour'))).toHaveLength(3)
    expect(sorties.join('\n')).toContain('front=demarrage (ALB : initial)')
    expect(sorties.at(-1)).toContain('toutes les briques répondent')
  })

  it('rend la cause par brique quand la stack n\'est pas prête à temps', async () => {
    const { ctx, erreurs, racine } = montage()
    let t = 0
    const message = await verifierStack(ctx, 'acme', pilotage(() => toutes({ valeur: 'ne-repond-pas', detail: 'CannotPullContainerError' })), 'ecs', { delaiMs: 25_000, intervalleMs: 10_000, attendre: () => Promise.resolve(), maintenant: () => (t += 10_000) })
    expect(message).toContain('Stack montée mais pas prête')
    expect(message).toContain('front : ne-repond-pas (CannotPullContainerError)')
    expect(erreurs).toHaveLength(1)
    const etat = schemaEtat.parse(JSON.parse(readFileSync(join(racine, 'clients', 'acme', 'etat.json'), 'utf8')))
    expect(etat.etat).toBe('en-erreur')
    expect(etat.briques.find((b) => b.nom === 'front')?.detail).toBe('CannotPullContainerError')
  })
})

describe('valeurBrique ECS : santé de l\'ALB', () => {
  it('une brique dont les tâches tournent mais que l\'ALB juge malsaine démarre encore', () => {
    expect(valeurBrique({ voulu: 1, enCours: 1, deploiement: 'termine', sain: false })).toBe('demarrage')
    expect(valeurBrique({ voulu: 1, enCours: 1, deploiement: 'termine', sain: true })).toBe('repond')
    expect(valeurBrique({ voulu: 1, enCours: 1, deploiement: 'termine' })).toBe('repond')
  })
})
