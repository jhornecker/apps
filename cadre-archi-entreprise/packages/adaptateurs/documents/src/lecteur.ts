import { err, ok, type ErreurMetier, type Result } from '@cadre/domaine'
import type { DocumentLu, FormatDocument, LecteurDocuments, PassageDocument } from '@cadre/application'
import { lireDocx } from './docx.ts'
import { lireMarkdown } from './markdown.ts'
import { lirePdf } from './pdf.ts'
import { lirePptx } from './pptx.ts'
import { Refus, refuser } from './refus.ts'
import { lireTexteBrut } from './texte-brut.ts'
import { TEXTE_MAX } from './texte.ts'
import { estZip } from './zip.ts'

const EXTENSION = /\.(pptx|docx|pdf|md|txt)$/i
const LECTEURS: Readonly<Record<FormatDocument, (octets: Uint8Array) => PassageDocument[]>> = { pptx: lirePptx, docx: lireDocx, pdf: lirePdf, md: lireMarkdown, txt: lireTexteBrut }

/**
 * Lecteur de documents : pptx, docx, md, txt et pdf, texte seul. L'extension doit être permise ET la signature correspondre au
 * format (un `.pdf` qui est une archive zip est refusé). Un contenu actif n'est jamais exécuté ni suivi ; tout refus est un
 * `import_refuse` (jamais une exception pour l'appelant).
 */
export class LecteurDocumentsFichiers implements LecteurDocuments {
  lire(entree: { readonly nom: string; readonly octets: Uint8Array }): Result<DocumentLu, ErreurMetier> {
    try {
      const format = EXTENSION.exec(entree.nom)?.[1]?.toLowerCase() as FormatDocument | undefined
      if (format === undefined || entree.octets.length === 0) return refuser('format')
      if ((format === 'pptx' || format === 'docx') && !estZip(entree.octets)) return refuser('format')
      const passages = LECTEURS[format](entree.octets)
      if (passages.length === 0) return refuser('illisible')
      if (passages.reduce((n, p) => n + p.texte.length, 0) > TEXTE_MAX) return refuser('trop_long')
      return ok({ format, passages })
    } catch (e) {
      if (e instanceof Refus) return err(e.erreur)
      // Tout autre échec (archive tronquée, flux invalide) : fichier illisible, rien d'autre ne sort.
      return err({ code: 'import_refuse', raison: 'format' })
    }
  }
}
