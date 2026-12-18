import { describe, expect, it } from 'vitest'
import { lireRoadmapVues, previsualiserChargeEquipes } from '../src/index.ts'
import { avecEquipes, monde, objets } from './outils.ts'

const lot = (ini: string, n: number, surcharge: object = {}) => ({ id: `${ini}-L${String(n)}`, titre: `Lot ${String(n)}`, statut: 'planifie', demarrage: '2027-T4', dureeTrimestres: 1, ...surcharge })
const EQ = [{ code: 'portail', libelle: 'Équipe Portail', portefeuille: 'digital', personnes: 4 }]
const extensions = ['architecture', 'capacite'] as never

// Critère § 7 : une équipe de 4 personnes (210 j par trimestre) chargée à 160 j sur T4, à laquelle on ajoute 65 j : 107 % (LLD § 2.3), rien n'est bloqué,
// et le même chiffre apparaît dans l'aperçu du wizard et dans la Roadmap capacitaire.
describe('aperçu de la charge des équipes', () => {
  const poser = async () => {
    const m = monde()
    await m.poser(
      objets.initiative({ id: 'INI-001', portefeuille: 'digital', demarrage: '2027-T4', dureeTrimestres: 1, equipe: 'portail', lots: [lot('INI-001', 1, { chargeJh: 160, statut: 'en_cours' })], compteurLots: 1 }),
      objets.initiative({ id: 'INI-002', portefeuille: 'digital', demarrage: '2027-T4', dureeTrimestres: 1, equipe: 'portail', lots: [lot('INI-002', 1, { chargeJh: 65 })], compteurLots: 1 }),
    )
    return { m, deps: { ...avecEquipes(m, EQ), extensions } }
  }

  it('160 j déjà là + 65 j du projet sur 210 j : 107 %, surcharge signalée, jamais bloquée', async () => {
    const { deps } = await poser()
    // Le lot de INI-002 porte déjà 65 j (saisis à la fiche) : le wizard ne saisit plus de jours (C2) mais les compte.
    const r = await previsualiserChargeEquipes(deps)({
      id: 'INI-002', avecLots: true, demarrage: '2027-T4', dureeTrimestres: 1, equipe: 'portail', lots: [{ id: 'INI-002-L1', titre: 'Lot 1', debut: '2027-T4', dureeTrimestres: 1, equipe: null, budget: null }],
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.joursProductifsTrimestre).toBe(52.5)
    expect(r.valeur.surcharge).toBe(true)
    const cellule = r.valeur.equipes[0]?.trimestres.find((c) => c.trimestre === '2027-T4')
    expect(cellule).toMatchObject({ capaciteJours: 210, joursAutres: 160, joursProjet: 65, taux: 107, niveau: 'rouge' })
  })

  it('rien n\'est écrit et l\'aperçu reste dans le périmètre de lecture ; initiative inconnue refusée', async () => {
    const { deps } = await poser()
    expect(await previsualiserChargeEquipes(deps)({ id: 'INI-099', avecLots: false })).toMatchObject({ ok: false })
    const lecteur = monde(['lecteur'])
    expect(await previsualiserChargeEquipes({ ...avecEquipes(lecteur, EQ), extensions })({ id: 'INI-001', avecLots: false })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })

  it('même taux que la Roadmap capacitaire sur les mêmes données enregistrées', async () => {
    const { deps } = await poser()
    const apercu = await previsualiserChargeEquipes(deps)({ id: 'INI-001', avecLots: true, demarrage: '2027-T4', dureeTrimestres: 1, equipe: 'portail', lots: [{ id: 'INI-001-L1', titre: 'Lot 1', debut: '2027-T4', dureeTrimestres: 1, equipe: null, budget: null }] })
    const roadmap = await lireRoadmapVues(deps)({})
    if (!apercu.ok || !roadmap.ok) throw new Error('lecture refusée')
    const ligne = roadmap.valeur.capacitaire.groupes.find((g) => g.portefeuille === 'digital')?.equipes.find((e) => e.equipe === 'portail')
    const idx = roadmap.valeur.fenetre?.trimestres?.indexOf?.('2027-T4') ?? -1
    expect(idx).toBeGreaterThanOrEqual(0)
    const dansRoadmap = ligne?.trimestres[idx]?.pourcentage
    const dansApercu = apercu.valeur.equipes[0]?.trimestres.find((c) => c.trimestre === '2027-T4')?.taux
    expect(dansApercu).toBe(dansRoadmap)
  })
})
