import type { BaseConnaissance, ExtraitConnaissance } from '../ports/connaissance.ts'

/** Base de connaissance de test : extraits fixes, trouvés par présence d'un mot de la question dans le titre ou le texte. */
export class ConnaissanceMemoire implements BaseConnaissance {
  constructor(private readonly extraits: readonly ExtraitConnaissance[] = []) {}
  rechercher(question: string, limite: number): readonly ExtraitConnaissance[] {
    const mots = question.toLowerCase().split(/\W+/).filter((m) => m.length >= 3)
    return this.extraits.filter((e) => mots.some((m) => `${e.section} ${e.texte}`.toLowerCase().includes(m))).slice(0, limite)
  }
}
