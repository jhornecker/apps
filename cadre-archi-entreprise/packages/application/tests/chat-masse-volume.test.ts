import type { ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { demarrer, ini, jouer, lire, LISTE_DIGITAL, proposerMasse, serie } from './chat-masse-outils.ts'

// UX-E13-L4 : le plafond de 2 000 lignes, de l'aperçu à la confirmation. Vérifie la correction (comptes, aucune double écriture) et **journalise** les durées, sans seuil strict.

const N = 2000
const se = (montant: number) => ({ montant, nature: 'capex', source: 'externe', libelle: null })
/** Journal des durées (le package n'a pas les types de la console : accès par `globalThis`). */
const loguer = (texte: string): void => (globalThis as { console?: { info: (t: string) => void } }).console?.info(texte)
const mesure = async <T>(f: () => Promise<T>): Promise<{ valeur: T; ms: number }> => {
  const debut = Date.now()
  const valeur = await f()
  return { valeur, ms: Date.now() - debut }
}

describe('masse de 2 000 lignes', () => {
  it('priorité : aperçu puis confirmation, une écriture par ligne modifiée', async () => {
    const e = demarrer(['architecte'], [proposerMasse({ segment: { genre: 'page' }, changements: [{ champ: 'priorite', valeur: 'P2' }] })])
    await serie(e, N, (i) => ({ priorite: i % 10 === 0 ? 'p2' : 'p3' }))
    const apercu = await mesure(() => jouer(e, 'Tout en P2', { contexte: LISTE_DIGITAL }))
    const p = apercu.valeur.stocke?.propositions[0]
    expect(p?.masse?.comptes).toEqual({ lignes: N, modifiees: 1800, inchangees: 200, refusees: 0, creations: 0 })
    e.m.horloge.avancer()
    let ecritures = 0
    const brut = e.m.depot.ecrire.bind(e.m.depot)
    ;(e.m.depot as unknown as { ecrire: unknown }).ecrire = async (...a: Parameters<typeof brut>) => { ecritures += 1; return brut(...a) }
    const confirmation = await mesure(() => e.cas.confirmerMasse({ conversation: apercu.valeur.id, proposition: 'PRO-1', jeton: p?.jeton ?? '' }))
    ;(e.m.depot as unknown as { ecrire: unknown }).ecrire = brut
    loguer(`[volume 2000 lignes, priorité] aperçu ${String(apercu.ms)} ms, confirmation ${String(confirmation.ms)} ms`)
    expect(confirmation.valeur).toMatchObject({ ok: true, valeur: { statut: 'executee', erreur: null } })
    expect(confirmation.valeur.ok && confirmation.valeur.valeur.masse?.bilan).toEqual({ appliquees: 1800, inchangees: 200, conflits: 0, echecs: 0, nonTentees: 0, refusees: 0, nonAppliquees: 0, creees: 0, liensCrees: 0 })
    expect(ecritures).toBe(1800)
    expect(confirmation.valeur.ok && confirmation.valeur.valeur.masse?.traitees).toBe(1800)
    for (const n of [101, 102, 1000, 2100]) {
      expect((await lire(e, ini(n)))['priorite']).toBe('p2')
      expect((await e.m.depot.versions(ini(n) as ObjetId)).filter((v) => v.note?.canal === 'assistant').length).toBeLessThanOrEqual(1)
    }
  }, 240_000)

  it('pourcentage sur les sous-enveloppes (budget actif) : aperçu puis confirmation, +10 % appliqué une seule fois', async () => {
    const e = demarrer(['architecte'], [proposerMasse({ segment: { genre: 'page' }, changements: [{ champ: 'sousEnveloppes', regle: { genre: 'pourcentage', pct: 10, nature: 'capex' } }] })], 'a.durand', { extensions: ['architecture', 'budget'] })
    await serie(e, N, () => ({ sousEnveloppes: [se(1000)] }))
    // Un aperçu lit chaque objet du segment une seule fois (le chiffrage existant et les lignes partagent la lecture).
    let lectures = 0
    const lireBrut = e.m.depot.lire.bind(e.m.depot)
    ;(e.m.depot as unknown as { lire: unknown }).lire = async (...a: Parameters<typeof lireBrut>) => { lectures += 1; return lireBrut(...a) }
    const apercu = await mesure(() => jouer(e, '+10 % de capex', { contexte: LISTE_DIGITAL }))
    ;(e.m.depot as unknown as { lire: unknown }).lire = lireBrut
    const p = apercu.valeur.stocke?.propositions[0]
    expect(p?.masse?.comptes).toMatchObject({ lignes: N, modifiees: N })
    loguer(`[volume 2000 lignes, pourcentage] lectures d'objets à l'aperçu : ${String(lectures)}`)
    expect(lectures).toBeLessThan(N * 1.05)
    e.m.horloge.avancer()
    const confirmation = await mesure(() => e.cas.confirmerMasse({ conversation: apercu.valeur.id, proposition: 'PRO-1', jeton: p?.jeton ?? '' }))
    loguer(`[volume 2000 lignes, pourcentage] aperçu ${String(apercu.ms)} ms, confirmation ${String(confirmation.ms)} ms`)
    expect(confirmation.valeur.ok && confirmation.valeur.valeur.masse?.bilan).toMatchObject({ appliquees: N, conflits: 0, echecs: 0, nonTentees: 0 })
    for (const n of [101, 1000, 2100]) {
      const o = JSON.stringify(await lire(e, ini(n)))
      expect(o).toContain('1100')
      expect(o).not.toContain('1210')
    }
  }, 240_000)
})
