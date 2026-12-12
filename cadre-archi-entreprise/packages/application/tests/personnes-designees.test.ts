import { Objet, type ObjetId, type PersonneAnnuaire, type Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  AnnuairePersonnesMemoire, HorlogeFixe, IdentiteMemoire, JournalAccesMemoire, lireArbreEnjeux, lireFiche, listerObjets, modifierObjet, NomsPersonnesMemoire, rechercherPersonnes,
  RECHERCHE_PERSONNES_RESULTATS, type DepsPersonnes,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

// L'annuaire partout (LLD docs/lld/annuaire-partout.md § 4, famille B) : personnes désignées (texte libre ou annuaire). Données fictives.
const pers = (id: string, nom: string, role: Role | null, extra: Partial<PersonneAnnuaire> = {}): PersonneAnnuaire => ({
  id, nom, adresse: `${id}@acme.exemple`, role, origine: 'sso', derniereConnexion: null, invitationEnvoyeeLe: null, ...extra,
})
const JEU = [
  pers('u-ines', 'Inès Roux', 'porteur', { direction: 'Systèmes d\'information' }),
  pers('u-lea', 'Léa Moreau', null),
  pers('u-eloi', 'Éloïse Marchand', 'lecteur'),
  pers('u-cam', 'Camille Durand', 'architecte', { direction: 'Architecture' }),
]

const monterRecherche = (roles: readonly Role[] = ['lecteur'], personnes: readonly PersonneAnnuaire[] = JEU) => {
  const annuaire = new AnnuairePersonnesMemoire(personnes, ['acme.exemple'])
  const journal = new JournalAccesMemoire()
  const deps: DepsPersonnes = { identite: IdentiteMemoire.avecRoles('u-x', ...roles), journal, annuaire, horloge: new HorlogeFixe('2026-12-11T09:00:00.000Z') }
  return { annuaire, journal, deps }
}

describe('rechercherPersonnes', () => {
  it.each<Role>(['architecte', 'decideur', 'porteur', 'lecteur', 'responsable_production'])('le rôle %s peut chercher', async (role) => {
    const { deps } = monterRecherche([role])
    expect((await rechercherPersonnes(deps)({ q: 'roux' })).ok).toBe(true)
  })
  it('refuse qui n\'a aucun rôle, sans appeler l\'annuaire, et journalise le refus', async () => {
    const { deps, journal, annuaire } = monterRecherche([])
    expect(await rechercherPersonnes(deps)({ q: 'roux' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'rechercherPersonnes' } })
    expect(journal.refus_).toHaveLength(1)
    expect(annuaire.appels).toEqual([])
  })
  it('refuse l\'appelant non authentifié', async () => {
    const { deps } = monterRecherche()
    const r = await rechercherPersonnes({ ...deps, identite: new IdentiteMemoire() })({ q: 'roux' })
    expect(r).toEqual({ ok: false, erreur: { code: 'non_authentifie' } })
  })
  it('q de 2 à 80 caractères, espaces de bord ignorés', async () => {
    const { deps } = monterRecherche()
    for (const q of ['', ' ', 'a', ' a ', 'x'.repeat(81)]) {
      expect(await rechercherPersonnes(deps)({ q }), JSON.stringify(q)).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'q' } })
    }
    expect((await rechercherPersonnes(deps)({ q: 'ro' })).ok).toBe(true)
    expect((await rechercherPersonnes(deps)({ q: 'x'.repeat(80) })).ok).toBe(true)
  })
  it('filtre sans casse ni accents sur le nom ; rend id, nom et direction, jamais l\'adresse ni le rôle', async () => {
    const { deps } = monterRecherche()
    const r = await rechercherPersonnes(deps)({ q: 'ELOISE' })
    expect(r).toEqual({ ok: true, valeur: { personnes: [{ id: 'u-eloi', nom: 'Éloïse Marchand', direction: null }], annuaireActif: true } })
    const ines = await rechercherPersonnes(deps)({ q: 'ines' })
    expect(ines.ok && ines.valeur.personnes).toEqual([{ id: 'u-ines', nom: 'Inès Roux', direction: 'Systèmes d\'information' }])
    const tout = JSON.stringify(await rechercherPersonnes(deps)({ q: 'ou' }))
    expect(tout).not.toContain('@')
    expect(tout).not.toContain('adresse')
    expect(tout).not.toContain('role')
    // Une personne sans rôle est désignable : le rôle de l'appelant seul est contrôlé.
    const lea = await rechercherPersonnes(deps)({ q: 'moreau' })
    expect(lea.ok && lea.valeur.personnes.map((p) => p.id)).toEqual(['u-lea'])
  })
  it('au plus 10 résultats, par nom', async () => {
    const nombreux = Array.from({ length: 25 }, (_, i) => pers(`u-${String(i).padStart(2, '0')}`, `Martin ${String.fromCharCode(65 + (24 - i))}`, null))
    const { deps } = monterRecherche(['lecteur'], nombreux)
    const r = await rechercherPersonnes(deps)({ q: 'martin' })
    if (!r.ok) throw new Error('attendu')
    expect(r.valeur.personnes).toHaveLength(RECHERCHE_PERSONNES_RESULTATS)
    expect(r.valeur.personnes.map((p) => p.nom)).toEqual(['Martin A', 'Martin B', 'Martin C', 'Martin D', 'Martin E', 'Martin F', 'Martin G', 'Martin H', 'Martin I', 'Martin J'])
  })
  it('annuaire en échec : liste vide et annuaireActif faux, jamais une erreur', async () => {
    const { deps, annuaire } = monterRecherche()
    annuaire.rendreIndisponible()
    expect(await rechercherPersonnes(deps)({ q: 'roux' })).toEqual({ ok: true, valeur: { personnes: [], annuaireActif: false } })
  })
  it('annuaire inactif : liste vide et annuaireActif faux, sans appel', async () => {
    const { deps } = monterRecherche()
    const inactif = { actif: false, domainesAutorises: () => [], lister: () => { throw new Error('ne doit pas être appelé') } } as unknown as DepsPersonnes['annuaire']
    expect(await rechercherPersonnes({ ...deps, annuaire: inactif })({ q: 'roux' })).toEqual({ ok: true, valeur: { personnes: [], annuaireActif: false } })
  })
})

describe('modification d\'une personne désignée', () => {
  const lire = async (m: ReturnType<typeof monde>, id: string) => (await m.depot.lire(id as ObjetId)) as { ok: true; valeur: Record<string, unknown> }

  it('accepte le texte libre et la forme annuaire pour porteur, responsable de NC et responsable métier', async () => {
    const m = monde()
    await m.poser(objets.initiative(), objets.enjeu({ porteur: 'Direction distribution' }), objets.nc({ liens: [] }), objets.capacite())
    const cas: [string, string][] = [['INI-001', 'porteur'], ['ENJ-02', 'porteur'], ['NC-001', 'responsable'], ['CAP-01', 'responsableMetier']]
    for (const [id, champ] of cas) {
      const annuaire = await modifierObjet(m.deps)({ id: id as ObjetId, champs: { [champ]: { annuaire: 'u-ines' } } })
      expect(annuaire.ok, `${id} annuaire`).toBe(true)
      expect((await lire(m, id)).valeur[champ]).toEqual({ annuaire: 'u-ines' })
      const libre = await modifierObjet(m.deps)({ id: id as ObjetId, champs: { [champ]: 'Inès Roux' } })
      expect(libre.ok, `${id} libre`).toBe(true)
      expect((await lire(m, id)).valeur[champ]).toBe('Inès Roux')
    }
  })
  it('refuse une forme invalide, sans rien écrire', async () => {
    const m = monde()
    await m.poser(objets.enjeu({ porteur: 'Direction distribution' }))
    for (const champs of [{ porteur: { annuaire: 'u ines' } }, { porteur: { annuaire: '' } }, { porteur: { annuaire: 'u-ines', nom: 'x' } }, { porteur: { id: 'u-ines' } }, { porteur: '  ' }]) {
      expect((await modifierObjet(m.deps)({ id: 'ENJ-02' as ObjetId, champs })).ok, JSON.stringify(champs)).toBe(false)
    }
    expect((await lire(m, 'ENJ-02')).valeur['porteur']).toBe('Direction distribution')
  })
  it('le sponsor reste un texte', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    expect((await modifierObjet(m.deps)({ id: 'INI-001' as ObjetId, champs: { sponsor: { annuaire: 'u-ines' } } })).ok).toBe(false)
  })
  it('un porteur désigné par l\'annuaire garde le droit de modifier son initiative (son identifiant d\'annuaire)', async () => {
    const m = monde(['porteur'], 'm.martin')
    await m.poser(objets.initiative({ porteur: { annuaire: 'u-martin' } }))
    expect((await modifierObjet(m.deps)({ id: 'INI-001' as ObjetId, champs: { titre: 'Autre' } })).ok).toBe(false)
    const lie = { ...m.deps, identite: new IdentiteMemoire({ id: 'm.martin', roles: ['porteur'], idAnnuaire: 'u-martin' }) }
    expect((await modifierObjet(lie)({ id: 'INI-001' as ObjetId, champs: { titre: 'Autre' } })).ok).toBe(true)
  })
})

describe('lecture : nom affiché', () => {
  const noms = new NomsPersonnesMemoire({ 'u-ines': { nom: 'Inès Roux', direction: null }, 'u-lea': { nom: 'Léa Moreau', direction: 'Magasins' } })

  it('la fiche ajoute les ids d\'annuaire à noms (porteur, responsable, actions d\'une revue) et laisse le texte libre', async () => {
    const m = monde()
    await m.poser(
      objets.initiative({ porteur: { annuaire: 'u-ines' } }), objets.nc({ responsable: { annuaire: 'u-lea' }, liens: [] }), objets.enjeu({ porteur: 'Direction distribution' }),
      objets.revue({ actions: [{ libelle: 'Livrer', responsable: { annuaire: 'u-lea' }, echeance: '2026-12-20', statut: 'a_faire' }] }),
    )
    const deps = { ...m.deps, nomsPersonnes: noms }
    const ini = await lireFiche(deps)({ id: 'INI-001' as ObjetId })
    expect(ini.ok && ini.valeur.noms).toEqual({ 'u-ines': { nom: 'Inès Roux', direction: null } })
    const nc = await lireFiche(deps)({ id: 'NC-001' as ObjetId })
    expect(nc.ok && Object.keys(nc.valeur.noms)).toEqual(['u-lea'])
    const enjeu = await lireFiche(deps)({ id: 'ENJ-02' as ObjetId })
    expect(enjeu.ok && enjeu.valeur.noms).toEqual({})
    const revue = await lireFiche(deps)({ id: 'REV-2026-12' as ObjetId })
    expect(revue.ok && Object.keys(revue.valeur.noms)).toEqual(['u-lea'])
  })
  it('la liste rend le nom (tri, filtre et export comparent le nom affiché), l\'identifiant d\'annuaire à part', async () => {
    const m = monde()
    await m.poser(
      objets.enjeu({ id: 'ENJ-01', porteur: { annuaire: 'u-lea' } }), objets.enjeu({ id: 'ENJ-02', porteur: 'Direction distribution' }),
      objets.enjeu({ id: 'ENJ-03', porteur: { annuaire: 'u-ines' } }), objets.enjeu({ id: 'ENJ-04', porteur: { annuaire: 'u-inconnu' } }),
    )
    const deps = { ...m.deps, nomsPersonnes: noms }
    const r = await listerObjets(deps)({ type: 'enjeu' })
    if (!r.ok) throw new Error('attendu')
    const porteurs = r.valeur.toSorted((a, b) => String(a.extrait['porteur']).localeCompare(String(b.extrait['porteur']), 'fr')).map((l) => l.extrait['porteur'])
    expect(porteurs).toEqual(['Direction distribution', 'Inès Roux', 'Léa Moreau', 'u-inconnu'])
    expect(r.valeur.find((l) => l.id === 'ENJ-01')?.designees).toEqual({ porteur: 'u-lea' })
    expect(r.valeur.find((l) => l.id === 'ENJ-02')?.designees).toEqual({})
    const filtre = await listerObjets(deps)({ type: 'enjeu', filtres: { porteur: 'Inès Roux' } })
    expect(filtre.ok && filtre.valeur.map((l) => l.id)).toEqual(['ENJ-03'])
    // Sans annuaire des noms : repli sur l'identifiant, jamais d'erreur.
    const sans = await listerObjets(m.deps)({ type: 'enjeu', filtres: { porteur: 'u-lea' } })
    expect(sans.ok && sans.valeur.map((l) => l.id)).toEqual(['ENJ-01'])
  })
  it('l\'arbre des enjeux rend les noms des porteurs désignés par l\'annuaire', async () => {
    const m = monde()
    await m.poser(Objet.parse({ ...objets.enjeu({ id: 'ENJ-01', niveau: 'strategique', porteur: { annuaire: 'u-ines' } }) }), objets.enjeu({ id: 'ENJ-02', porteur: 'Direction distribution' }))
    const r = await lireArbreEnjeux({ ...m.deps, nomsPersonnes: noms })()
    if (!r.ok) throw new Error('attendu')
    expect(r.valeur.noms).toEqual({ 'u-ines': { nom: 'Inès Roux', direction: null } })
    expect(r.valeur.strategiques[0]?.porteur).toEqual({ annuaire: 'u-ines' })
  })
})
