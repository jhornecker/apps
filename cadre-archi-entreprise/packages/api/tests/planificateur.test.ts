import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalEnvoisMemoire, NotificationMemoire, RenduFactice, ParametrageNotificationsMemoire,
  StockageDocumentsMemoire, ZonePreparationMemoire,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { demarrerPlanificateur } from '../src/planificateur.ts'

afterEach(() => { vi.useRealTimers() })

const deps = () => {
  const horloge = new HorlogeFixe()
  return {
    depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(),
    preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
    rendu: new RenduFactice(), notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(),
    courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
  }
}

describe('planificateur de notifications', () => {
  it('passe à chaque intervalle sous l\'identité système, journal sans donnée personnelle ; l\'arrêt le stoppe', async () => {
    vi.useFakeTimers()
    const lignes: string[] = []
    const d = deps()
    const arreter = demarrerPlanificateur({ intervalleMin: 10, deps: d, journaliser: (l) => lignes.push(l) })
    await vi.advanceTimersByTimeAsync(10 * 60_000)
    expect(lignes).toHaveLength(1)
    expect(JSON.parse(lignes[0] as string)).toMatchObject({ evenement: 'notifications', alertes: 0, echecs: 0 })
    arreter()
    await vi.advanceTimersByTimeAsync(30 * 60_000)
    expect(lignes).toHaveLength(1)
    expect(d.journal.refus_).toHaveLength(0)
  })

  it('intervalle nul : aucun passage', async () => {
    vi.useFakeTimers()
    const lignes: string[] = []
    demarrerPlanificateur({ intervalleMin: 0, deps: deps(), journaliser: (l) => lignes.push(l) })
    await vi.advanceTimersByTimeAsync(86_400_000)
    expect(lignes).toHaveLength(0)
  })

  it('une panne technique est journalisée sans détail et le planificateur continue', async () => {
    vi.useFakeTimers()
    const lignes: string[] = []
    const d = deps()
    d.parametrage.lireReglages = async () => { throw new Error('ENOSPC /secret/chemin') }
    demarrerPlanificateur({ intervalleMin: 1, deps: d, journaliser: (l) => lignes.push(l) })
    await vi.advanceTimersByTimeAsync(2 * 60_000)
    expect(lignes).toHaveLength(2)
    expect(lignes.join()).not.toContain('secret')
  })
})
