import { describe, expect, it } from 'vitest'
import { ajouterResultatCle, creerEnjeu, donneesSlideEnjeux, exporterSlideEnjeux, nomExportSlideEnjeux } from '../src/index.ts'
import type { ArbreEnjeuxApi, ResultatCleApi } from '../src/requetes/arbre-enjeux.ts'
import { monde } from './outils.ts'

// La slide Enjeux et OKR rend l'arbre de l'écran Enjeux : stratégiques, opérationnels, résultats clés (valeur, cible, progression du domaine).

const kr = (i: number): ResultatCleApi => ({ id: `KR-${String(i)}`, code: `KR-${String(i)}`, libelle: `Résultat ${String(i)}`, mode: 'saisi', unite: 'nombre', depart: 0, actuel: i, cible: 10, echeance: null, calcul: null, progression: i * 10, misAJourLe: null, statut: 'actif', depreciation: null, alertes: [] })
const op = (code: string, krs: number): ArbreEnjeuxApi['strategiques'][number]['operationnels'][number] =>
  ({ code, id: `ENJ-${code}`, titre: `Opérationnel ${code}`, porteur: null, horizon: null, statut: 'valide', nbGaps: 0, resultatsCles: Array.from({ length: krs }, (_, i) => kr(i + 1)), resultatsClesDeprecies: [], alertes: [] })

describe('exporterSlideEnjeux : slide Enjeux et OKR par le port RenduDocuments', () => {
  it('rend l\'arbre de l\'écran : valeur, cible et progression calculées par le domaine ; « à mesurer » sans valeur', async () => {
    const m = monde()
    await creerEnjeu(m.deps)({ titre: 'Fiabiliser le SI', niveau: 'strategique', horizon: 2028 })
    await creerEnjeu(m.deps)({ titre: 'Stock fiable', strategique: 'ENJ-01' as never })
    await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-02', libelle: 'Précision du stock', mode: 'saisi', unite: 'pourcentage', depart: 85, actuel: 91, cible: 97 })
    await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-02', libelle: 'Plans testés', mode: 'saisi', cible: 6 })
    const r = await exporterSlideEnjeux(m.deps)()
    if (!r.ok) throw new Error('export attendu')
    expect(r.valeur.nom).toBe(nomExportSlideEnjeux(m.horloge.aujourdhui()))
    const f = m.rendu.slidesObjet[0]
    expect(f?.type).toBe('enjeux')
    expect(f?.contenu['strategiques']).toEqual([{
      titre: 'Fiabiliser le SI',
      enjeux: [{ titre: 'Stock fiable', resultats: [
        { libelle: 'Précision du stock', mode: 'saisi', unite: 'pourcentage', actuel: 91, cible: 97, progression: 50 },
        { libelle: 'Plans testés', mode: 'saisi', unite: 'nombre', actuel: null, cible: 6, progression: null },
      ] }],
    }])
    expect(f?.contenu['note']).toBeUndefined()
  })

  it('au-delà de la page (3 enjeux, 5 résultats par colonne, 4 colonnes) le reste est omis et la note le dit', () => {
    const arbre = { maxStrategiques: 4, nonRattaches: [], strategiques: [
      { code: 'S1', id: 'ENJ-01', titre: 'A', porteur: null, horizon: null, statut: 'valide', operationnels: [op('1.1', 4), op('1.2', 4), op('1.3', 1), op('1.4', 2)] },
      { code: 'S2', id: 'ENJ-02', titre: 'B', porteur: null, horizon: null, statut: 'valide', operationnels: [] },
    ] } as unknown as ArbreEnjeuxApi
    const f = donneesSlideEnjeux(arbre, '2026-12-10')
    const c = f.contenu as { strategiques: { enjeux: { resultats: unknown[] }[] }[]; note: string }
    expect(c.strategiques[0]?.enjeux.map((e) => e.resultats.length)).toEqual([4, 1, 0])
    expect(c.note).toMatch(/^6 résultats clés non affichés/)
  })

  it('une erreur du rendu est relayée', async () => {
    const m = monde()
    m.rendu.erreur = { code: 'rendu_indisponible' }
    expect(await exporterSlideEnjeux(m.deps)()).toEqual({ ok: false, erreur: { code: 'rendu_indisponible' } })
  })
})
