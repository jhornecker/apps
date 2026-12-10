import { err, ok, type ErreurMetier, type Result } from '@cadre/domaine'
import { feuillesDuGabarit, type FeuilleGabarit, type Langue, type NomGabarit, type OptionsGabarit } from '../import/gabarits.ts'
import type { Cellule, Classeur, EcrivainClasseur, EcrivainCsv, FabriqueGabarits, LecteurClasseur } from '../ports/import.ts'

/** Lecteur de test : le « fichier » est le classeur lui-même, en JSON (`octetsDe`). Tout autre contenu est refusé. */
/** JSON en ASCII pur (les caractères hors ASCII sont échappés) : octets = codes de caractères. */
const versOctets = (valeur: unknown): Uint8Array =>
  Uint8Array.from(JSON.stringify(valeur).replaceAll(/[\u0080-\uffff]/g, (c) => String.raw`\u${(c.codePointAt(0) as number).toString(16).padStart(4, '0')}`), (c) => c.codePointAt(0) as number)

export class LecteurClasseurMemoire implements LecteurClasseur {
  static octetsDe(classeur: Classeur): Uint8Array {
    return versOctets(classeur)
  }

  lire(octets: Uint8Array): Result<Classeur, ErreurMetier> {
    try {
      const lu = JSON.parse(Array.from(octets, (c) => String.fromCodePoint(c)).join('')) as Classeur
      return Array.isArray(lu.feuilles) ? ok(lu) : err({ code: 'import_refuse', raison: 'format' })
    } catch {
      return err({ code: 'import_refuse', raison: 'format' })
    }
  }
}

/** Fabrique de test : un gabarit = ses feuilles et leurs clés de colonnes, en JSON. */
export class FabriqueGabaritsMemoire implements FabriqueGabarits {
  produire(nom: NomGabarit, langue: Langue, options: OptionsGabarit = {}): Uint8Array {
    const feuilles = feuillesDuGabarit(nom, options).map((f) => ({ nom: f.nom, lignes: [f.colonnes.map((c) => c.cle)] }))
    return versOctets({ langue, feuilles })
  }

  remplir(feuille: FeuilleGabarit, lignes: ReadonlyArray<readonly Cellule[]>, langue: Langue): Uint8Array {
    return versOctets({ langue, feuilles: [{ nom: feuille.nom, lignes: [feuille.colonnes.map((c) => c.cle), feuille.colonnes.map(() => null), ...lignes] }] })
  }
}

/** Écrivain de test : le « fichier » est le classeur en JSON, relisible par `LecteurClasseurMemoire`. */
export class EcrivainClasseurMemoire implements EcrivainClasseur {
  ecrire(classeur: Classeur): Uint8Array {
    return versOctets(classeur)
  }
}

/** Écrivain csv de test : le « fichier » est le tableau en JSON (comme `EcrivainClasseurMemoire`). */
export class EcrivainCsvMemoire implements EcrivainCsv {
  ecrire(lignes: ReadonlyArray<readonly Cellule[]>): Uint8Array {
    return versOctets(lignes)
  }
}
