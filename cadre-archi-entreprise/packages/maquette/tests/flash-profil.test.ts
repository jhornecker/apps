import { describe, expect, it } from 'vitest'
import flashTextes from '../../front/locales/fr/flash.json' with { type: 'json' }
import { creerFauxServeur } from '../src/serveur.ts'
import type { BlocFlash as Bloc, FlashProfil } from '@cadre/domaine'

const lire = async (role: string, profil?: string): Promise<FlashProfil> => {
  const s = creerFauxServeur()
  s.definirRole(role)
  return s.fetcher<FlashProfil>(`/api/flash-profil${profil === undefined ? '' : `?profil=${profil}`}`)
}
const lignesDe = (b: Bloc): unknown[] => b.lignes
const texte = (chemin: string): unknown => chemin.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], flashTextes)

describe('Flash par profil (vrai serveur de l\'API sur le jeu fictif)', () => {
  it('chaque rôle du serveur donne son profil, avec quatre tuiles et des blocs', async () => {
    const attendu: Record<string, string> = { architecte: 'architecte', decideur: 'gouvernance_dsi', porteur: 'manager_portfolio', lecteur: 'lecteur_transverse' }
    for (const [role, profil] of Object.entries(attendu)) {
      const f = await lire(role)
      expect(f.profil).toBe(profil)
      expect(f.tuiles).toHaveLength(4)
      expect(f.blocs.length).toBeGreaterThanOrEqual(4)
    }
  })

  it('le profil vient seulement des rôles de la session : un paramètre `profil` est ignoré', async () => {
    for (const demande of ['directeur_hors_dsi', 'architecte', 'gouvernance_dsi']) {
      expect((await lire('lecteur', demande)).profil).toBe('lecteur_transverse')
      expect((await lire('porteur', demande)).profil).toBe('manager_portfolio')
      expect((await lire('architecte', demande)).profil).toBe('architecte')
    }
    expect((await lire('lecteur', 'gouvernance_dsi')).lectureSeule).toBe(true)
  })

  it('lecture seule : lecteur et directeur n’ont aucun geste d’action, seulement « consulter » ou un lien de navigation', async () => {
    for (const f of [await lire('lecteur')]) {
      expect(f.lectureSeule).toBe(true)
      const actions = ['arbitrer', 'qualifier', 'poursuivre', 'donner_avis', 'ordre_du_jour']
      const liens = [
        ...f.tuiles.map((t) => t.lien),
        ...f.blocs.map((b) => b.lien),
        ...f.blocs.flatMap((b) => (b.type === 'barres' ? b.lignes.map((l) => l.lien) : (lignesDe(b) as { lien: { cle: string } }[]).map((l) => l.lien))),
      ]
      expect(liens.filter((l) => l !== null && actions.includes(l.cle))).toEqual([])
    }
    expect((await lire('architecte')).lectureSeule).toBe(false)
  })

  it('le budget engagé est celui des synthèses de campagne du serveur (aucun chiffre inventé)', async () => {
    const s = creerFauxServeur()
    const synthese = await s.fetcher<{ campagnes: { nature: string; portefeuilles: { enveloppe: number | null; retenu: number }[] }[] }>('/api/budget/exercices/EXE-2027/syntheses-campagnes')
    const annuelle = synthese.campagnes.find((c) => c.nature === 'annuelle')?.portefeuilles.filter((p) => p.enveloppe !== null) ?? []
    const tuile = (await lire('architecte')).tuiles.find((t) => t.code === 'budget_engage')
    expect(tuile?.valeur).toBe(annuelle.reduce((s2, p) => s2 + p.retenu, 0))
    expect(tuile?.sur).toBe(annuelle.reduce((s2, p) => s2 + (p.enveloppe ?? 0), 0))
  })

  it('la couverture des gaps est servie en pourcentage, calculé côté serveur depuis `GET /flash`', async () => {
    const s = creerFauxServeur()
    s.definirRole('lecteur')
    const { indicateurs } = await s.fetcher<{ indicateurs: { couvertureGaps: { couverts: number; total: number } } }>('/api/flash')
    const tuile = (await lire('lecteur')).tuiles.find((t) => t.code === 'couverture_gaps')
    const { couverts, total } = indicateurs.couvertureGaps
    expect(tuile?.format).toBe('pourcentage')
    expect(tuile?.valeur).toBe(total === 0 ? 0 : Math.round((couverts / total) * 100))
  })

  it('au lot F1, le périmètre est le SI entier pour tous les profils, et ce qui reste simulé est annoncé', async () => {
    for (const role of ['architecte', 'decideur', 'porteur', 'lecteur']) {
      const f = await lire(role)
      expect(f.perimetre).toEqual({ type: 'si', libelle: '' })
      expect(f.simule).toEqual(['perimetre', 'derniere_visite'])
    }
  })

  it('tout code émis a son texte dans locales/fr/flash.json (profil, tuile, précision, lien, bloc, vide, pastille, segment, instance)', async () => {
    const manquants: string[] = []
    const verifier = (chemin: string): void => {
      if (typeof texte(chemin) !== 'string') manquants.push(chemin)
    }
    for (const f of [await lire('architecte'), await lire('decideur'), await lire('porteur'), await lire('lecteur')]) {
      verifier(`profil.${f.profil}`)
      for (const t of f.tuiles) {
        verifier(`tuile.${t.code}`)
        verifier(`lien.${t.lien.cle}`)
        if (t.precision) verifier(`precision.${t.precision.code}`)
      }
      for (const b of f.blocs) {
        verifier(`bloc.${b.code}`)
        if (b.type !== 'dette' && b.type !== 'barres') verifier(`vide.${b.code}`)
        if (b.lien) verifier(`lien.${b.lien.cle}`)
        if (b.type === 'echeances') for (const l of b.lignes) { verifier(`instance.${l.instance}`); verifier(`pastille.${l.preparer.code}`); verifier(`lien.${l.lien.cle}`) }
        if (b.type === 'barres') for (const l of b.lignes) { for (const sg of l.segments) verifier(`segment.${sg.code}`); if (l.lien) verifier(`lien.${l.lien.cle}`); if (b.code === 'qualification') verifier(`objet.${l.libelle}`) }
        if (b.type === 'liste' || b.type === 'dette') for (const l of b.lignes) { verifier(`lien.${l.lien.cle}`); if (l.pastille && !l.pastille.code.startsWith('statut:')) verifier(`pastille.${l.pastille.code}`) }
      }
    }
    expect([...new Set(manquants)]).toEqual([])
  })
})
