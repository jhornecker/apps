import { describe, expect, it } from 'vitest'
import type { DonneeMaitre, ObjetId } from '@cadre/domaine'
import { creerDonneeMaitre, enregistrerStructure, IdentiteMemoire, lireDonneeMaitre, listerDonneesMaitres, retirerDonneeMaitre } from '../src/index.ts'
import { monde, type Monde } from './outils.ts'

// UX-E38 T2-T3 : enregistrement de la structure et lecture (références résolues, « référencée par »), adaptateurs en mémoire. Données fictives.

const lire = async (m: Monde, id = 'DM-01'): Promise<DonneeMaitre> => {
  const lu = await m.depot.lire(id as ObjetId)
  if (!lu.ok || lu.valeur.type !== 'donnee_maitre') throw new Error('donnée absente')
  return lu.valeur
}
const vo = (cle: string, nom: string, extra: object = {}) => ({ cle, nom, cardinalite: 'un_n' as const, attributs: ['Rue'], ...extra })
const poser = (m: Monde, o: { id?: string; revision?: number; attributs?: string[]; valueObjects?: object[]; references?: string[] } = {}) =>
  enregistrerStructure(m.deps)({ id: o.id ?? 'DM-01', revision: o.revision ?? 0, attributs: o.attributs ?? ['Identifiant (clé)'], valueObjects: (o.valueObjects ?? [vo('adresse', 'Adresse')]) as never, references: o.references ?? [] })
const deuxDonnees = async (m: Monde) => {
  await creerDonneeMaitre(m.deps)({ titre: 'Client', domaine: 'Distribution' })
  await creerDonneeMaitre(m.deps)({ titre: 'Commande', domaine: 'Distribution' })
}

describe('enregistrerStructure', () => {
  it('enregistre, révision + 1, note d’écriture, doublons nettoyés', async () => {
    const m = monde()
    await deuxDonnees(m)
    expect(await poser(m, { attributs: ['A', 'A', 'B'], references: ['DM-02', 'DM-02'] })).toEqual({ ok: true, valeur: { revision: 1 } })
    const d = await lire(m)
    expect(d.structure).toMatchObject({ revision: 1, attributs: ['A', 'B'], references: ['DM-02'] })
    expect((await m.depot.versions('DM-01' as ObjetId)).at(-1)?.note).toMatchObject({ action: 'enregistrerStructure' })
    expect(await poser(m, { revision: 1, attributs: [], valueObjects: [], references: [] })).toEqual({ ok: true, valeur: { revision: 2 } })
  })

  it('rien de changé : aucune écriture, même révision', async () => {
    const m = monde()
    await deuxDonnees(m)
    await poser(m)
    const n = (await m.depot.versions('DM-01' as ObjetId)).length
    expect(await poser(m, { revision: 1 })).toEqual({ ok: true, valeur: { revision: 1 } })
    expect((await m.depot.versions('DM-01' as ObjetId)).length).toBe(n)
  })

  it('conflit_version (409) avec la révision courante', async () => {
    const m = monde()
    await deuxDonnees(m)
    await poser(m)
    expect(await poser(m, { revision: 0, attributs: ['Autre'] })).toEqual({ ok: false, erreur: { code: 'conflit_version', revision: 1, par: 'a.durand' } })
  })

  it('refuse clé ou nom en double, référence à soi, référence inconnue ou retirée', async () => {
    const m = monde()
    await deuxDonnees(m)
    expect(await poser(m, { valueObjects: [vo('a', 'Adresse'), vo('a', 'Autre')] })).toMatchObject({ ok: false, erreur: { chemin: 'structure', detail: 'cle_dupliquee' } })
    expect(await poser(m, { valueObjects: [vo('a', 'Adresse'), vo('b', 'ADRESSE')] })).toMatchObject({ ok: false, erreur: { detail: 'nom_duplique' } })
    expect(await poser(m, { references: ['DM-01'] })).toMatchObject({ ok: false, erreur: { detail: 'reference_a_soi' } })
    expect(await poser(m, { references: ['DM-09'] })).toMatchObject({ ok: false, erreur: { chemin: 'references', detail: 'reference_inconnue' } })
    expect(await poser(m, { references: ['../x'] })).toMatchObject({ ok: false, erreur: { detail: 'structure_invalide' } })
    await retirerDonneeMaitre(m.deps)({ id: 'DM-02' })
    expect(await poser(m, { references: ['DM-02'] })).toMatchObject({ ok: false, erreur: { detail: 'reference_inconnue' } })
  })

  it('RG-DMS-01 : une référence déjà posée vers une donnée retirée après coup reste permise', async () => {
    const m = monde()
    await deuxDonnees(m)
    await poser(m, { references: ['DM-02'] })
    expect((await retirerDonneeMaitre(m.deps)({ id: 'DM-02' })).ok).toBe(true)
    expect(await poser(m, { revision: 1, attributs: ['Nouveau'], references: ['DM-02'] })).toEqual({ ok: true, valeur: { revision: 2 } })
  })

  it('course : structure changée entre la lecture hors verrou et le verrou, une référence retirée ne passe pas sans contrôle', async () => {
    const m = monde()
    await deuxDonnees(m)
    await poser(m, { references: ['DM-02'] })
    const perime = await m.depot.lire('DM-01' as ObjetId)
    await retirerDonneeMaitre(m.deps)({ id: 'DM-02' })
    await poser(m, { revision: 1, references: [] })
    // Le premier `lire` de DM-01 (hors verrou) rend la version d'avant : DM-02 y paraît « déjà citée ».
    let premier = true
    const depot = Object.create(m.depot) as typeof m.depot
    depot.lire = async (id) => {
      if (id === 'DM-01' && premier) { premier = false; return perime }
      return m.depot.lire(id)
    }
    expect(await enregistrerStructure({ ...m.deps, depot })({ id: 'DM-01', revision: 2, attributs: [], valueObjects: [], references: ['DM-02'] }))
      .toMatchObject({ ok: false, erreur: { code: 'conflit_version', revision: 2 } })
    expect((await lire(m)).structure.references).toEqual([])
  })

  it('référence vers un objet d’un autre type refusée ; disparue à la lecture : titre et statut nuls', async () => {
    const m = monde()
    await deuxDonnees(m)
    expect(await poser(m, { references: ['DM-03'] })).toMatchObject({ ok: false, erreur: { detail: 'reference_inconnue' } })
    await poser(m, { references: ['DM-02'] })
    const sansDm02 = Object.create(m.index) as typeof m.index
    sansDm02.lister = async (type, filtre) => (await m.index.lister(type, filtre)).filter((r) => r.id !== 'DM-02')
    sansDm02.lire = async (id) => (id === 'DM-02' ? undefined : m.index.lire(id))
    const fiche = await lireDonneeMaitre({ ...m.deps, index: sansDm02 })({ id: 'DM-01' })
    expect(fiche.ok && fiche.valeur.structure.references).toEqual([{ id: 'DM-02', titre: null, statut: null }])
  })

  it('valide les bornes ; donnée retirée, rôle et extension refusés', async () => {
    const m = monde()
    await deuxDonnees(m)
    expect(await poser(m, { attributs: Array.from({ length: 31 }, (_, i) => `a${String(i)}`) })).toMatchObject({ ok: false, erreur: { detail: 'structure_invalide' } })
    expect(await poser(m, { valueObjects: [vo('Cle Mauvaise', 'X')] })).toMatchObject({ ok: false, erreur: { detail: 'structure_invalide' } })
    expect(await poser(m, { revision: -1 })).toMatchObject({ ok: false, erreur: { chemin: 'revision' } })
    expect(await poser(m, { id: 'DM-09' })).toMatchObject({ ok: false })
    expect(await enregistrerStructure({ ...m.deps, identite: IdentiteMemoire.avecRoles('l.lecteur', 'lecteur') })({ id: 'DM-01', revision: 0, attributs: [], valueObjects: [], references: [] })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await enregistrerStructure({ ...m.deps, extensions: [] })({ id: 'DM-01', revision: 0, attributs: [], valueObjects: [], references: [] })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    await retirerDonneeMaitre(m.deps)({ id: 'DM-01' })
    expect(await poser(m)).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

describe('lecture de la structure', () => {
  it('rend les références résolues, « référencée par », le geste et le compte de Value objects', async () => {
    const m = monde()
    await deuxDonnees(m)
    await poser(m, { references: ['DM-02'] })
    const client = await lireDonneeMaitre(m.deps)({ id: 'DM-01' })
    const commande = await lireDonneeMaitre(m.deps)({ id: 'DM-02' })
    if (!client.ok || !commande.ok) throw new Error('lecture')
    expect(client.valeur.structure).toMatchObject({ revision: 1, references: [{ id: 'DM-02', titre: 'Commande', statut: 'active' }], referenceePar: [] })
    expect(client.valeur.gestes.enregistrerStructure).toEqual({ permis: true, raison: null })
    expect(commande.valeur.structure.referenceePar).toEqual([{ id: 'DM-01', titre: 'Client', statut: 'active' }])
    const liste = await listerDonneesMaitres(m.deps)({})
    expect(liste.ok && liste.valeur.lignes.map((l) => l.valueObjects)).toEqual([1, 0])
  })

  it('une donnée retirée citée se lit « retirée » ; le lecteur voit le geste refusé ; retirer une citée n’est pas refusé', async () => {
    const m = monde()
    await deuxDonnees(m)
    await poser(m, { references: ['DM-02'] })
    await retirerDonneeMaitre(m.deps)({ id: 'DM-02' })
    const fiche = await lireDonneeMaitre({ ...m.deps, identite: IdentiteMemoire.avecRoles('l.lecteur', 'lecteur') })({ id: 'DM-01' })
    if (!fiche.ok) throw new Error('lecture')
    expect(fiche.valeur.structure.references).toEqual([{ id: 'DM-02', titre: 'Commande', statut: 'retiree' }])
    expect(fiche.valeur.gestes.enregistrerStructure).toEqual({ permis: false, raison: 'role' })
    const cible = await lireDonneeMaitre(m.deps)({ id: 'DM-02' })
    expect(cible.ok && cible.valeur.structure.referenceePar.map((r) => r.id)).toEqual(['DM-01'])
  })
})
