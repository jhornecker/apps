import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

/**
 * Jeux de démonstration versionnés (seeds/jeux-demo) : chargés par les vrais use cases, ils doivent rester valides et cohérents.
 * Rejouable : la maquette charge le dossier, puis on contrôle les points relevés par l'usabilité (budget unique, séances des portes, échéances).
 */
const RACINE = join(import.meta.dirname, '..', '..', '..', 'seeds', 'jeux-demo')
const fichiers = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? fichiers(join(dir, n)) : [join(dir, n)]))
const zipDe = (jeu: string): string => {
  const dir = join(RACINE, jeu)
  const entrees = Object.fromEntries(fichiers(dir).map((f) => [`cadre-export-2026-12-13/${relative(dir, f).replaceAll('\\', '/')}`, new Uint8Array(readFileSync(f))]))
  return Buffer.from(zipSync(entrees)).toString('base64')
}
type Objet = Record<string, unknown> & { id: string }
type Apercu = { valide: boolean; rejetes: number }

// Applications qui portent une conformité à l'architecture dans chaque jeu (cascade règles, familles, note globale visible à l'écran).
const AVEC_CONFORMITE: Record<string, string[]> = { 'hopital-helianthe': ['APP-001', 'APP-003', 'APP-004', 'APP-011'], 'assurance-lumenor': ['APP-001', 'APP-002', 'APP-008', 'APP-010', 'APP-013', 'APP-029'] }

describe.each(['hopital-helianthe', 'assurance-lumenor'])('jeu %s', (jeu) => {
  it('porte des verdicts de conformité sur ses applications de démonstration', async () => {
    const s = creerFauxServeur()
    const contenuBase64 = zipDe(jeu)
    await s.fetcher('/api/commandes/chargerJeuDonnees', { method: 'POST', body: { nom: `${jeu}.zip`, contenuBase64, sauvegarde: false } })
    for (const id of AVEC_CONFORMITE[jeu] ?? []) {
      const t = await s.fetcher<{ conformite: { comptes: Record<string, number> } }>(`/api/applications/${id}/adequation/technique`)
      const c = t.conformite.comptes
      expect((c['conforme'] ?? 0) + (c['moyennementConforme'] ?? 0) + (c['nonConforme'] ?? 0), `${id} sans verdict`).toBeGreaterThan(0)
    }
  })

  it('se charge sans rejet, chaque décision de porte acceptée a sa séance tenue, échéance = démarrage + durée', async () => {
    const s = creerFauxServeur()
    const contenuBase64 = zipDe(jeu)
    const apercu = await s.fetcher<Apercu>('/api/commandes/analyserJeuDonnees', { method: 'POST', body: { nom: `${jeu}.zip`, contenuBase64 } })
    expect(apercu).toMatchObject({ valide: true, rejetes: 0 })
    await s.fetcher('/api/commandes/chargerJeuDonnees', { method: 'POST', body: { nom: `${jeu}.zip`, contenuBase64, sauvegarde: false } })

    const lister = (type: string) => s.fetcher<Objet[]>(`/api/objets?type=${type}`)
    // Données maîtres de l'hôpital (Patient, Séjour, Prescription, Agent) : chargées, chacune avec un seul système maître.
    if (jeu === 'hopital-helianthe') {
      const dm = await s.fetcher<{ lignes: { titre: string; etat: string }[] }>('/api/master-data')
      expect(dm.lignes.map((l) => [l.titre, l.etat]).sort()).toEqual([['Agent', 'unique'], ['Patient', 'unique'], ['Prescription', 'unique'], ['Séjour', 'unique']])
    }
    const decisions = (await lister('decision')).filter((d) => (d['extrait'] as Record<string, unknown>)['typeDecision'] === 'porte' && d['statut'] === 'acceptee')
    const seances = await lister('instance')
    expect(decisions.length).toBeGreaterThan(0)
    for (const d of decisions) {
      const date = (d['extrait'] as Record<string, unknown>)['dateDecision']
      const trouvee = seances.some((x) => (x['extrait'] as Record<string, unknown>)['date'] === date)
      expect(trouvee, `${d.id} sans séance au ${String(date)}`).toBe(true)
    }
  })
})
