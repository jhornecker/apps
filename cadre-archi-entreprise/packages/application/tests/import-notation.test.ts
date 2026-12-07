import { describe, expect, it } from 'vitest'
import { err, type Application, type ObjetId } from '@cadre/domaine'
import { appliquerImportNotation, COLONNES_NOTATION, exporterNotationParc, IdentiteMemoire, LecteurClasseurMemoire, noterArchitecture, previsualiserImportNotation } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// UX-E10-F14 (LLD docs/lld/UX-E10-F14.md). Données fictives ; l'horloge de test vaut le 29/11/2026.

type Ligne = Partial<Record<string, string | number | null>>
const classeur = (lignes: Ligne[], nom = 'notation') => LecteurClasseurMemoire.octetsDe({
  feuilles: [{ nom, lignes: [COLONNES_NOTATION, COLONNES_NOTATION.map(() => 'libellé'), ...lignes.map((l) => COLONNES_NOTATION.map((c) => l[c] ?? null))] }],
})
const fichier = (lignes: Ligne[]) => ({ nom: 'notation.xlsx', contenu: classeur(lignes) })

const preparer = async (roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  await m.poser(
    objets.application({ criteres: { dette: { valeur: 'moyenne', provenance: 'saisi', par: 'a.durand', le: '2026-10-01' } } }),
    objets.application({ id: 'APP-002', titre: '=CRM' }),
    objets.application({ id: 'APP-003', titre: 'Ancien extranet', statut: 'decommissionnee' }),
  )
  return m
}
const app = async (m: Awaited<ReturnType<typeof preparer>>, id = 'APP-001'): Promise<Application> => {
  const lu = await m.depot.lire(id as ObjetId)
  if (!lu.ok || lu.valeur.type !== 'application') throw new Error('application absente')
  return lu.valeur
}

describe('UX-E10-F14 : export et import xlsx de la notation du parc', () => {
  it('export : une ligne par application non décommissionnée, triées, texte neutralisé ; ouvert à la lecture', async () => {
    const m = await preparer(['lecteur'])
    const r = await exporterNotationParc(m.deps)()
    expect(r.ok && r.valeur.lignes).toBe(2)
    const relu = new LecteurClasseurMemoire().lire(r.ok ? r.valeur.contenu : new Uint8Array())
    const feuille = relu.ok ? relu.valeur.feuilles[0] : undefined
    expect(feuille?.nom).toBe('notation')
    expect(feuille?.lignes.slice(2).map((l) => [l[0], l[1], l[4]])).toEqual([['APP-001', 'Gestion des contrats', 'moyenne'], ['APP-002', "'=CRM", null]])
  })

  it('aller-retour sans modification : aucun changement', async () => {
    const m = await preparer()
    const r = await exporterNotationParc(m.deps)()
    const apercu = await previsualiserImportNotation(m.deps)({ nom: 'notation.xlsx', contenu: r.ok ? r.valeur.contenu : new Uint8Array() })
    expect(apercu).toEqual({ ok: true, valeur: { lignes: [], inchangees: 2, erreurs: 0, aAppliquer: 0 } })
  })

  it('aperçu : changements avant / après, notes proposées, erreurs par ligne, cellule vide sans effet', async () => {
    const m = await preparer()
    const r = await previsualiserImportNotation(m.deps)(fichier([
      { id: 'APP-001', dette: 'forte', stabilite: 'mauvaise', sante: 2 },
      { id: 'APP-002', dette: 'enorme', sante: 7 },
      { id: 'APP-003', dette: 'faible' },
      { id: 'APP-002', criticite: 'basse' },
    ]))
    expect(r.ok && [r.valeur.erreurs, r.valeur.aAppliquer]).toEqual([3, 1])
    const [premiere, ...autres] = r.ok ? r.valeur.lignes : []
    expect(premiere?.erreurs).toEqual([])
    expect(premiere?.changements).toEqual([{ champ: 'dette', avant: 'moyenne', apres: 'forte' }, { champ: 'stabilite', avant: null, apres: 'mauvaise' }, { champ: 'sante', avant: null, apres: 2 }])
    expect(premiere?.sante).toEqual({ avant: 3, apres: 1 })
    expect(autres.map((l) => l.erreurs.map((e) => `${e.colonne}:${e.code}`))).toEqual([['id:doublon', 'dette:valeur_invalide', 'sante:note_invalide'], ['id:id_inconnu'], ['id:doublon']])
    expect((await app(m)).criteres.dette?.valeur).toBe('moyenne')
  })

  it('application : provenance importe, note forcée avec motif, lignes retenues seulement, une écriture par application', async () => {
    const m = await preparer()
    const lignes = [{ id: 'APP-001', dette: 'forte', utilisateurs: 120, architecture: 4, sante: 4, motif: 'Socle récent' }, { id: 'APP-002', criticite: 'basse' }, { id: 'APP-009' }]
    const r = await appliquerImportNotation(m.deps)({ ...fichier(lignes), retenus: ['APP-001'] })
    expect(r).toEqual({ ok: true, valeur: { appliquees: 1, ecartees: 2, applications: ['APP-001'], echecs: [] } })
    const a = await app(m)
    expect(a.criteres.dette).toEqual({ valeur: 'forte', provenance: 'importe', par: 'a.durand', le: '2026-11-29' })
    expect(a.nombreUtilisateurs?.provenance).toBe('importe')
    expect(a.architecture.noteArchitecte).toMatchObject({ note: 4, provenance: 'importe' })
    expect(a.santeTechnique).toBe(4)
    expect(a.retenueSante).toMatchObject({ mode: 'forcee', motif: 'Socle récent', provenance: 'importe' })
    expect(a.revueNotationLe).toBe('2026-11-29')
    expect((await m.depot.versions('APP-001' as ObjetId)).at(-1)?.note?.action).toBe('importerNotation')
    expect((await app(m, 'APP-002')).criticite).toBe('haute')
  })

  it('application : le commentaire de l\'architecte est gardé ; une écriture en échec n\'arrête pas les suivantes', async () => {
    const m = await preparer()
    expect(await noterArchitecture(m.deps)({ id: 'APP-001', note: 3, commentaire: 'Revue de juin.' })).toMatchObject({ ok: true })
    let ecritures = 0
    const ecrire = m.depot.ecrire.bind(m.depot)
    m.depot.ecrire = async (...a) => ((ecritures += 1) === 1 ? err({ code: 'fichier_invalide', id: 'APP-002', detail: 'disque plein' }) : ecrire(...a))
    const r = await appliquerImportNotation(m.deps)(fichier([{ id: 'APP-002', criticite: 'basse' }, { id: 'APP-001', architecture: 4 }]))
    expect(r).toMatchObject({ ok: true, valeur: { applications: ['APP-001'], echecs: [{ application: 'APP-002' }] } })
    expect((await app(m)).architecture.noteArchitecte).toMatchObject({ note: 4, commentaire: 'Revue de juin.', provenance: 'importe' })
  })

  it('refus : hors rôle, feuille absente, format', async () => {
    const lecteur = await preparer(['lecteur'])
    expect(await previsualiserImportNotation(lecteur.deps)(fichier([]))).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await appliquerImportNotation({ ...lecteur.deps, identite: IdentiteMemoire.avecRoles('p.porteur', 'porteur') })(fichier([]))).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const m = await preparer()
    expect(await previsualiserImportNotation(m.deps)({ nom: 'notation.xlsx', contenu: classeur([], 'autre') })).toMatchObject({ ok: false, erreur: { code: 'import_refuse', raison: 'structure' } })
    expect(await previsualiserImportNotation(m.deps)({ nom: 'notation.csv', contenu: classeur([]) })).toMatchObject({ ok: false, erreur: { code: 'import_refuse', raison: 'format' } })
  })
})
