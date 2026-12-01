import { err, ok, type ErreurMetier, type Result } from '@cadre/domaine'
import type { DocumentLu, LecteurDocuments } from '../ports/documents.ts'

/** Lecteur de test : le « fichier » est le document lu lui-même, en JSON (`octetsDe`). Tout autre contenu est refusé. */
export class LecteurDocumentsMemoire implements LecteurDocuments {
  static octetsDe(document: DocumentLu): Uint8Array {
    // JSON en ASCII pur : octets = codes de caractères.
    return Uint8Array.from(JSON.stringify(document).replaceAll(/[\u0080-\uffff]/g, (c) => String.raw`\u${(c.codePointAt(0) as number).toString(16).padStart(4, '0')}`), (c) => c.codePointAt(0) as number)
  }

  lire(entree: { nom: string; octets: Uint8Array }): Result<DocumentLu, ErreurMetier> {
    try {
      const lu = JSON.parse(Array.from(entree.octets, (o) => String.fromCodePoint(o)).join('')) as DocumentLu
      return Array.isArray(lu.passages) ? ok(lu) : err({ code: 'import_refuse', raison: 'format' })
    } catch {
      return err({ code: 'import_refuse', raison: 'format' })
    }
  }
}
