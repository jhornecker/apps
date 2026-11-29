import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { REGLAGES_PAR_DEFAUT, ReglagesNotifications } from '@cadre/domaine'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ParametrageNotificationsFichiers } from '../src/index.ts'

let racine = ''
beforeEach(async () => { racine = await mkdtemp(join(tmpdir(), 'cadre-notif-')) })
afterEach(async () => { await rm(racine, { recursive: true, force: true }) })

describe('ParametrageNotificationsFichiers', () => {
  it('défauts sans fichier, puis réglages relus', async () => {
    const p = new ParametrageNotificationsFichiers(racine)
    expect(await p.lireReglages()).toEqual(REGLAGES_PAR_DEFAUT)
    const r = ReglagesNotifications.parse({ domaineMail: 'client.fr', resumeHebdo: { actif: true, jour: 5 } })
    await p.ecrireReglages(r)
    expect(await new ParametrageNotificationsFichiers(racine).lireReglages()).toEqual(r)
  })

  it('préférences : écritures concurrentes sans perte', async () => {
    const p = new ParametrageNotificationsFichiers(racine)
    await Promise.all(['a', 'b', 'c', 'd'].map((u) => p.ecrirePreference(u, { alertes: false, mode: 'immediat' })))
    expect(Object.keys(await p.lirePreferences()).sort()).toEqual(['a', 'b', 'c', 'd'])
  })

  it('journal d\'envoi : mémorise et purge les très vieux envois', async () => {
    const p = new ParametrageNotificationsFichiers(racine)
    await p.marquer(['vieux'], '2024-01-01')
    await p.marquer(['neuf'], '2026-11-29')
    expect([...(await p.dejaEnvoyees(['vieux', 'neuf', 'autre']))]).toEqual(['neuf'])
  })

  it('un fichier corrompu est une erreur, pas un retour aux défauts', async () => {
    await mkdir(join(racine, 'parametrage'))
    await writeFile(join(racine, 'parametrage', 'notifications.json'), '{pas du json')
    await expect(new ParametrageNotificationsFichiers(racine).lireReglages()).rejects.toThrow()
  })
})
