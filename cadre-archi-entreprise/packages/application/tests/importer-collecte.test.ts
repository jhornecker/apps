import { describe, expect, it } from 'vitest'
import type { Application, Initiative } from '@cadre/domaine'
import { apercevoirCollecte, appliquerCollecte, IdentiteMemoire, LecteurClasseurMemoire, LIGNES_MAX_COLLECTE, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { classeur, classeurApplications } from './collecte-outils.ts'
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

describe('collecte en masse : chiffrage et durée par les règles Budget (M1)', () => {
  const ligneIni = <L extends { cle: string }>(b: { lignes: readonly L[] }) => b.lignes.find((l) => l.cle === 'initiatives:3')
  const sous = (montant: number) => [{ libelle: null, montant, nature: 'capex', source: 'interne' }]

  it('exercice clos : le coût ne se modifie plus, la ligne est en erreur etat_incompatible', async () => {
    const { m, deps } = avec()
    await m.poser(objets.exercice({ statut: 'clos' }), objets.initiative({ id: 'INI-101', sousEnveloppes: sous(500_000) }))
    const b = valeur(await appliquerCollecte(deps, classeur()))
    expect(ligneIni(b)).toMatchObject({ issue: 'erreur', erreurs: [{ code: 'etat_incompatible' }] })
    expect(valeur(await m.depot.lire('INI-101' as never))).toMatchObject({ sousEnveloppes: sous(500_000) })
  })

  it('RG-AJU-09 : un rechiffrage sous l\'alloué remet l\'alloué à nul', async () => {
    const { m, deps } = avec()
    await m.poser(objets.exercice(), objets.initiative({ id: 'INI-101', sousEnveloppes: sous(1_000_000), coutTotalAlloue: 900_000 }))
    const b = valeur(await appliquerCollecte(deps, classeur({ ini: { coutBuild: 700_000 } })))
    expect(ligneIni(b)?.issue).toBe('mis_a_jour')
    expect(valeur(await m.depot.lire('INI-101' as never))).toMatchObject({ sousEnveloppes: sous(700_000), coutTotalAlloue: null })
  })

  it('changer la durée annule l\'étalement, comme la commande definirDemarrage', async () => {
    const { m, deps } = avec()
    await m.poser(objets.exercice(), objets.initiative({ id: 'INI-101', sousEnveloppes: sous(850_000), run: { annuel: 60_000, debut: 'livraison', nature: 'autre' }, demarrage: '2027-T1', dureeTrimestres: 4, etalement: { exercice: 'EXE-2027', build: 1000 } }))
    const b = valeur(await appliquerCollecte(deps, classeur({ ini: { dureeTrimestres: 6 } })))
    expect(ligneIni(b)?.issue).toBe('mis_a_jour')
    expect(valeur(await m.depot.lire('INI-101' as never))).toMatchObject({ dureeTrimestres: 6, etalement: null })
  })

  it('la durée ne descend jamais sous la somme des lots', async () => {
    const { m, deps } = avec()
    await m.poser(objets.initiative({ id: 'INI-101', dureeTrimestres: 6, compteurLots: 2, lots: [
      { id: 'INI-101-L1', titre: 'Copie des flux', statut: 'a_planifier', dureeTrimestres: 3, liens: [{ type: 'touche', cible: 'APP-102', nature: 'modifie' }] },
      { id: 'INI-101-L2', titre: 'Bascule', statut: 'a_planifier', dureeTrimestres: 3 },
    ] }))
    const b = valeur(await appliquerCollecte(deps, classeur({ ini: { dureeTrimestres: 2 } })))
    expect(ligneIni(b)?.erreurs).toEqual([])
    expect(valeur(await m.depot.lire('INI-101' as never))).toMatchObject({ dureeTrimestres: 6 })
  })
})

describe('collecte en masse : lots reconnus par leur titre (M2)', () => {
  const lots = [
    { id: 'INI-101-L1', titre: 'Préparation', statut: 'a_planifier', dureeTrimestres: 1 },
    { id: 'INI-101-L2', titre: 'Copie des flux', statut: 'a_planifier', dureeTrimestres: 1, liens: [{ type: 'touche', cible: 'APP-102', nature: 'modifie' }] },
    { id: 'INI-101-L3', titre: 'Bascule', statut: 'a_planifier', dureeTrimestres: 1 },
  ]
  const placements = [{ lot: 'INI-101-L1', debut: '2027-T1', duree: 1 }, { lot: 'INI-101-L2', debut: '2027-T2', duree: 1 }, { lot: 'INI-101-L3', debut: '2027-T3', duree: 1 }]

  it('statut changé : mis_a_jour par les règles des lots, les scénarios sont resynchronisés', async () => {
    const { m, deps } = avec()
    await m.poser(objets.initiative({ id: 'INI-101', compteurLots: 3, lots }), objets.scenario({ placements }))
    const b = valeur(await appliquerCollecte(deps, classeur({ ini: { portefeuille: null }, lot: { statut: 'abandonne' } })))
    expect(b.lignes.find((l) => l.cle === 'lots:3')).toMatchObject({ issue: 'mis_a_jour', id: 'INI-101-L2' })
    expect(valeur(await m.depot.lire('INI-101' as never))).toMatchObject({ lots: [{ statut: 'a_planifier' }, { id: 'INI-101-L2', statut: 'abandonne' }, { statut: 'a_planifier' }] })
    // Le lot abandonné ne compte plus : le lot suivant remonte d'un trimestre dans le scénario.
    expect((valeur(await m.depot.lire('SCN-001' as never)) as { placements: unknown[] }).placements).toEqual(expect.arrayContaining([{ lot: 'INI-101-L3', debut: '2027-T2', duree: 1 }]))
  })

  it('transition hors cycle du lot : la ligne est en erreur transition_interdite, rien n\'est écrit', async () => {
    const { m, deps } = avec()
    await m.poser(objets.initiative({ id: 'INI-101', compteurLots: 3, lots }))
    const b = valeur(await appliquerCollecte(deps, classeur({ ini: { portefeuille: null }, lot: { statut: 'livre' } })))
    expect(b.lignes.find((l) => l.cle === 'lots:3')).toMatchObject({ issue: 'erreur', id: 'INI-101-L2', erreurs: [{ colonne: 'statut', code: 'transition_interdite' }] })
    expect(valeur(await m.depot.lire('INI-101' as never))).toMatchObject({ lots: [{ statut: 'a_planifier' }, { statut: 'a_planifier' }, { statut: 'a_planifier' }] })
  })
})

describe('collecte en masse : contrôles de l\'aperçu (audit)', () => {
  it('une ligne sans ID dont le titre existe déjà : avertissement titre_existant avec l\'ID trouvé, la ligne reste créable', async () => {
    const { m, deps } = avec()
    await m.poser(objets.application({ id: 'APP-007', titre: 'PORTAIL' }))
    const b = valeur(await apercevoirCollecte(deps, classeur({ app: { id: null } })))
    expect(b.lignes.find((l) => l.cle === 'applications:3')).toMatchObject({ issue: 'cree', avertissements: [{ colonne: 'titre', code: 'titre_existant', detail: 'APP-007' }] })
  })

  it('les refus se propagent : une application en erreur rend en erreur l\'initiative et le lot qui la citent', async () => {
    const { deps } = avec()
    const b = valeur(await apercevoirCollecte(deps, classeur({ app: { criticite: 'inconnue' } })))
    expect(b.lignes.map((l) => [l.cle, l.issue])).toEqual([['portefeuilles:3', 'cree'], ['applications:3', 'erreur'], ['applications:4', 'cree'], ['initiatives:3', 'erreur'], ['lots:3', 'erreur']])
    expect(b.lignes.find((l) => l.cle === 'initiatives:3')?.erreurs).toEqual([{ colonne: 'applicationsTouchees', code: 'lien_cible_inconnue' }])
  })

  it('deux lots de même titre (sans casse ni accents) dans la même initiative : id_en_double', async () => {
    const { deps } = avec()
    const octets = classeur()
    const lecteur = deps.lecteur
    const lu = lecteur.lire(octets)
    if (!lu.ok) throw new Error('classeur illisible')
    const feuilles = lu.valeur.feuilles.map((f) => (f.nom === 'lots' ? { ...f, lignes: [...f.lignes, f.lignes[2]?.map((v, k) => (k === 1 ? 'COPIE des flux' : v)) ?? []] } : f))
    const b = valeur(await apercevoirCollecte(deps, LecteurClasseurMemoire.octetsDe({ feuilles })))
    expect(b.lignes.filter((l) => l.type === 'lot').map((l) => l.erreurs)).toEqual([[{ colonne: 'titre', code: 'id_en_double' }], [{ colonne: 'titre', code: 'id_en_double' }]])
  })

  it('paramétrage des portefeuilles en lecture seule : refusé dès l\'aperçu', async () => {
    const { deps } = avec()
    const b = valeur(await apercevoirCollecte({ ...deps, ecrivainPortefeuilles: undefined }, classeur()))
    expect(b.lignes.find((l) => l.cle === 'portefeuilles:3')).toMatchObject({ issue: 'erreur', erreurs: [{ code: 'parametrage_non_modifiable' }] })
  })

  it('le classeur ne fait jamais passer une initiative à un statut final : statut_final_hors_classeur', async () => {
    const { m, deps } = avec()
    await m.poser(objets.initiative({ id: 'INI-101', statut: 'en_realisation' }))
    const b = valeur(await apercevoirCollecte(deps, classeur({ ini: { statut: 'cloturee' } })))
    expect(b.lignes.find((l) => l.cle === 'initiatives:3')).toMatchObject({ issue: 'erreur', erreurs: [{ colonne: 'statut', code: 'statut_final_hors_classeur' }] })
  })

  it('transition hors cycle de l\'initiative : transition_interdite', async () => {
    const { m, deps } = avec()
    await m.poser(objets.initiative({ id: 'INI-101', statut: 'brouillon' }))
    const b = valeur(await apercevoirCollecte(deps, classeur({ ini: { statut: 'en_realisation' } })))
    expect(b.lignes.find((l) => l.cle === 'initiatives:3')).toMatchObject({ issue: 'erreur', erreurs: [{ colonne: 'statut', code: 'transition_interdite' }] })
  })

  it('coût découpé en plusieurs sous-enveloppes : un nouveau total est refusé (cout_decoupe), le même total passe', async () => {
    const { m, deps } = avec()
    const sous = [{ libelle: 'Études', montant: 350_000, nature: 'capex', source: 'interne' }, { libelle: 'Réalisation', montant: 500_000, nature: 'capex', source: 'interne' }]
    await m.poser(objets.initiative({ id: 'INI-101', sousEnveloppes: sous }))
    const refuse = valeur(await apercevoirCollecte(deps, classeur({ ini: { coutBuild: 900_000 } })))
    expect(refuse.lignes.find((l) => l.cle === 'initiatives:3')).toMatchObject({ issue: 'erreur', erreurs: [{ colonne: 'coutBuild', code: 'cout_decoupe' }] })
    const passe = valeur(await apercevoirCollecte(deps, classeur()))
    expect(passe.lignes.find((l) => l.cle === 'initiatives:3')?.erreurs).toEqual([])
  })

  it('refus du fichier : trop lourd, ou plus de 2 000 lignes', async () => {
    const { deps } = avec()
    expect(await apercevoirCollecte({ ...deps, tailleMaxImport: 10 }, classeur())).toMatchObject({ ok: false, erreur: { code: 'import_refuse', raison: 'taille' } })
    expect(await apercevoirCollecte(deps, classeurApplications(LIGNES_MAX_COLLECTE + 1))).toMatchObject({ ok: false, erreur: { code: 'import_refuse', raison: 'taille', feuille: 'applications' } })
    expect((await apercevoirCollecte(deps, classeurApplications(3))).ok).toBe(true)
  })
})
