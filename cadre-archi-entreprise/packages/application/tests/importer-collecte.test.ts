import { describe, expect, it } from 'vitest'
import type { Application, Initiative } from '@cadre/domaine'
import { apercevoirCollecte, appliquerCollecte, IdentiteMemoire, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { classeur } from './collecte-outils.ts'
import { monde, objets } from './outils.ts'

// UX-E11 : collecte en masse par l'assistant (décisions du porteur du 7 décembre 2026). Classeur lu par le code, réentrant.

const avec = (options: { extensions?: readonly ('architecture' | 'budget' | 'capacite')[] } = {}) => {
  const m = monde()
  const portefeuilles = new ParametragePortefeuillesMemoire({ origines: ['metier'], portefeuilles: [{ code: 'socle', libelle: 'Socle technique' }] })
  const deps = { ...m.deps, portefeuilles, ecrivainPortefeuilles: portefeuilles, extensions: options.extensions ?? ['architecture', 'budget'] }
  return { m, deps, portefeuilles }
}
const valeur = <T>(r: { ok: true; valeur: T } | { ok: false; erreur: unknown }): T => {
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  return r.valeur
}

describe('collecte en masse : aperçu (rien n\'est écrit)', () => {
  it('lit portefeuilles, applications, initiatives, lots dans cet ordre ; les lignes du fichier se citent entre elles', async () => {
    const { m, deps } = avec()
    const b = valeur(await apercevoirCollecte(deps, classeur()))
    expect(b.lignes.map((l) => [l.cle, l.issue, l.erreurs])).toEqual([
      ['portefeuilles:3', 'cree', []], ['applications:3', 'cree', []], ['applications:4', 'cree', []], ['initiatives:3', 'cree', []], ['lots:3', 'cree', []],
    ])
    expect(b.comptes).toEqual({ cree: 5, mis_a_jour: 0, inchange: 0, erreur: 0 })
    expect(await m.depot.lister('initiative')).toEqual([])
  })

  it('refuse un rôle autre qu\'architecte', async () => {
    const { deps } = avec()
    const r = await apercevoirCollecte({ ...deps, identite: IdentiteMemoire.avecRoles('p.martin', 'porteur') }, classeur())
    expect(r).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })

  it('montant à décimales, note hors échelle et code de portefeuille inconnu : la ligne est en erreur', async () => {
    const { deps } = avec()
    const b = valeur(await apercevoirCollecte(deps, classeur({ ini: { coutBuild: '850 000', taille: 4, portefeuille: 'inconnu' } })))
    expect(b.lignes.find((l) => l.cle === 'initiatives:3')?.erreurs).toEqual([{ colonne: 'coutBuild', code: 'nombre_invalide' }, { colonne: 'taille', code: 'code_inconnu' }])
  })
})

describe('collecte en masse : application', () => {
  it('crée tout, écrit les champs existants (budget, valeur, critères importés) et la note importerCollecte', async () => {
    const { m, deps, portefeuilles } = avec()
    const b = valeur(await appliquerCollecte(deps, classeur()))
    expect(b.comptes).toEqual({ cree: 5, mis_a_jour: 0, inchange: 0, erreur: 0 })
    expect((await portefeuilles.lire()).parametrage.portefeuilles.map((p) => p.code)).toEqual(['socle', 'usagers'])
    const ini = valeur(await m.depot.lire('INI-101' as never)) as Initiative
    expect(ini).toMatchObject({
      priorite: 'p3', dureeTrimestres: 4, sousEnveloppes: [{ libelle: null, montant: 850000, nature: 'capex', source: 'interne' }], run: { annuel: 60000, debut: 'livraison', nature: 'autre' },
      wsjf: { valeurMetier: 5, urgence: 4, reductionRisque: 3, effetLevier: 4, taille: 5 }, valeur: { nature: ['productivite', 'qualitatif'], valeurAttendue: 'Moins d’appels.' },
      lots: [{ id: 'INI-101-L1', titre: 'Copie des flux', liens: [{ type: 'touche', cible: 'APP-102', nature: 'modifie' }] }],
    })
    expect(ini.liens).toEqual(expect.arrayContaining([expect.objectContaining({ type: 'touche', cible: 'APP-102', nature: 'decommissionne' })]))
    const app = valeur(await m.depot.lire('APP-102' as never)) as Application
    expect(app.criteres.dette).toMatchObject({ valeur: 'forte', provenance: 'importe', par: 'a.durand' })
    expect(app.santeTechnique).toBe(2)
    expect(app.retenueSante).toMatchObject({ provenance: 'importe' })
    expect((valeur(await m.depot.lire('APP-101' as never)) as Application).nombreUtilisateurs).toMatchObject({ valeur: 45000, provenance: 'importe' })
  })

  it('recharger le même fichier ne change rien : tout est inchangé, aucune version d\'historique', async () => {
    const { m, deps } = avec()
    valeur(await appliquerCollecte(deps, classeur()))
    const versions = (await m.depot.versions('INI-101' as never)).length
    const apercu = valeur(await apercevoirCollecte(deps, classeur()))
    expect(apercu.comptes).toEqual({ cree: 0, mis_a_jour: 0, inchange: 5, erreur: 0 })
    const b = valeur(await appliquerCollecte(deps, classeur()))
    expect(b.comptes).toEqual({ cree: 0, mis_a_jour: 0, inchange: 5, erreur: 0 })
    expect((await m.depot.versions('INI-101' as never)).length).toBe(versions)
  })

  it('une ligne d\'ID existant met à jour les seules cellules remplies ; une cellule vide n\'efface rien ; la priorité reste', async () => {
    const { m, deps } = avec()
    await m.poser(objets.initiative({ id: 'INI-101', priorite: 'p1', rang: 1, portefeuille: 'socle', sponsor: 'Direction', wsjf: { valeurMetier: 1, urgence: 1, reductionRisque: 1, taille: 8, effetLevier: null } }))
    const b = valeur(await appliquerCollecte(deps, classeur({ ini: { valeurMetier: null, urgence: 2, coutBuild: null, runAnnuel: null, portefeuille: null } })))
    expect(b.lignes.find((l) => l.cle === 'initiatives:3')?.issue).toBe('mis_a_jour')
    const ini = valeur(await m.depot.lire('INI-101' as never)) as Initiative
    expect(ini).toMatchObject({ priorite: 'p1', rang: 1, portefeuille: 'socle', sponsor: 'Direction', wsjf: { valeurMetier: 1, urgence: 2, reductionRisque: 3, taille: 5, effetLevier: 4 } })
    const versions = await m.depot.versions('INI-101' as never)
    expect(versions.at(-1)?.note?.action ?? versions[0]?.note?.action).toBe('importerCollecte')
  })

  it('une application décommissionnée est refusée ; un portefeuille paramétré différent est signalé et jamais modifié', async () => {
    const { m, deps, portefeuilles } = avec()
    await m.poser(objets.application({ id: 'APP-101', statut: 'decommissionnee' }))
    const b = valeur(await appliquerCollecte(deps, classeur({ pf: { code: 'socle', libelle: 'Autre libellé' } })))
    expect(b.lignes.find((l) => l.cle === 'applications:3')).toMatchObject({ issue: 'erreur', erreurs: [{ colonne: 'id', code: 'objet_archive' }] })
    expect(b.lignes.find((l) => l.cle === 'portefeuilles:3')).toMatchObject({ issue: 'erreur', erreurs: [{ code: 'portefeuille_different' }] })
    expect((await portefeuilles.lire()).parametrage.portefeuilles).toEqual([expect.objectContaining({ code: 'socle', libelle: 'Socle technique' })])
  })

  it('une ligne sans ID reçoit un ID généré, rendu au compte rendu', async () => {
    const { deps } = avec()
    const b = valeur(await appliquerCollecte(deps, classeur({ app: { id: null } })))
    expect(b.lignes.find((l) => l.cle === 'applications:3')).toMatchObject({ issue: 'cree', id: 'APP-001' })
  })

  it('extension Budget inactive : coût ignoré avec un avertissement, aucune trace budget', async () => {
    const { m, deps } = avec({ extensions: ['architecture'] })
    const b = valeur(await appliquerCollecte(deps, classeur()))
    expect(b.lignes.find((l) => l.cle === 'initiatives:3')).toMatchObject({ issue: 'cree', avertissements: [{ colonne: 'coutBuild', code: 'extension_inactive' }, { colonne: 'runAnnuel', code: 'extension_inactive' }] })
    expect(valeur(await m.depot.lire('INI-101' as never))).toMatchObject({ sousEnveloppes: [], run: null })
  })
})
