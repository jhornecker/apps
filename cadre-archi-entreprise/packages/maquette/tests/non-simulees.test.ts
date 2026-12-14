import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

const b64 = Buffer.from('x').toString('base64')
/** Les écritures sans adaptateur dans le navigateur, avec une entrée valide ; `lecteur` : réponse d'un lecteur (403, sauf si le rôle est permis à tous). */
const CAS: { nom: string; entree: unknown; lecteur: 403 | 404 }[] = [
  { nom: 'exporterNotationParc', entree: {}, lecteur: 404 },
  { nom: 'previsualiserImportNotation', entree: { nom: 'a.xlsx', contenuBase64: b64 }, lecteur: 403 },
  { nom: 'appliquerImportNotation', entree: { nom: 'a.xlsx', contenuBase64: b64 }, lecteur: 403 },
  { nom: 'synchroniserTechnologies', entree: {}, lecteur: 403 },
  { nom: 'genererDossier', entree: { initiative: 'INI-001', format: 'pptx' }, lecteur: 403 },
  { nom: 'preparerDossierRevue', entree: { id: 'INI-007', revue: 'INI-007-E1' }, lecteur: 403 },
  { nom: 'exporterRoadmap', entree: {}, lecteur: 404 },
  { nom: 'exporterSlideGaps', entree: {}, lecteur: 404 },
  { nom: 'exporterSlideApplications', entree: {}, lecteur: 404 },
  { nom: 'exporterSlideReglesEcart', entree: {}, lecteur: 404 },
  { nom: 'exporterSlideTime', entree: {}, lecteur: 404 },
  { nom: 'exporterSlideGantt', entree: {}, lecteur: 404 },
  { nom: 'exporterSlideDecisions', entree: {}, lecteur: 404 },
  { nom: 'exporterSlideLots', entree: {}, lecteur: 404 },
  { nom: 'exporterSlideCapacites', entree: {}, lecteur: 404 },
  { nom: 'exporterSlideEquipes', entree: {}, lecteur: 404 },
  { nom: 'exporterSlideEnjeux', entree: {}, lecteur: 404 },
  { nom: 'exporterSlideInstance', entree: { revue: 'REV-2026-01' }, lecteur: 404 },
  { nom: 'exporterSlideBudget', entree: { exercice: 'EXE-2027' }, lecteur: 404 },
  { nom: 'exporterSlideCoutEquipes', entree: { trimestre: '2027-T1' }, lecteur: 404 },
  { nom: 'genererSlideDecision', entree: { id: 'ADR-001' }, lecteur: 403 },
  { nom: 'genererPackRevue', entree: { id: 'INS-01' }, lecteur: 403 },
  { nom: 'importerTranscription', entree: { revue: 'INS-02', fournisseur: 'manuel', fichier: { nom: 'a.vtt', contenuBase64: b64 } }, lecteur: 403 },
  { nom: 'extraireDepuisDocuments', entree: { documents: [{ nom: 'a.docx', contenuBase64: b64 }] }, lecteur: 403 },
]

const jouer = async (nom: string, entree: unknown, role: 'architecte' | 'lecteur'): Promise<{ statut: number; erreur: unknown }> => {
  const s = creerFauxServeur(role)
  try {
    await s.fetcher(`/api/commandes/${nom}`, { method: 'POST', body: entree })
    return { statut: 200, erreur: undefined }
  } catch (e) {
    const { statusCode, data } = e as { statusCode: number; data: { erreur: { code: string } } }
    return { statut: statusCode, erreur: data.erreur.code }
  }
}

describe('écritures sans adaptateur dans le navigateur', () => {
  it.each(CAS)('$nom : « non disponible » pour un architecte, le rôle contrôlé d\'abord', async ({ nom, entree, lecteur }) => {
    expect(await jouer(nom, entree, 'architecte')).toEqual({ statut: 404, erreur: 'maquette_non_disponible' })
    expect(await jouer(nom, entree, 'lecteur')).toEqual(lecteur === 403 ? { statut: 403, erreur: 'non_autorise' } : { statut: 404, erreur: 'maquette_non_disponible' })
  })

  it('l\'export de la Roadmap : une entrée invalide est refusée (400) avant l\'absence du rendu, un lecteur le demande comme sur le vrai serveur', async () => {
    expect((await jouer('exporterRoadmap', { annee: 1999 }, 'architecte')).statut).toBe(400)
    expect((await jouer('exporterRoadmap', { annee: 1999 }, 'lecteur')).statut).toBe(400)
    expect(await jouer('exporterRoadmap', { annee: 2027 }, 'architecte')).toEqual({ statut: 404, erreur: 'maquette_non_disponible' })
  })

  it('le dessin des schémas (UX-E22-F05) est un fichier de remplacement : générer, régénérer et exporter vont au bout, le rôle étant contrôlé d\'abord', async () => {
    expect(await jouer('genererSchema', { initiative: 'INI-001', niveau: 'c1' }, 'architecte')).toEqual({ statut: 200, erreur: undefined })
    expect(await jouer('regenererSchema', { initiative: 'INI-001', niveau: 'c1' }, 'architecte')).toEqual({ statut: 200, erreur: undefined })
    expect(await jouer('genererSchema', { initiative: 'INI-001', niveau: 'c1' }, 'lecteur')).toEqual({ statut: 403, erreur: 'non_autorise' })
  })

  it('une entrée invalide est refusée avant l\'absence de l\'adaptateur', async () => {
    expect((await jouer('genererDossier', { initiative: 'INI-001', format: 'rtf' }, 'architecte')).statut).toBe(400)
    expect(await jouer('genererSchema', { initiative: 'INI-999', niveau: 'c1' }, 'architecte')).toEqual({ statut: 404, erreur: 'objet_introuvable' })
  })
})
