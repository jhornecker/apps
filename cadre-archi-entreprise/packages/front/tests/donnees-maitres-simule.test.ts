import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import EditeurSchemaToile from '~/components/schemas/EditeurSchemaToile.vue'
import { messages } from '~/i18n/messages'
import { RUBRIQUES } from '~/utils/menu'
import {
  CLE_CENTRE, DONNEES_MAITRES, etatSelon, MAX_DONNEES_MAITRES, applicationsDe, comptesRoles, etatMaitre, filtrerDonnees, circulationDe, circulationEnregistree, enregistrerCirculation, grapheDe, habillageEtat, maitresDe, maitresDuGraphe, trouverDonnee, type DonneeMaitre,
} from '~/utils/donnees-maitres-simule'

const libelle = (r: string): string => r
const donnee = (id: string): DonneeMaitre => {
  const d = trouverDonnee(id)
  if (d === undefined) throw new Error(id)
  return d
}
describe('données maîtres simulées (UX-E23)', () => {
  it('reste sous le plafond de 10 et ne cite que des applications du jeu', () => {
    expect(DONNEES_MAITRES.length).toBeLessThanOrEqual(MAX_DONNEES_MAITRES)
    for (const d of DONNEES_MAITRES) for (const f of d.flux) expect(f.application).toMatch(/^APP-0(0[1-9]|10)$/)
  })
  it('vert pour un seul maître, orange pour plusieurs (Commande : ERP et Portail)', () => {
    expect(etatMaitre(donnee('DM-01'))).toBe('unique')
    expect(etatMaitre(donnee('DM-02'))).toBe('plusieurs')
    expect(DONNEES_MAITRES.filter((d) => etatMaitre(d) === 'plusieurs').map((d) => d.nom)).toEqual(['Commande'])
  })
  it('compte les applications et les rôles', () => {
    const client = donnee('DM-01')
    expect(applicationsDe(client)).toBe(6)
    expect(comptesRoles(client)).toEqual({ cree: 1, modifie: 1, lit: 4 })
  })
  it('cherche sans casse ni accents, sur le nom et le domaine', () => {
    expect(filtrerDonnees(DONNEES_MAITRES, 'securite').map((d) => d.nom)).toEqual(['Utilisateur'])
    expect(filtrerDonnees(DONNEES_MAITRES, '  ').length).toBe(DONNEES_MAITRES.length)
  })
  it('graphe : donnée au centre, écritures vers la donnée, lectures depuis la donnée', () => {
    const g = grapheDe(donnee('DM-01'), libelle, 'Donnée maître')
    expect(g.elements[0]?.cle).toBe(CLE_CENTRE)
    expect(g.relations.find((r) => r.de === 'APP-003')?.vers).toBe(CLE_CENTRE)
    expect(g.relations.find((r) => r.vers === 'APP-005')?.de).toBe(CLE_CENTRE)
    const h = habiller('DM-02')
    expect(Object.keys(h.marques).sort()).toEqual(['APP-001', 'APP-002'])
    expect(Object.values(h.marques).every((m) => m.ton === 'attente')).toBe(true)
    expect(h.flux).toHaveLength(donnee('DM-02').flux.length)
    expect(h.types[CLE_CENTRE]).toBe('6 applications')
    expect(h.types['APP-006']).toBe('APP-006')
  })
  it('habillage suit l\'état édité : un flux ajouté au libellé du rôle prend son rôle, un libellé libre aucun', () => {
    const g = grapheDe(donnee('DM-06'), libelle, 'Donnée maître')
    g.relations.push({ de: CLE_CENTRE, vers: 'APP-007', libelle: ' lit ', technologie: '', mode: null }, { de: CLE_CENTRE, vers: 'APP-010', libelle: 'Copie', technologie: '', mode: null })
    const h = habillageEtat(g, ['APP-007'], { role: libelle, maitre: 'M', applications: (n) => String(n) })
    expect(h.flux.slice(-2)).toEqual(['role-lit', ''])
  })
  it('enregistrement simulé : gardé pour la session avec les cases maître, relu tel quel', () => {
    expect(circulationEnregistree('DM-05')).toBeNull()
    const c = circulationDe(donnee('DM-05'), libelle, 'Donnée maître')
    expect(c.maitres).toEqual(['APP-006'])
    enregistrerCirculation('DM-05', c)
    expect(circulationEnregistree('DM-05')).toEqual(c)
  })
  it('case maître cochée à la main (Q1) : indépendante des flux, la donnée et les boîtes retirées ne comptent pas', () => {
    const g = grapheDe(donnee('DM-05'), libelle, 'Donnée maître')
    expect(maitresDuGraphe(g, ['APP-003', CLE_CENTRE, 'APP-404']).map((m) => m.nom)).toEqual(['CRM ventes'])
    expect(etatSelon(maitresDuGraphe(g, ['APP-006', 'APP-003']).length)).toBe('plusieurs')
    const h = habillageEtat(g, ['APP-006', 'APP-003'], { role: libelle, maitre: 'M', applications: (n) => String(n) })
    expect(Object.entries(h.marques).map(([k, m]) => [k, m.ton]).sort()).toEqual([['APP-003', 'attente'], ['APP-006', 'attente']])
    g.elements = g.elements.filter((e) => e.cle !== 'APP-003')
    enregistrerCirculation('DM-04', { etat: g, maitres: ['APP-006', 'APP-003', CLE_CENTRE] })
    expect(circulationEnregistree('DM-04')?.maitres).toEqual(['APP-006'])
    expect(maitresDe(donnee('DM-04')).map((m) => m.application)).toEqual(['APP-006'])
  })
  it('menu : rubrique après Capacités métier, avec son libellé', () => {
    const i = RUBRIQUES.findIndex((r) => r.cle === 'capacites')
    expect(RUBRIQUES[i + 1]?.cle).toBe('donnees_maitres')
    expect((messages['fr'] as { navigation: Record<string, string> }).navigation['donnees_maitres']).toBe('Données maîtres')
  })
})
const habiller = (id: string) => habillageEtat(grapheDe(donnee(id), libelle, 'Donnée maître'), donnee(id).flux.filter((f) => f.maitre).map((f) => f.application), {
  role: libelle, maitre: '★ Maître', applications: (n) => `${String(n)} applications`,
})

describe('toile habillée (prop facultative)', () => {
  const i18n = createI18n({ legacy: false, locale: 'fr', messages })
  const monter = (habillage?: object) => mount(EditeurSchemaToile, {
    global: { plugins: [i18n] },
    props: {
      etat: grapheDe(donnee('DM-02'), libelle, 'Donnée maître'), cadre: null, selection: null, calque: 'aucun', donnees: {}, retires: [], fluxRetires: [],
      ajoutes: new Set<string>(), zoom: 1, titre: 'graphe', systeme: '', lectureSeule: true, ...(habillage === undefined ? {} : { habillage }),
    },
  })
  it('sans habillage : aucune marque ni classe de rôle', () => {
    const w = monter()
    expect(w.findAll('.corps.marque-attente')).toHaveLength(0)
    expect(w.findAll('.relation.role-cree')).toHaveLength(0)
    expect(w.find('svg.clair').exists()).toBe(false)
    expect(w.text()).toContain('[Application] · APP-001')
  })
  it('avec habillage : marques des maîtres, rôle des flux, libellé du centre', () => {
    const w = monter(habiller('DM-02'))
    expect(w.findAll('.corps.marque-attente')).toHaveLength(2)
    expect(w.findAll('.relation.role-cree')).toHaveLength(2)
    expect(w.text()).toContain('★ Maître')
    expect(w.text()).toContain('Donnée maître')
    expect(w.text()).toContain('6 applications')
    expect(w.find('svg.toile.clair').exists()).toBe(true)
  })
})
