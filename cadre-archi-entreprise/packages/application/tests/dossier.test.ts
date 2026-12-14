import type { IniId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AssistantFactice, genererDossier, genererSchema, JournalIaMemoire, narrationDegradee, nomDossier, versionSuivante } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const INI = 'INI-001' as IniId
const NARRATION = JSON.stringify({ synthese: 'S', contexte: 'C', solution: 'Sol', risques: 'R', recommandation: 'Rec' })
const el = (cle: string, type: string) => ({ cle, nom: cle, type, description: '', application: null })
const SCHEMA = JSON.stringify({ elements: [el('s', 'systeme'), el('u', 'personne')], relations: [{ de: 'u', vers: 's', libelle: 'utilise', technologie: '' }] })

const avec = (assistant: AssistantFactice | undefined, roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  const traces = new JournalIaMemoire()
  return { m, traces, deps: { ...m.deps, assistant, traces } }
}
const poserTout = async (m: ReturnType<typeof monde>) => {
  await m.poser(
    objets.enjeu(), objets.gap({ liens: [{ type: 'sert', cible: 'ENJ-02', couverture: null }] }), objets.application(), objets.regle(),
    objets.initiative({
      completude: 3, sponsor: 'Direction commerciale',
      qualification: { enjeu: { reponse: 'Distribution', source: 'saisie', valide: true }, sponsor: { reponse: 'brouillon IA', source: 'edb', valide: false } },
      sousEnveloppes: [{ montant: 420000, nature: 'capex', source: 'interne' }], run: { annuel: 60000, debut: 'livraison', nature: 'autre' },
      valeur: { nature: ['productivite'], valeurAttendue: '-35 % de temps', horizonMois: 18 },
      liens: [
        { type: 'vise', cible: 'G-03', niveau: 'reduit' }, { type: 'touche', cible: 'APP-001', nature: 'modifie' },
        { type: 'evaluee_sur', cible: 'REG-SAAS-02', evaluation: 'ecart' },
      ],
    }),
    objets.nc(), objets.adr({ statut: 'soumise', liens: [{ type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: null }] }),
  )
}
const pieces = async (m: ReturnType<typeof monde>) => {
  const r = await m.depot.lire(INI)
  if (!r.ok) throw new Error('introuvable')
  return r.valeur.piecesJointes
}

describe('GenererDossier', () => {
  it('rassemble les faits par le code, fait narrer l\'assistant, joint la photographie v1', async () => {
    const a = new AssistantFactice([NARRATION])
    const { m, deps, traces } = avec(a)
    await poserTout(m)
    const r = await genererDossier(deps)({ initiative: INI, format: 'pptx' })
    expect(r).toMatchObject({ ok: true, valeur: { degrade: false, version: 1, piece: { nom: 'dossier-INI-001-v1.pptx', ajoutePar: 'a.durand', date: '2026-11-29' } } })
    const d = m.rendu.dossiers[0]
    expect(d?.format).toBe('pptx')
    expect(d?.dossier).toMatchObject({
      initiative: { id: INI, completude: 3, statut: 'brouillon', sponsor: 'Direction commerciale' },
      photographie: { date: '2026-11-29', version: 1 }, narrationParIa: true,
      narration: { synthese: 'S', recommandation: 'Rec' },
      enjeux: [{ id: 'ENJ-02' }], gaps: [{ id: 'G-03', niveau: 'reduit' }], applications: [{ id: 'APP-001', effet: 'modifie' }],
      regles: [{ id: 'REG-SAAS-02', evaluation: 'ecart' }], nonConformites: [{ id: 'NC-001' }], adrs: [{ id: 'ADR-001', statut: 'soumise' }],
      valeur: { cout: { build: 420000 } },
    })
    // seule la réponse validée est reprise
    expect(d?.dossier.qualification).toEqual([{ question: 'enjeu', reponse: 'Distribution' }])
    expect(traces.traces).toEqual([expect.objectContaining({ usage: 'dossier', objet: INI, statut: 'ok' })])
    expect(a.demandes[0]?.donnees.map((x) => x.nom)).toEqual(['consigne', 'faits'])
    expect(a.demandes[0]?.donnees[1]?.contenu).toContain('Règle REG-SAAS-02')
    expect(a.demandes[0]?.donnees[1]?.contenu).not.toContain('brouillon IA')
  })

  it('chaque génération ajoute une version sans jamais remplacer la précédente ; les formats ont leur numérotation', async () => {
    const { m, deps } = avec(undefined)
    await poserTout(m)
    const cas = genererDossier(deps)
    await cas({ initiative: INI, format: 'pptx' })
    const v2 = await cas({ initiative: INI, format: 'pptx' })
    const w1 = await cas({ initiative: INI, format: 'docx' })
    expect(v2.ok && v2.valeur.version).toBe(2)
    expect(w1.ok && w1.valeur.version).toBe(1)
    const noms = (await pieces(m)).map((p) => p.nom).sort()
    expect(noms).toEqual(['dossier-INI-001-v1.docx', 'dossier-INI-001-v1.pptx', 'dossier-INI-001-v2.pptx'])
    for (const p of await pieces(m)) expect(await m.documents.lire(p.chemin)).toBeDefined()
  })

  it('mode dégradé : narration faite des faits, photographie produite', async () => {
    const { m, deps } = avec(undefined)
    await poserTout(m)
    const r = await genererDossier(deps)({ initiative: INI, format: 'docx' })
    expect(r).toMatchObject({ ok: true, valeur: { degrade: true } })
    const d = m.rendu.dossiers[0]?.dossier
    expect(d?.narrationParIa).toBe(false)
    expect(d?.narration.contexte).toContain('ENJ-02')
    expect(d?.narration.risques).toContain('REG-SAAS-02')
  })

  it('indisponibilité ou quota : dégradé ; erreur fournisseur ; sortie invalide : rien de joint', async () => {
    for (const code of ['assistant_indisponible', 'quota_atteint'] as const) {
      const { m, deps } = avec(new AssistantFactice([{ code }]))
      await poserTout(m)
      expect(await genererDossier(deps)({ initiative: INI, format: 'pptx' })).toMatchObject({ ok: true, valeur: { degrade: true } })
    }
    for (const sortie of [{ code: 'assistant_erreur', statut: 500 } as const, 'pas du json', JSON.stringify({ synthese: 'S' }), JSON.stringify({ synthese: 'S', contexte: 'C', solution: 'x', risques: 'x', recommandation: 'x', extra: 1 }), JSON.stringify({ synthese: ' ', contexte: 'C', solution: 'x', risques: 'x', recommandation: 'x' })]) {
      const { m, deps } = avec(new AssistantFactice([sortie]))
      await poserTout(m)
      expect((await genererDossier(deps)({ initiative: INI, format: 'pptx' })).ok).toBe(false)
      expect(await pieces(m)).toEqual([])
    }
  })

  it('reprend les schémas C1 et C2 conservés', async () => {
    const { m, deps } = avec(new AssistantFactice([SCHEMA, NARRATION]))
    await poserTout(m)
    await genererSchema(deps)({ initiative: INI, niveau: 'c1' })
    await genererDossier(deps)({ initiative: INI, format: 'pptx' })
    expect(m.rendu.dossiers[0]?.dossier.schemas.map((s) => s.niveau)).toEqual(['c1'])
    expect(m.rendu.dossiers[0]?.dossier.schemas[0]?.disposition.noeuds).toHaveLength(2)
  })

  it('initiative sans lien : dossier vide mais produit', async () => {
    const { m, deps } = avec(undefined)
    await m.poser(objets.initiative())
    expect(await genererDossier(deps)({ initiative: INI, format: 'pptx' })).toMatchObject({ ok: true })
    expect(m.rendu.dossiers[0]?.dossier).toMatchObject({ enjeux: [], gaps: [], applications: [], regles: [], adrs: [], nonConformites: [], schemas: [], qualification: [] })
  })

  it('rendu en erreur : rien de joint ; refus du format, de l\'initiative, des rôles, au-delà de 99 versions', async () => {
    const { m, deps } = avec(undefined)
    await poserTout(m)
    m.rendu.erreur = { code: 'rendu_refuse' }
    expect(await genererDossier(deps)({ initiative: INI, format: 'pptx' })).toEqual({ ok: false, erreur: { code: 'rendu_refuse' } })
    expect(await pieces(m)).toEqual([])
    m.rendu.erreur = undefined
    expect(await genererDossier(deps)({ initiative: INI, format: 'pdf' as 'pptx' })).toMatchObject({ ok: false, erreur: { detail: 'format_inconnu' } })
    expect(await genererDossier(deps)({ initiative: 'INI-099' as IniId, format: 'pptx' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    for (const role of ['decideur', 'porteur', 'lecteur'] as const) {
      const x = avec(undefined, [role])
      await poserTout(x.m)
      expect(await genererDossier(x.deps)({ initiative: INI, format: 'pptx' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'genererDossier' } })
    }
    const pleine = avec(undefined)
    await pleine.m.poser(objets.initiative({ piecesJointes: [{ nom: nomDossier(INI, 99, 'pptx'), chemin: 'documents/INI-001/9999.pptx', ajoutePar: 'x', date: '2026-11-01' }] }))
    expect(await genererDossier(pleine.deps)({ initiative: INI, format: 'pptx' })).toMatchObject({ ok: false, erreur: { detail: 'trop_de_versions' } })
  })
})

describe('utilitaires du dossier', () => {
  it('versionSuivante ignore les autres pièces et les autres formats', () => {
    const p = [{ nom: 'dossier-INI-001-v3.pptx' }, { nom: 'dossier-INI-001-v7.docx' }, { nom: 'dossier-INI-002-v9.pptx' }, { nom: 'autre.pptx' }]
    expect(versionSuivante(p, 'INI-001', 'pptx')).toBe(4)
    expect(versionSuivante(p, 'INI-001', 'docx')).toBe(8)
    expect(versionSuivante([], 'INI-001', 'pptx')).toBe(1)
  })
  it('narrationDegradee : « À compléter » sans fait', () => {
    const n = narrationDegradee({ initiative: { id: 'INI-001', titre: 'T', categorie: 'evolution', statut: 'brouillon', classement: null, echeance: null, sponsor: null, porteur: null, completude: 0 }, photographie: { date: '2026-11-29', version: 1 }, qualification: [], valeur: { cout: null, nature: [], valeurAttendue: null, horizonMois: null }, enjeux: [], gaps: [], applications: [], regles: [], nonConformites: [], adrs: [], schemas: [] })
    expect(n.contexte).toContain('À compléter')
    expect(n.synthese).toContain('INI-001 · T')
  })
})
