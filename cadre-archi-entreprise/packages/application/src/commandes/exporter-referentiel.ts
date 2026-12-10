import { err, nomArchive, ok, type Manifeste, type Result } from '@cadre/domaine'
import type { ExportReferentiel } from '../ports/export-referentiel.ts'
import type { Horloge } from '../ports/horloge.ts'
import type { JournalExport } from '../ports/journal-export.ts'
import { autoriser, type DepsSecurite } from '../securite/autoriser.ts'
import type { ErreurCommande } from './commun.ts'
import { enEcriture } from './verrou.ts'

export type DepsExportReferentiel = DepsSecurite & {
  horloge: Horloge
  exportReferentiel?: ExportReferentiel | undefined
  journalExport?: JournalExport | undefined
}

export type ResultatExportReferentiel = { nom: string; contenu: Uint8Array; manifeste: Manifeste }

/** Un seul export à la fois : l'archive se monte en mémoire. Portée : un processus (l'API en est un seul). */
let enCours = false

/**
 * Export complet du référentiel (L4-E06-F01, RG-TRV-02) : archive zip relisible sans l'outil. **Réservé à l'architecte**, sans aucune entrée
 * (aucun chemin ne vient de l'utilisateur). Lecture cohérente : les fichiers sont lus **sous le verrou d'écriture**, puis compressés hors verrou.
 * N'écrit rien dans le référentiel. Journalise qui, quand, la taille et les effectifs, jamais de contenu.
 */
export const exporterReferentiel =
  (deps: DepsExportReferentiel) =>
  async (): Promise<Result<ResultatExportReferentiel, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterReferentiel')
    if (!acces.ok) return acces
    const port = deps.exportReferentiel
    if (port === undefined) return err({ code: 'export_refuse', raison: 'indisponible' })
    if (enCours) return err({ code: 'export_refuse', raison: 'en_cours' })
    enCours = true
    try {
      const instantane = await enEcriture(() => port.instantane())
      if (!instantane.ok) return err({ code: 'export_refuse', raison: 'volume' })
      const instant = deps.horloge.maintenant()
      const archive = await port.archiver(instantane.valeur, { genereLe: instant, generePar: acces.valeur.id })
      deps.journalExport?.exporte({
        nature: 'referentiel',
        utilisateur: acces.valeur.id,
        instant,
        octets: archive.contenu.length,
        fichiers: archive.manifeste.fichiers.length,
        objets: archive.manifeste.totalObjets,
      })
      return ok({ nom: nomArchive(instant.slice(0, 10)), contenu: archive.contenu, manifeste: archive.manifeste })
    } finally {
      enCours = false
    }
  }
