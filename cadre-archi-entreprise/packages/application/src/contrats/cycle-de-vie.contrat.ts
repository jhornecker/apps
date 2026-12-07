import { JournalSynchronisation, MAX_JOURNAUX_SYNCHRONISATION } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import type { JournalSynchronisationPort } from '../ports/journal-synchronisation.ts'
import type { SourceCycleDeVie } from '../ports/source-cycle-de-vie.ts'

// Suites de contrat de F05 (UX-E10-F05) : chaque adaptateur actif les passe telles quelles. Données fictives, aucun appel réseau.

/** Réponses brutes de la source, par produit, au format de l'API publique. */
export const REPONSES_CONTRAT_CYCLE_DE_VIE: Readonly<Record<string, unknown>> = {
  nodejs: [
    { cycle: '22', releaseDate: '2024-04-24', eol: '2027-04-30', support: '2025-10-21', lts: '2024-10-29', latest: '22.11.0' },
    { cycle: '20', releaseDate: '2023-04-18', eol: '2026-04-30', support: false, lts: true, latest: '20.18.0' },
    { cycle: '18', releaseDate: '2022-04-19', eol: true, support: false, lts: true },
  ],
  invalide: [{ cycle: '22', eol: '2027-13-45' }],
}

/** Liste officielle fictive (UX-E10-F15), au format de `GET /api/all.json`. */
export const PRODUITS_CONTRAT: readonly string[] = ['redis', 'nodejs', 'postgresql', 'apache-tomcat']

/** Fabrique un adaptateur actif servant `reponses` (un produit absent n'existe pas à la source) et la liste `produits`. */
export type FabriqueSourceCycleDeVie = (reponses: Readonly<Record<string, unknown>>, produits: readonly string[]) => SourceCycleDeVie

export const contratSourceCycleDeVie = (nom: string, creer: FabriqueSourceCycleDeVie): void => {
  describe(`contrat SourceCycleDeVie · ${nom}`, () => {
    const source = creer(REPONSES_CONTRAT_CYCLE_DE_VIE, PRODUITS_CONTRAT)

    it('est active et rend les versions traduites et validées', async () => {
      expect(source.actif).toBe(true)
      expect(await source.lireProduit('nodejs')).toEqual({
        ok: true,
        valeur: [
          { cycle: '22', sortie: '2024-04-24', finSupportActif: '2025-10-21', finSecurite: '2027-04-30', supportEtendu: null, lts: true, derniereVersion: '22.11.0', sansCalendrier: false, finAtteinte: false, supportActifTermine: false, supportEtenduTermine: false },
          { cycle: '20', sortie: '2023-04-18', finSupportActif: null, finSecurite: '2026-04-30', supportEtendu: null, lts: true, derniereVersion: '20.18.0', sansCalendrier: false, finAtteinte: false, supportActifTermine: true, supportEtenduTermine: false },
          { cycle: '18', sortie: '2022-04-19', finSupportActif: null, finSecurite: null, supportEtendu: null, lts: true, derniereVersion: null, sansCalendrier: false, finAtteinte: true, supportActifTermine: true, supportEtenduTermine: false },
        ],
      })
    })

    it('produit absent : produit_inconnu ; réponse hors schéma : reponse_invalide (rejetée entière)', async () => {
      expect(await source.lireProduit('absent')).toEqual({ ok: false, erreur: 'produit_inconnu' })
      expect(await source.lireProduit('invalide')).toEqual({ ok: false, erreur: 'reponse_invalide' })
    })

    it('UX-E10-F15 : liste officielle triée, à jour', async () => {
      const r = await source.listerProduits()
      expect(r.ok && r.valeur.produits).toEqual(['apache-tomcat', 'nodejs', 'postgresql', 'redis'])
      expect(r.ok && r.valeur.ancienne).toBe(false)
    })
  })
}

export type FabriqueJournalSynchronisation = () => Promise<{ journal: JournalSynchronisationPort; nettoyer?: () => Promise<void> }>

const passage = (le: string): JournalSynchronisation => JournalSynchronisation.parse({
  le, par: 'systeme', produits: [{ produit: 'nodejs', statut: 'lu', code: null }],
  changements: [{ technologie: 'TEC-001', cycle: '22', champ: 'finSecurite', avant: '2027-04-30', apres: '2027-06-30', surValeurSource: false, signal: true, applications: ['APP-001'] }],
  nouvellesVersions: [{ technologie: 'TEC-001', produit: 'nodejs', cycle: '24' }],
})

export const contratJournalSynchronisation = (nom: string, creer: FabriqueJournalSynchronisation): void => {
  describe(`contrat JournalSynchronisation · ${nom}`, () => {
    it('aucun passage : null ; le dernier ajouté est rendu à l\'identique', async () => {
      const { journal, nettoyer } = await creer()
      expect(await journal.lire()).toEqual({ dernier: null, erreur: null })
      await journal.ajouter(passage('2026-11-29T06:00:00.000Z'))
      await journal.ajouter(passage('2026-12-06T06:00:00.000Z'))
      expect(await journal.lire()).toEqual({ dernier: passage('2026-12-06T06:00:00.000Z'), erreur: null })
      await nettoyer?.()
    })

    it(`garde les ${String(MAX_JOURNAUX_SYNCHRONISATION)} derniers passages`, async () => {
      const { journal, nettoyer } = await creer()
      for (let i = 0; i < MAX_JOURNAUX_SYNCHRONISATION + 3; i++) await journal.ajouter(passage(`2026-12-${String(i + 1).padStart(2, '0')}T06:00:00.000Z`))
      expect((await journal.lire()).dernier?.le).toBe(`2026-12-${String(MAX_JOURNAUX_SYNCHRONISATION + 3).padStart(2, '0')}T06:00:00.000Z`)
      await nettoyer?.()
    })
  })
}
