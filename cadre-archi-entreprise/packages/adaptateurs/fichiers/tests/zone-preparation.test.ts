import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DecisionId, LotId, type LotImport } from '@cadre/domaine'
import { ZonePreparationMemoire } from '@cadre/application'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ZonePreparationFichiers } from '../src/index.ts'

const lot = (id: string): LotImport => ({
  id: LotId.parse(id), fichier: 'x.xlsx', auteur: 'a.durand', deposeLe: '2026-11-29',
  objets: [{ cle: 'regles:3', type: 'regle', feuille: 'regles', ligne: 3, id: 'REG-DON-01', statut: 'a_revoir', brut: { id: 'REG-DON-01', titre: 'é' }, erreurs: [], doublons: [], integreAvec: null, origine: 'gabarit', source: null, signaux: [], avertissements: [], adr: null }],
  documents: [], modele: null, versionPrompt: null,
})

/** Lot issu de l'extraction par l'assistant : source, signaux, arbitrage et documents versés. */
const lotIa = (id: string): LotImport => ({
  ...lot(id), fichier: 'sdsi.pptx', documents: [{ nom: 'sdsi.pptx', format: 'pptx', caracteres: 900 }], modele: 'modele-x', versionPrompt: '1',
  objets: [{
    cle: 'ia:1', type: 'regle', feuille: 'ia', ligne: 1, id: '', statut: 'arbitre', brut: { titre: 'Accès direct autorisé' }, erreurs: [], doublons: [], integreAvec: null,
    origine: 'assistant', source: { document: 'sdsi.pptx', repere: 'diapositive 6', extrait: 'é' },
    signaux: [{ nature: 'contradiction', avec: ['REG-DON-04'], detail: 'inverse' }], avertissements: [], adr: DecisionId.parse('ADR-004'),
  }],
})

let dossier: string
beforeEach(async () => {
  dossier = await mkdtemp(join(tmpdir(), 'cadre-prep-'))
})
afterEach(async () => {
  await rm(dossier, { recursive: true, force: true })
})

/** Même suite pour la zone en mémoire et la zone fichiers (contrat du port). */
const contrat = (nom: string, fabrique: () => ZonePreparationFichiers | ZonePreparationMemoire) =>
  describe(`ZonePreparation · ${nom}`, () => {
    it('écrit, relit à l\'identique, remplace et liste', async () => {
      const zone = fabrique()
      expect(await zone.lire(LotId.parse('IMP-2026-001'))).toBeUndefined()
      await zone.ecrire(lot('IMP-2026-001'))
      await zone.ecrire(lot('IMP-2026-002'))
      expect(await zone.lire(LotId.parse('IMP-2026-001'))).toEqual(lot('IMP-2026-001'))
      await zone.ecrire({ ...lot('IMP-2026-001'), fichier: 'y.xlsx' })
      expect((await zone.lire(LotId.parse('IMP-2026-001')))?.fichier).toBe('y.xlsx')
      expect((await zone.lister()).map((l) => l.id).sort()).toEqual(['IMP-2026-001', 'IMP-2026-002'])
    })

    it('garde à l\'identique un lot de l\'assistant : source, signaux, ADR d\'arbitrage, documents', async () => {
      const zone = fabrique()
      await zone.creer(lotIa('IMP-2026-003'))
      expect(await zone.lire(LotId.parse('IMP-2026-003'))).toEqual(lotIa('IMP-2026-003'))
    })
  })

contrat('mémoire', () => new ZonePreparationMemoire())
describe('ZonePreparationFichiers', () => {
  contrat('fichiers', () => new ZonePreparationFichiers(dossier))

  it('crée le dossier, écrit de façon atomique (aucun fichier temporaire restant) et refuse un lot invalide', async () => {
    const zone = new ZonePreparationFichiers(join(dossier, 'sous', 'preparation'))
    await zone.ecrire(lot('IMP-2026-001'))
    expect(await readdir(join(dossier, 'sous', 'preparation'))).toEqual(['IMP-2026-001.json'])
    await expect(zone.ecrire({ ...lot('IMP-2026-001'), auteur: '' })).rejects.toThrow()
  })

  it('ignore un fichier corrompu, un nom inattendu ou un ID hors motif, sans jamais sortir du dossier', async () => {
    const zone = new ZonePreparationFichiers(dossier)
    await zone.ecrire(lot('IMP-2026-001'))
    await writeFile(join(dossier, 'IMP-2026-002.json'), '{pas du json')
    await writeFile(join(dossier, 'IMP-2026-003.json'), JSON.stringify({ id: 'IMP-2026-003' }))
    await writeFile(join(dossier, 'autre.json'), '{}')
    expect((await zone.lister()).map((l) => l.id)).toEqual(['IMP-2026-001'])
    expect(await zone.lire(LotId.parse('IMP-2026-002'))).toBeUndefined()
    expect(await zone.lire('../../etc/passwd' as never)).toBeUndefined()
  })
})

describe('ZonePreparationFichiers : lots d\'avant l\'extraction', () => {
  it('relit un lot écrit par le MVP (sans les nouveaux champs) avec leurs valeurs par défaut', async () => {
    const dossierAncien = await mkdtemp(join(tmpdir(), 'cadre-prep-'))
    try {
      const ancien = { id: 'IMP-2026-001', fichier: 'x.xlsx', auteur: 'a.durand', deposeLe: '2026-11-20', objets: [{ cle: 'regles:3', type: 'regle', feuille: 'regles', ligne: 3, id: 'REG-DON-01', statut: 'a_revoir', brut: { titre: 'x' }, erreurs: [], doublons: [], integreAvec: null }] }
      await writeFile(join(dossierAncien, 'IMP-2026-001.json'), JSON.stringify(ancien))
      const lu = await new ZonePreparationFichiers(dossierAncien).lire(LotId.parse('IMP-2026-001'))
      expect(lu).toMatchObject({ documents: [], modele: null, objets: [{ origine: 'gabarit', signaux: [], source: null, adr: null }] })
    } finally {
      await rm(dossierAncien, { recursive: true, force: true })
    }
  })
})
