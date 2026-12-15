import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import EditeurSchemaToile from '~/components/schemas/EditeurSchemaToile.vue'
import { messages } from '~/i18n/messages'
import { lienFiche, typeDeId } from '~/utils/ids'
import { CLE_CENTRE, etatSelon, habillageEtat, maitresDuGraphe } from '~/utils/donnees-maitres'
import type { EtatSchema } from '~/utils/editeur-schema'
import { RUBRIQUES } from '~/utils/menu'

const libelle = (r: string): string => r
const boite = (cle: string, nom: string, type: string, application: string | null, x: number, y: number) => ({ cle, nom, type, description: '', application, technologies: '', x, y })
const flux = (de: string, vers: string, l: string) => ({ de, vers, libelle: l, technologie: '', mode: null })
/** Commande : deux écrivains (ERP, Portail), un lecteur ; flux libre « Copie ». */
const commande = (): EtatSchema => ({
  elements: [
    boite(CLE_CENTRE, 'Commande', 'systeme', null, 320, 150),
    boite('APP-001', 'ERP commercial', 'application', 'APP-001', 20, 30),
    boite('APP-002', 'Portail distributeurs', 'application', 'APP-002', 20, 180),
    boite('APP-005', 'Entrepôt de données', 'application', 'APP-005', 620, 30),
  ],
  relations: [flux('APP-001', CLE_CENTRE, 'Crée'), flux('APP-002', CLE_CENTRE, ' crée '), flux(CLE_CENTRE, 'APP-005', 'Lit'), flux(CLE_CENTRE, 'APP-005', 'Copie')],
})
const textes = { role: libelle, maitre: '★ Maître', applications: (n: number) => `${String(n)} applications` }

describe('habillage du graphe de circulation (aperçu pendant l\'édition)', () => {
  it('état : aucun, un seul, plusieurs', () => {
    expect([0, 1, 2].map(etatSelon)).toEqual(['aucun', 'unique', 'plusieurs'])
  })
  it('case maître cochée à la main : indépendante des flux, la donnée et les boîtes absentes ne comptent pas', () => {
    const g = commande()
    expect(maitresDuGraphe(g, ['APP-005', CLE_CENTRE, 'APP-404']).map((m) => m.nom)).toEqual(['Entrepôt de données'])
    const h = habillageEtat(g, ['APP-001', 'APP-002'], textes)
    expect(Object.entries(h.marques).map(([k, m]) => [k, m.ton]).sort()).toEqual([['APP-001', 'attente'], ['APP-002', 'attente']])
    expect(habillageEtat(g, ['APP-001'], textes).marques['APP-001']?.ton).toBe('ok')
  })
  it('rôle du flux reconnu à son libellé (sans casse ni espaces en trop), libellé libre : aucun', () => {
    const h = habillageEtat(commande(), [], textes)
    expect(h.flux).toEqual(['role-cree', 'role-cree', 'role-lit', ''])
    expect(h.types[CLE_CENTRE]).toBe('3 applications')
    expect(h.types['APP-005']).toBe('APP-005')
  })
  it('deux boîtes de la même application comptent pour un seul maître', () => {
    const g = commande()
    g.elements.push(boite('copie', 'ERP bis', 'application', 'APP-001', 20, 330))
    expect(maitresDuGraphe(g, ['APP-001', 'copie'])).toHaveLength(1)
  })
})

describe('toile habillée (prop facultative)', () => {
  const i18n = createI18n({ legacy: false, locale: 'fr', messages })
  const monter = (habillage?: object) => mount(EditeurSchemaToile, {
    global: { plugins: [i18n] },
    props: {
      etat: commande(), cadre: null, selection: null, calque: 'aucun', donnees: {}, retires: [], fluxRetires: [],
      ajoutes: new Set<string>(), zoom: 1, titre: 'graphe', systeme: '', lectureSeule: true, ...(habillage === undefined ? {} : { habillage }),
    },
  })
  it('sans habillage : aucune marque ni classe de rôle', () => {
    const w = monter()
    expect(w.findAll('.corps.marque-attente')).toHaveLength(0)
    expect(w.findAll('.relation.role-cree')).toHaveLength(0)
    expect(w.find('svg.clair').exists()).toBe(false)
  })
  it('avec habillage : marques des maîtres, rôle des flux, nombre d\'applications au centre', () => {
    const w = monter(habillageEtat(commande(), ['APP-001', 'APP-002'], textes))
    expect(w.findAll('.corps.marque-attente')).toHaveLength(2)
    expect(w.findAll('.relation.role-cree')).toHaveLength(2)
    expect(w.text()).toContain('★ Maître')
    expect(w.text()).toContain('3 applications')
    expect(w.find('svg.toile.clair').exists()).toBe(true)
  })
})

describe('rubrique et identifiants', () => {
  it('menu : rubrique après Capacités métier, avec son libellé', () => {
    const i = RUBRIQUES.findIndex((r) => r.cle === 'capacites')
    expect(RUBRIQUES[i + 1]?.cle).toBe('donnees_maitres')
    expect((messages['fr'] as { navigation: Record<string, string> }).navigation['donnees_maitres']).toBe('Données maîtres')
  })
  it('un identifiant DM-01 est une donnée maître et mène à sa fiche', () => {
    expect(typeDeId('DM-01')).toBe('donnee_maitre')
    expect(lienFiche('DM-01')).toBe('/donnees-maitres/DM-01')
    expect(lienFiche('APP-001')).toBe('/fiches/APP-001')
  })
})

describe('mise en page auto du graphe de circulation', () => {
  it('range par sens de flux : créateurs à gauche, donnée au centre, lecteurs à droite, sans chevauchement', async () => {
    const { miseEnPageCirculation } = await import('~/utils/donnees-maitres')
    const etat: EtatSchema = {
      elements: [
        boite(CLE_CENTRE, 'Patient', 'systeme', null, 0, 0),
        boite('A1', 'Dossier patient', 'application', 'A1', 0, 0), boite('A2', 'Admissions', 'application', 'A2', 0, 0),
        boite('A3', 'Facturation', 'application', 'A3', 0, 0), boite('A4', 'Entrepôt', 'application', 'A4', 0, 0), boite('A5', 'Pharmacie', 'application', 'A5', 0, 0),
      ],
      relations: [flux('A1', CLE_CENTRE, 'Crée'), flux('A2', CLE_CENTRE, 'Modifie'), flux(CLE_CENTRE, 'A3', 'Lit'), flux(CLE_CENTRE, 'A4', 'Lit'), flux(CLE_CENTRE, 'A5', 'Lit')],
    }
    const r = miseEnPageCirculation(etat, (x) => ({ cree: 'Crée', modifie: 'Modifie', lit: 'Lit' })[x])
    const p = (c: string) => r.elements.find((x) => x.cle === c) ?? { cle: c, x: -1, y: -1 }
    expect(p('A1').x).toBeLessThan(p(CLE_CENTRE).x)
    expect(p('A2').x).toBe(p('A1').x)
    expect(p('A3').x).toBeGreaterThan(p(CLE_CENTRE).x)
    expect(new Set(['A3', 'A4', 'A5'].map((c) => p(c).y)).size).toBe(3)
    expect(p('A1').y).not.toBe(p('A2').y)
  })
})
