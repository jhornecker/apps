import { describe, expect, it } from 'vitest'
import { exporterSlideCoutEquipes, nomExportSlideCoutEquipes, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde } from './outils.ts'

const PARAM = new ParametragePortefeuillesMemoire({
  portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }],
  equipes: [
    { code: 'eq_a', libelle: 'Équipe A', portefeuille: 'digital', active: true, personnes: 4, coutInternes: 400_000, coutExternes: 0 },
    { code: 'eq_b', libelle: 'Équipe B', portefeuille: 'finance', active: true, personnes: 2 },
  ] as never,
})
const avec = (m: ReturnType<typeof monde>) => ({ ...m.deps, portefeuilles: PARAM })

describe('exporterSlideCoutEquipes : coût par équipe par le port RenduDocuments', () => {
  it('rend les faits de l\'écran en k€, sans recalcul ; coût non saisi et capacité non fixée restent nuls', async () => {
    const m = monde()
    const r = await exporterSlideCoutEquipes(avec(m))({ trimestre: '2027-T1' })
    if (!r.ok) throw new Error('export attendu')
    expect(r.valeur.nom).toBe(nomExportSlideCoutEquipes('2027-T1'))
    expect(m.rendu.slidesObjet).toHaveLength(1)
    const f = m.rendu.slidesObjet[0]
    expect(f?.type).toBe('cout_equipe')
    expect(f?.date).toBe(m.horloge.aujourdhui())
    const lignes = (f?.contenu['lignes'] ?? []) as { portefeuille: string; capacite_k: number | null; cout_k: number | null; situation: string | null }[]
    expect(lignes.map((l) => l.portefeuille)).toEqual(['Digital', 'Finance'])
    expect(lignes[0]).toMatchObject({ cout_k: 100, capacite_k: null, situation: 'capacite_non_fixee' })
    expect(lignes[1]).toMatchObject({ cout_k: null, situation: 'cout_non_renseigne' })
  })

  it('refuse un trimestre invalide sans appeler le rendu, et relaie l\'erreur du rendu', async () => {
    const m = monde()
    expect((await exporterSlideCoutEquipes(avec(m))({ trimestre: '2027-T9' })).ok).toBe(false)
    expect(m.rendu.slidesObjet).toHaveLength(0)
    m.rendu.erreur = { code: 'rendu_indisponible' }
    expect(await exporterSlideCoutEquipes(avec(m))({ trimestre: '2027-T1' })).toEqual({ ok: false, erreur: { code: 'rendu_indisponible' } })
  })
})
