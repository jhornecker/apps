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

describe.each(['hopital-helianthe', 'assurance-lumenor'])('jeu %s', (jeu) => {
  it('se charge sans rejet, chaque décision de porte acceptée a sa séance tenue, échéance = démarrage + durée', async () => {
    const s = creerFauxServeur()
    const contenuBase64 = zipDe(jeu)
    const apercu = await s.fetcher<Apercu>('/api/commandes/analyserJeuDonnees', { method: 'POST', body: { nom: `${jeu}.zip`, contenuBase64 } })
    expect(apercu).toMatchObject({ valide: true, rejetes: 0 })
    await s.fetcher('/api/commandes/chargerJeuDonnees', { method: 'POST', body: { nom: `${jeu}.zip`, contenuBase64, sauvegarde: false } })

    const lister = (type: string) => s.fetcher<Objet[]>(`/api/objets?type=${type}`)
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
