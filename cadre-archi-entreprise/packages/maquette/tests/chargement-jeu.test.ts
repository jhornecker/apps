import { unzipSync, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

/**
 * Chargement d'un jeu de données (UX-E19) en maquette : les vrais use cases, le vrai lecteur de zip et les adaptateurs en mémoire.
 * Le zip est fabriqué par l'export du jeu fictif de la maquette (rien n'est simulé), puis rechargé.
 */
type Apercu = { nom: string; valide: boolean; totalAvant: number; totalApres: number; rejetes: number; lignes: { type: string; avant: number; apres: number }[] }
type Chargement = { charges: number; supprimes: number; sauvegarde?: { nom: string; type: string; contenuBase64: string; totalObjets: number } }
type Export = { contenuBase64: string; totalObjets: number }

const post = <T>(s: ReturnType<typeof creerFauxServeur>, route: string, body: unknown): Promise<T> => s.fetcher<T>(`/api/commandes/${route}`, { method: 'POST', body })
const initiatives = async (s: ReturnType<typeof creerFauxServeur>): Promise<string[]> =>
  (await s.fetcher<{ id: string }[]>('/api/objets?type=initiative')).map((o) => o.id).sort()

describe('chargement d\'un jeu de données en maquette (vrais use cases, zip fabriqué)', () => {
  it('exporte le jeu fictif, ajoute une initiative, puis recharge le zip : les effectifs reviennent', async () => {
    const s = creerFauxServeur()
    const exporte = await post<Export>(s, 'exporterReferentiel', {})
    const avant = await initiatives(s)
    expect(exporte.totalObjets).toBeGreaterThan(avant.length)
    const { id } = await post<{ id: string }>(s, 'creerInitiative', { titre: 'Initiative ajoutée après l\'export', categorie: 'evolution' })
    expect(await initiatives(s)).toEqual([...avant, id].sort())

    const apercu = await post<Apercu>(s, 'analyserJeuDonnees', { nom: 'jeu-fictif.zip', contenuBase64: exporte.contenuBase64 })
    expect(apercu).toMatchObject({ nom: 'jeu-fictif.zip', valide: true, rejetes: 0, totalApres: exporte.totalObjets, totalAvant: exporte.totalObjets + 1 })
    expect(apercu.lignes.find((l) => l.type === 'initiative')).toEqual({ type: 'initiative', avant: avant.length + 1, apres: avant.length })
    // L'analyse n'écrit rien.
    expect(await initiatives(s)).toEqual([...avant, id].sort())

    const charge = await post<Chargement>(s, 'chargerJeuDonnees', { nom: 'jeu-fictif.zip', contenuBase64: exporte.contenuBase64, sauvegarde: true })
    expect(charge).toMatchObject({ charges: exporte.totalObjets, supprimes: exporte.totalObjets + 1 })
    expect(charge.sauvegarde).toMatchObject({ type: 'application/zip', totalObjets: exporte.totalObjets + 1 })
    expect(await initiatives(s)).toEqual(avant)
    // Les lectures de l'application (index reconstruit) voient le référentiel rechargé.
    await expect(s.fetcher(`/api/objets/${id}`)).rejects.toMatchObject({ statusCode: 404, data: { erreur: { code: 'objet_introuvable' } } })
  })

  it('refuse un fichier qui n\'est pas un zip (422) et un zip sans manifeste (422), sans rien modifier', async () => {
    const s = creerFauxServeur()
    const avant = await initiatives(s)
    const pasUnZip = Buffer.from('ceci n\'est pas un zip').toString('base64')
    await expect(post(s, 'analyserJeuDonnees', { nom: 'faux.zip', contenuBase64: pasUnZip })).rejects.toMatchObject({ statusCode: 422, data: { erreur: { code: 'chargement_refuse', raison: 'archive_invalide' } } })
    const sansManifeste = Buffer.from(zipSync({ 'jeu/initiatives/INI-900.md': new TextEncoder().encode('x') })).toString('base64')
    await expect(post(s, 'chargerJeuDonnees', { nom: 'sans.zip', contenuBase64: sansManifeste, sauvegarde: false })).rejects.toMatchObject({ statusCode: 422, data: { erreur: { code: 'chargement_refuse', raison: 'manifeste_absent' } } })
    expect(await initiatives(s)).toEqual(avant)
  })

  it('un zip dont un fichier a été altéré est refusé (jeu invalide), et le référentiel reste intact', async () => {
    const s = creerFauxServeur()
    const avant = await initiatives(s)
    const exporte = await post<Export>(s, 'exporterReferentiel', {})
    const fichiers = unzipSync(Buffer.from(exporte.contenuBase64, 'base64'))
    const chemin = Object.keys(fichiers).find((c) => /\/initiatives\/.+\.md$/.test(c))
    if (chemin === undefined) throw new Error('initiative attendue dans l\'export')
    fichiers[chemin] = new TextEncoder().encode('altéré')
    const altere = Buffer.from(zipSync(fichiers)).toString('base64')
    await expect(post(s, 'chargerJeuDonnees', { nom: 'altere.zip', contenuBase64: altere, sauvegarde: false })).rejects.toMatchObject({ statusCode: 422, data: { erreur: { code: 'chargement_refuse', raison: 'jeu_invalide' } } })
    expect(await initiatives(s)).toEqual(avant)
  })

  it('réservé à l\'architecte : un lecteur reçoit 403', async () => {
    const s = creerFauxServeur('lecteur')
    await expect(post(s, 'analyserJeuDonnees', { nom: 'a.zip', contenuBase64: '' })).rejects.toMatchObject({ statusCode: 403 })
  })
})
