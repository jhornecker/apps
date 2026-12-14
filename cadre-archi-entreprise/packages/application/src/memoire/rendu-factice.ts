import { err, ok, type Result } from '@cadre/domaine'
import type { DonneesAdr, DonneesDossier, DonneesDeckPorteB, DonneesDossierPorte, DonneesNoteArbitrage, DonneesRoadmap, DonneesSchema, DonneesSlideObjet, DiapositiveLue, FormatDossier, DonneesPackRevue, ErreurRendu, RenduDocuments } from '../ports/rendu-documents.ts'

const octets = (texte: string): Uint8Array => Uint8Array.from(texte, (c) => c.codePointAt(0) as number)

/** Rendu pour les tests : mémorise les données reçues, rend des octets reconnaissables ou une erreur programmée. */
export class RenduFactice implements RenduDocuments {
  readonly slides: { adr: DonneesAdr }[] = []
  readonly packs: DonneesPackRevue[] = []
  readonly schemas: DonneesSchema[] = []
  readonly dossiersPorte: DonneesDossierPorte[] = []
  readonly notes: DonneesNoteArbitrage[] = []
  readonly decksPorteB: DonneesDeckPorteB[] = []
  readonly roadmaps: DonneesRoadmap[] = []
  readonly slidesObjet: DonneesSlideObjet[] = []
  readonly dossiers: { format: FormatDossier; dossier: DonneesDossier }[] = []
  readonly lectures: { diapositive: number; octets: number }[] = []
  /** Diapositive rendue par `lireDiapositive` (à programmer dans le test). */
  diapositive: DiapositiveLue = { largeur: 12_192_000, hauteur: 6_858_000, nombreDiapositives: 1, formes: [], connecteurs: [], images: [] }
  erreur: ErreurRendu | undefined
  #n = 0

  async slideDecision(donnees: { adr: DonneesAdr }): Promise<Result<Uint8Array, ErreurRendu>> {
    if (this.erreur !== undefined) return err(this.erreur)
    this.slides.push(donnees)
    return ok(octets(`slide-${String(++this.#n)}`))
  }

  async schema(donnees: DonneesSchema): Promise<Result<Uint8Array, ErreurRendu>> {
    if (this.erreur !== undefined) return err(this.erreur)
    this.schemas.push(donnees)
    return ok(octets(`schema-${String(++this.#n)}`))
  }

  async dossier(donnees: { format: FormatDossier; dossier: DonneesDossier }): Promise<Result<Uint8Array, ErreurRendu>> {
    if (this.erreur !== undefined) return err(this.erreur)
    this.dossiers.push(donnees)
    return ok(octets(`dossier-${String(++this.#n)}`))
  }

  async dossierPorte(donnees: DonneesDossierPorte): Promise<Result<Uint8Array, ErreurRendu>> {
    if (this.erreur !== undefined) return err(this.erreur)
    this.dossiersPorte.push(donnees)
    return ok(octets(`dossier-porte-${String(++this.#n)}`))
  }

  async deckPorteB(donnees: DonneesDeckPorteB): Promise<Result<Uint8Array, ErreurRendu>> {
    if (this.erreur !== undefined) return err(this.erreur)
    this.decksPorteB.push(donnees)
    return ok(octets(`deck-porte-b-${String(++this.#n)}`))
  }

  async noteArbitrage(donnees: DonneesNoteArbitrage): Promise<Result<Uint8Array, ErreurRendu>> {
    if (this.erreur !== undefined) return err(this.erreur)
    this.notes.push(donnees)
    return ok(octets(`note-arbitrage-${String(++this.#n)}`))
  }

  async roadmap(donnees: DonneesRoadmap): Promise<Result<Uint8Array, ErreurRendu>> {
    if (this.erreur !== undefined) return err(this.erreur)
    this.roadmaps.push(donnees)
    return ok(octets(`roadmap-${String(++this.#n)}`))
  }

  async packRevue(donnees: DonneesPackRevue): Promise<Result<Uint8Array, ErreurRendu>> {
    if (this.erreur !== undefined) return err(this.erreur)
    this.packs.push(donnees)
    return ok(octets(`pack-${String(++this.#n)}`))
  }

  async slideObjet(donnees: DonneesSlideObjet): Promise<Result<Uint8Array, ErreurRendu>> {
    if (this.erreur !== undefined) return err(this.erreur)
    this.slidesObjet.push(donnees)
    return ok(octets(`slide-objet-${String(++this.#n)}`))
  }

  async lireDiapositive(donnees: { pptx: Uint8Array; diapositive: number }): Promise<Result<DiapositiveLue, ErreurRendu>> {
    if (this.erreur !== undefined) return err(this.erreur)
    this.lectures.push({ diapositive: donnees.diapositive, octets: donnees.pptx.byteLength })
    return ok(this.diapositive)
  }
}
