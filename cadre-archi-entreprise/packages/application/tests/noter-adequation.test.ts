import { describe, expect, it } from 'vitest'
import type { Application, ObjetId } from '@cadre/domaine'
import { marquerAdequationRevue, noterAdequationFonctionnelle, noterAdequationTechnique } from '../src/index.ts'
import { mondeParc } from './parc-fictif.ts'
import { objets } from './outils.ts'

// UX-E19-F02 : écriture des onglets d'adéquation, un onglet = une écriture, avis général obligatoire. Données fictives.

type Monde = Awaited<ReturnType<typeof mondeParc>>
const REGLES = [
  objets.regle({ id: 'REG-INT-01', famille: 'integration', niveau: 'principe', titre: 'Échanges par API' }),
  objets.regle({ id: 'REG-INT-02', famille: 'integration', niveau: 'standard_technique', titre: 'Pas de fichier plat' }),
  objets.regle({ id: 'REG-DON-01', famille: 'donnees', niveau: 'standard_technique', titre: 'Référentiel client unique' }),
  objets.regle({ id: 'REG-SEC-09', famille: 'securite', niveau: 'principe', statut: 'retiree', titre: 'Règle retirée' }),
]
const monde = async (roles?: Parameters<typeof mondeParc>[0]): Promise<Monde> => {
  const m = await mondeParc(roles)
  await m.poser(...REGLES)
  return m
}
const versions = async (m: Monde) => m.depot.versions('APP-002' as ObjetId)
const lire = async (m: Monde): Promise<Application> => {
  const r = await m.depot.lire('APP-002' as ObjetId)
  if (!r.ok || r.valeur.type !== 'application') throw new Error('introuvable')
  return r.valeur
}

describe('noterAdequationFonctionnelle', () => {
  it('écrit en une version : critères, retenue, avis, date de l\'onglet ; ne touche pas à la date technique', async () => {
    const m = await monde()
    const avant = (await versions(m)).length
    const r = await noterAdequationFonctionnelle(m.deps)({
      id: 'APP-002', avis: '  Couvre le besoin, deux contournements restent.  ', criticite: 'moyenne', criteres: { completude: 'complete' }, retenue: { choix: 'proposee' },
    })
    expect(r.ok).toBe(true)
    const v = await versions(m)
    expect(v.length).toBe(avant + 1)
    expect(v.at(-1)?.note).toMatchObject({ action: 'noterAdequationFonctionnelle' })
    const app = await lire(m)
    expect(app).toMatchObject({ criticite: 'moyenne', revueFonctionnelLe: '2026-12-06', avisFonctionnel: { texte: 'Couvre le besoin, deux contournements restent.', le: '2026-12-06' } })
    expect(app.criteres.completude?.valeur).toBe('complete')
    expect(app.revueTechniqueLe).toBeNull()
    expect(app.avisTechnique).toBeNull()
  })

  it('exige l\'avis (vide, espaces, trop long) et n\'écrit rien sans', async () => {
    const m = await monde()
    const n = (await versions(m)).length
    for (const avis of ['', '   ', 'x'.repeat(2001)]) {
      expect(await noterAdequationFonctionnelle(m.deps)({ id: 'APP-002', avis, criteres: { completude: 'complete' } })).toMatchObject({ ok: false, erreur: { chemin: 'avis' } })
    }
    expect((await versions(m)).length).toBe(n)
  })

  it('refuse un critère technique, une criticité inconnue, un identifiant invalide', async () => {
    const m = await monde()
    expect(await noterAdequationFonctionnelle(m.deps)({ id: 'APP-002', avis: 'Bon', criteres: { dette: 'forte' } as never })).toMatchObject({ ok: false, erreur: { detail: 'champ_non_modifiable' } })
    expect(await noterAdequationFonctionnelle(m.deps)({ id: 'APP-002', avis: 'Bon', criticite: 'enorme' })).toMatchObject({ ok: false, erreur: { chemin: 'criticite' } })
    expect(await noterAdequationFonctionnelle(m.deps)({ id: 'x', avis: 'Bon' })).toMatchObject({ ok: false, erreur: { chemin: 'id' } })
  })

  it('même avis, rien d\'autre de changé : rien d\'écrit, la date ne bouge pas', async () => {
    const m = await monde()
    await noterAdequationFonctionnelle(m.deps)({ id: 'APP-002', avis: 'Bon' })
    const n = (await versions(m)).length
    m.horloge.avancer(86_400)
    expect(await noterAdequationFonctionnelle(m.deps)({ id: 'APP-002', avis: 'Bon' })).toMatchObject({ ok: true })
    expect((await versions(m)).length).toBe(n)
    expect((await lire(m)).revueFonctionnelLe).toBe('2026-12-06')
  })

  it('réservé à l\'architecte', async () => {
    const m = await monde(['lecteur'])
    expect(await noterAdequationFonctionnelle(m.deps)({ id: 'APP-002', avis: 'Bon' })).toMatchObject({ ok: false })
  })
})

describe('noterAdequationTechnique', () => {
  it('écrit verdicts, niveau de famille forcé, note globale et avis en une version ; la cascade donne la note proposée', async () => {
    const m = await monde()
    const avant = (await versions(m)).length
    const r = await noterAdequationTechnique(m.deps)({
      id: 'APP-002', avis: 'Intégration solide, données à reprendre.', criteres: { dette: 'faible' },
      verdicts: [
        { regle: 'REG-INT-01', niveau: 'conforme' }, { regle: 'REG-INT-02', niveau: 'conforme' }, { regle: 'REG-DON-01', niveau: 'moyennement_conforme', explication: 'Doublons clients' },
      ],
      familles: [{ famille: 'donnees', niveau: 'non_conforme', motif: 'Dette de reprise' }],
      retenue: { choix: 'proposee' },
    })
    expect(r.ok).toBe(true)
    const v = await versions(m)
    expect(v.length).toBe(avant + 1)
    expect(v.at(-1)?.note).toMatchObject({ action: 'noterAdequationTechnique' })
    const app = await lire(m)
    expect(app.conformite.verdicts.map((x) => `${x.regle}:${x.niveau}`)).toEqual(['REG-DON-01:moyennement_conforme', 'REG-INT-01:conforme', 'REG-INT-02:conforme'])
    expect(app.conformite.familles).toMatchObject([{ famille: 'donnees', niveau: 'non_conforme', motif: 'Dette de reprise' }])
    expect(app).toMatchObject({ revueTechniqueLe: '2026-12-06', avisTechnique: { texte: 'Intégration solide, données à reprendre.' }, retenueSante: { mode: 'proposee' } })
    expect(app.revueFonctionnelLe).toBeNull()
    // Cascade : intégration 5, données forcée 1 → (5 + 1) / 2 = 3 est le critère « architecture » de la santé retenue.
    expect(app.santeTechnique).toBe(app.retenueSante?.proposee)
  })

  it('exige l\'avis ; un refus n\'écrit rien, même si les verdicts sont valides', async () => {
    const m = await monde()
    const avant = await lire(m)
    const n = (await versions(m)).length
    expect(await noterAdequationTechnique(m.deps)({ id: 'APP-002', avis: ' ', verdicts: [{ regle: 'REG-INT-01', niveau: 'conforme' }] })).toMatchObject({ ok: false, erreur: { detail: 'avis_requis' } })
    expect(await noterAdequationTechnique(m.deps)({ id: 'APP-002', avis: 'Bon', verdicts: [{ regle: 'REG-INT-01', niveau: 'conforme' }, { regle: 'REG-NOPE-01', niveau: 'conforme' }] })).toMatchObject({ ok: false, erreur: { detail: 'regle_inconnue' } })
    expect((await versions(m)).length).toBe(n)
    expect(await lire(m)).toEqual(avant)
  })

  it('18 déc. : un verdict s\'écrit sans avis général (avis en place conservé, date de l\'onglet posée) ; N/A sans raison refusé, rien d\'écrit', async () => {
    const m = await monde()
    const avant = await lire(m)
    const n = (await versions(m)).length
    expect(await noterAdequationTechnique(m.deps)({ id: 'APP-002', verdicts: [{ regle: 'REG-INT-01', niveau: 'non_applicable' }] })).toMatchObject({ ok: false, erreur: { detail: 'verdict_incoherent' } })
    expect((await versions(m)).length).toBe(n)
    const r = await noterAdequationTechnique(m.deps)({ id: 'APP-002', verdicts: [{ regle: 'REG-INT-01', niveau: 'conforme' }] })
    expect(r.ok).toBe(true)
    const app = await lire(m)
    expect(app.conformite.verdicts.map((v) => [v.regle, v.niveau])).toContainEqual(['REG-INT-01', 'conforme'])
    expect(app.avisTechnique).toEqual(avant.avisTechnique)
    expect(app.revueTechniqueLe).toBe(m.deps.horloge.aujourdhui())
    expect((await versions(m)).length).toBe(n + 1)
  })

  it('18 déc. : un niveau de famille ou une note globale forcés sans raison sont refusés (motif_requis) ; suivre le calcul n\'en demande pas', async () => {
    const m = await monde()
    const n = (await versions(m)).length
    const t = (extra: object) => noterAdequationTechnique(m.deps)({ id: 'APP-002', ...extra })
    expect(await t({ familles: [{ famille: 'integration', niveau: 'conforme', motif: ' ' }] })).toMatchObject({ ok: false, erreur: { detail: 'motif_requis', chemin: 'familles.0.motif' } })
    expect(await t({ globale: { note: 3 } })).toMatchObject({ ok: false, erreur: { detail: 'motif_requis', chemin: 'globale.motif' } })
    expect((await versions(m)).length).toBe(n)
    expect((await t({ familles: [{ famille: 'integration', niveau: null }], globale: { note: null } })).ok).toBe(true)
  })

  it('18 déc. : sans avis, des critères ou une retenue restent refusés (avis_requis)', async () => {
    const m = await monde()
    expect(await noterAdequationTechnique(m.deps)({ id: 'APP-002', criteres: { dette: 'forte' } })).toMatchObject({ ok: false, erreur: { detail: 'avis_requis' } })
    expect(await noterAdequationTechnique(m.deps)({ id: 'APP-002', retenue: { choix: 'proposee', motif: null } as never })).toMatchObject({ ok: false, erreur: { detail: 'avis_requis' } })
  })

  it('contrôles : règle retirée, N/A sans raison, niveau invalide, doublon, famille inconnue, note globale hors barème', async () => {
    const m = await monde()
    const t = (extra: object) => noterAdequationTechnique(m.deps)({ id: 'APP-002', avis: 'Bon', ...extra })
    expect(await t({ verdicts: [{ regle: 'REG-SEC-09', niveau: 'conforme' }] })).toMatchObject({ ok: false, erreur: { detail: 'regle_inconnue' } })
    expect(await t({ verdicts: [{ regle: 'REG-INT-01', niveau: 'non_applicable' }] })).toMatchObject({ ok: false, erreur: { detail: 'verdict_incoherent' } })
    expect(await t({ verdicts: [{ regle: 'REG-INT-01', niveau: 'ecart' }] })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
    expect(await t({ verdicts: [{ regle: 'REG-INT-01', niveau: 'conforme' }, { regle: 'REG-INT-01', niveau: 'non_conforme' }] })).toMatchObject({ ok: false, erreur: { detail: 'regle_en_double' } })
    expect(await t({ familles: [{ famille: 'cuisine', niveau: 'conforme', motif: 'x' }] })).toMatchObject({ ok: false, erreur: { detail: 'famille_inconnue' } })
    expect(await t({ globale: { note: 9, motif: 'x' } })).toMatchObject({ ok: false, erreur: { chemin: 'globale.note' } })
    expect(await t({ criteres: { completude: 'complete' } as never })).toMatchObject({ ok: false, erreur: { detail: 'champ_non_modifiable' } })
  })

  it('un N/A porte sa raison ; null retire un verdict, un niveau de famille, la note globale', async () => {
    const m = await monde()
    await noterAdequationTechnique(m.deps)({
      id: 'APP-002', avis: 'Bon', verdicts: [{ regle: 'REG-INT-01', niveau: 'non_applicable', raison: 'Pas d\'échange' }, { regle: 'REG-DON-01', niveau: 'conforme' }],
      familles: [{ famille: 'integration', niveau: 'conforme', motif: 'Revue faite' }], globale: { note: 2, motif: 'Audit externe' },
    })
    expect((await lire(m)).conformite).toMatchObject({ globale: { note: 2, motif: 'Audit externe' } })
    expect((await lire(m)).conformite.verdicts.find((x) => x.regle === 'REG-INT-01')).toMatchObject({ niveau: 'non_applicable', raison: 'Pas d\'échange' })
    await noterAdequationTechnique(m.deps)({
      id: 'APP-002', avis: 'Bon', verdicts: [{ regle: 'REG-INT-01', niveau: null }], familles: [{ famille: 'integration', niveau: null }], globale: { note: null },
    })
    const c = (await lire(m)).conformite
    expect(c.verdicts.map((x) => x.regle)).toEqual(['REG-DON-01'])
    expect(c.familles).toEqual([])
    expect(c.globale).toBeNull()
  })

  it('un verdict inchangé garde sa trace (auteur, date) ; le fichier ne garde que ce qui est rempli', async () => {
    const m = await monde()
    await noterAdequationTechnique(m.deps)({ id: 'APP-002', avis: 'Bon', verdicts: [{ regle: 'REG-INT-01', niveau: 'conforme' }] })
    m.horloge.avancer(86_400)
    await noterAdequationTechnique(m.deps)({ id: 'APP-002', avis: 'Bon', verdicts: [{ regle: 'REG-INT-01', niveau: 'conforme' }, { regle: 'REG-DON-01', niveau: 'non_conforme' }] })
    const c = (await lire(m)).conformite
    expect(c.verdicts.find((x) => x.regle === 'REG-INT-01')?.le).toBe('2026-12-06')
    expect(c.verdicts.find((x) => x.regle === 'REG-DON-01')?.le).toBe('2026-12-07')
  })

  it('relecture Opus : changer le niveau garde l\'explication et la preuve du verdict ; la raison d\'un N/A reste sans être renvoyée', async () => {
    const m = await monde()
    const app = await lire(m)
    await m.poser({ ...app, conformite: { ...app.conformite, verdicts: [
      { regle: 'REG-INT-01', niveau: 'conforme', raison: null, explication: 'Question de l\'assistant : la plateforme est-elle utilisée ?', preuve: { source: 'archi.pptx', repere: 'diapositive 3' }, appui: null, nc: null, provenance: 'assistant', par: 'a.durand', le: '2026-12-01' },
      { regle: 'REG-DON-01', niveau: 'non_applicable', raison: 'Aucune donnée client', explication: null, preuve: null, appui: null, nc: null, provenance: 'saisi', par: 'a.durand', le: '2026-12-01' },
    ] } } as Application)
    const r = await noterAdequationTechnique(m.deps)({ id: 'APP-002', avis: 'Bon', verdicts: [{ regle: 'REG-INT-01', niveau: 'moyennement_conforme' }, { regle: 'REG-DON-01', niveau: 'non_applicable' }] })
    expect(r.ok).toBe(true)
    const c = (await lire(m)).conformite
    expect(c.verdicts.find((x) => x.regle === 'REG-INT-01')).toMatchObject({
      niveau: 'moyennement_conforme', explication: 'Question de l\'assistant : la plateforme est-elle utilisée ?', preuve: { source: 'archi.pptx' }, provenance: 'saisi',
    })
    expect(c.verdicts.find((x) => x.regle === 'REG-DON-01')).toMatchObject({ niveau: 'non_applicable', raison: 'Aucune donnée client', le: '2026-12-01' })
  })
})

describe('marquerAdequationRevue', () => {
  const noter = async (m: Monde): Promise<void> => {
    await noterAdequationFonctionnelle(m.deps)({ id: 'APP-002', avis: 'Bon', criteres: { completude: 'complete' }, retenue: { choix: 'proposee' } })
  }

  it('date l\'onglet, garde qui et quand, ne touche ni aux notes ni à l\'avis ni à l\'autre onglet', async () => {
    const m = await monde()
    await noter(m)
    const avant = await lire(m)
    const r = await marquerAdequationRevue(m.deps)({ id: 'APP-002', onglet: 'fonctionnelle' })
    expect(r.ok).toBe(true)
    const app = await lire(m)
    expect(app.confirmationFonctionnelle).toMatchObject({ le: '2026-12-06' })
    expect(app.revueFonctionnelLe).toBe('2026-12-06')
    expect({ ...app, confirmationFonctionnelle: null, revueFonctionnelLe: avant.revueFonctionnelLe, modifieLe: avant.modifieLe, modifiePar: avant.modifiePar }).toMatchObject({ adequationFonctionnelle: avant.adequationFonctionnelle, avisFonctionnel: avant.avisFonctionnel, revueTechniqueLe: avant.revueTechniqueLe })
    expect(app.confirmationTechnique).toBeNull()
  })

  it('refuse un onglet sans note et un onglet inconnu', async () => {
    const m = await monde()
    await m.poser(objets.application({ id: 'APP-090', santeTechnique: null, adequationFonctionnelle: null }))
    expect(await marquerAdequationRevue(m.deps)({ id: 'APP-090', onglet: 'technique' })).toMatchObject({ ok: false, erreur: { detail: 'onglet_non_note' } })
    expect(await marquerAdequationRevue(m.deps)({ id: 'APP-002', onglet: 'autre' as never })).toMatchObject({ ok: false, erreur: { chemin: 'onglet' } })
  })

  it('une nouvelle saisie de l\'onglet efface la confirmation', async () => {
    const m = await monde()
    await noter(m)
    await marquerAdequationRevue(m.deps)({ id: 'APP-002', onglet: 'fonctionnelle' })
    await noterAdequationFonctionnelle(m.deps)({ id: 'APP-002', avis: 'Avis revu', criteres: { completude: 'complete' } })
    expect((await lire(m)).confirmationFonctionnelle).toBeNull()
  })
})

describe('avis proposé par l\'assistant (UX-E32)', () => {
  const avecAvisPropose = async (m: Monde, texte: string): Promise<void> => {
    const app = await lire(m)
    await m.depot.ecrire({ ...app, propositionsNotation: { demandeeLe: '2026-12-05', demandeePar: 'a.durand', modele: 'test', versionPrompt: '2', sources: [], propositions: [], avis: { fonctionnel: texte, technique: null } } } as Application, { auteur: 'a.durand', note: { action: 'test' } } as never)
  }
  it('texte proposé enregistré tel quel : origine assistant ; corrigé : saisi par la personne', async () => {
    const m = await monde()
    await avecAvisPropose(m, 'Avis proposé par l\'assistant.')
    const telQuel = await noterAdequationFonctionnelle(m.deps)({ id: 'APP-002', avis: 'Avis proposé par l\'assistant.', criteres: { completude: 'complete' } } as never)
    expect(telQuel.ok).toBe(true)
    expect((await lire(m)).avisFonctionnel?.origine).toBe('assistant')
    await noterAdequationFonctionnelle(m.deps)({ id: 'APP-002', avis: 'Avis corrigé à la main.' } as never)
    expect((await lire(m)).avisFonctionnel?.origine).toBe('personne')
  })
  it('un avis vide reste refusé même si l\'assistant en propose un', async () => {
    const m = await monde()
    await avecAvisPropose(m, 'Avis proposé.')
    const r = await noterAdequationFonctionnelle(m.deps)({ id: 'APP-002', avis: '   ' } as never)
    expect(r.ok).toBe(false)
  })
})
