import { describe, expect, it } from 'vitest'
import chat from '~/locales/fr/chat.json'
import * as f from './masse-fixtures'

// UX-E13-L4, contrat : les données générées par le serveur (`masse-fixtures.ts`) sont lues par les types du front et chaque code qu'elles portent a
// son texte dans `locales/fr` (aucun texte en dur côté front). Les composants viennent de la branche front.

const textes = chat as unknown as {
  masse: {
    etat: Record<string, string>
    issue: Record<string, string>
    raison: Record<string, string>
    motif: Record<string, string>
    filtre: Record<string, string>
    bilan_ligne: Record<string, string>
    consigne: Record<string, string>
  } & Record<string, unknown>
  modification: { signal: Record<string, string> }
  resultat: Record<string, string>
  outils: Record<string, string>
  erreur: Record<string, string>
  correspondance: Record<string, unknown>
}

const masses = [f.enAttente, f.avecAlertePlafond, f.executee, f.porteur, f.pourcentage, f.decalage, f.grande, f.enCours, f.interrompue, f.annulee, f.expiree]

describe('fixtures de L4', () => {
  it('chaque proposition porte une masse de segment et rien d\'autre ; elle n\'est jamais modifiable à la main', () => {
    for (const p of masses) {
      expect(p.masse, p.id).not.toBeNull()
      expect(p.masse?.origine.genre).toBe('segment')
      expect(p.modification).toBeNull()
      expect(p.creation).toBeNull()
      expect(p.collecte).toBeNull()
      expect(p.modifiable).toBe(false)
    }
  })
  it('ni l\'empreinte ni les valeurs cibles ne sortent ; un segment n\'a pas de rang', () => {
    expect(JSON.stringify(masses)).not.toMatch(/empreinte|cibles/)
    for (const p of masses) for (const l of p.masse?.lignes ?? []) expect(l.rang).toBeNull()
  })
  it('les comptes sont ceux des lignes ; les effectifs partitionnent les lignes', () => {
    for (const p of masses) {
      const m = p.masse
      if (m === null) continue
      expect(m.effectifs.echec + m.effectifs.refusee + m.effectifs.non_tentee + m.effectifs.modifiee + m.effectifs.inchangee).toBe(m.effectifs.toutes)
      expect(m.effectifs.toutes).toBe(m.comptes.lignes)
    }
  })
  it('l\'ordre servi : en échec ou en conflit, refusées, modifiées, inchangées (après le « oui ») ; refusées d\'abord à l\'aperçu', () => {
    const apres = f.executee.masse?.lignes.map((l) => l.bilan?.statut ?? l.issue)
    expect(apres?.slice(0, 2)).toEqual(['conflit', 'refusee'])
    expect(apres?.slice(-2)).toEqual(['inchangee', 'inchangee'])
    expect(f.enAttente.masse?.lignes[0]?.issue).toBe('refusee')
    expect(f.porteur.masse?.lignes[0]?.issue).toBe('refusee')
  })
  it('la grande masse : première page de 100, deux pages, page 2 de 50 lignes, filtre par classe', () => {
    expect(f.grande.masse?.lignes).toHaveLength(100)
    expect(f.grande.masse?.pages).toBe(2)
    expect(f.grandePage2).toMatchObject({ page: 2, pages: 2, total: 150 })
    expect(f.grandePage2.lignes).toHaveLength(50)
    expect(f.grandeRefusees).toMatchObject({ page: 1, pages: 1, total: 4 })
  })
  it('interrompue : l\'erreur le dit, les lignes non tentées sont comptées, la reprise est possible', () => {
    expect(f.interrompue.statut).toBe('echec')
    expect(f.interrompue.erreur?.code).toBe('masse_interrompue')
    expect(f.interrompue.masse?.bilan).toMatchObject({ appliquees: 100, nonTentees: 40 })
    expect(f.interrompue.masse?.effectifs.non_tentee).toBe(40)
  })
  it('après le « oui » : plus de jeton, un bilan par ligne et le bilan total', () => {
    expect(f.executee.jeton).toBeNull()
    expect(f.executee.masse?.bilan).toEqual({ appliquees: 8, inchangees: 2, conflits: 1, echecs: 0, nonTentees: 0, refusees: 1, nonAppliquees: 1, creees: 0, liensCrees: 0 })
    for (const l of f.executee.masse?.lignes ?? []) if (l.issue !== 'refusee') expect(l.bilan, l.cible).not.toBeNull()
  })
  it('la correspondance d\'une masse est dite sur plusieurs lignes, sans objet identifié', () => {
    expect(f.correspondanceMasse.occurrences).toBe(12)
    expect(f.correspondanceMasse.objet.id).toBeNull()
  })
  it('la conversation relue montre la demande, la carte, le « oui » et le résultat', () => {
    expect(f.conversationMasse.messages.map((m) => m.role)).toEqual(['utilisateur', 'assistant', 'utilisateur', 'assistant'])
    expect(f.conversationMasse.propositions[0]?.masse?.bilan).not.toBeNull()
  })
})

describe('textes de L4', () => {
  it('chaque état, issue, raison, motif, statut de ligne, règle, signal et erreur émis a son texte', () => {
    for (const s of f.STATUTS_EMIS) expect(textes.masse.etat[s], s).toBeTruthy()
    for (const i of f.ISSUES_EMISES) expect(textes.masse.issue[i], i).toBeTruthy()
    for (const r of f.RAISONS_EMISES) expect(textes.masse.raison[r], r).toBeTruthy()
    for (const m of f.MOTIFS_EMIS) expect(textes.masse.motif[m], m).toBeTruthy()
    for (const b of f.BILANS_LIGNE_EMIS) expect(textes.masse.bilan_ligne[b], b).toBeTruthy()
    for (const r of f.REGLES_EMISES) expect(textes.masse.consigne[r], r).toBeTruthy()
    for (const s of f.SIGNAUX_EMIS) expect(textes.modification.signal[s], s).toBeTruthy()
    for (const e of f.ERREURS_EMISES) {
      expect(textes.erreur[e], e).toBeTruthy()
      expect(textes.resultat[e], e).toBeTruthy()
    }
  })
  it('chaque raison de refus qu\'un segment produit a son texte, y compris celles que les fixtures n\'émettent pas', () => {
    for (const r of ['non_autorise', 'pas_sur_cet_objet', 'statut_final', 'etat_incompatible', 'exercice_clos', 'champ_non_modifiable', 'transition_interdite', 'regle_inapplicable']) {
      expect(textes.masse.raison[r], r).toBeTruthy()
    }
  })
  it('les filtres, les états propres à la masse et les textes fixes sont posés', () => {
    for (const k of ['toutes', 'modifiee', 'inchangee', 'refusee', 'echec', 'non_tentee']) expect(textes.masse.filtre[k], k).toBeTruthy()
    expect(textes.masse.etat['interrompue']).toBeTruthy()
    for (const k of ['titre', 'segment', 'segment_tous', 'total', 'oui', 'oui_quand_meme', 'progression', 'bilan', 'interrompue', 'reprendre', 'lignes_affichees', 'page', 'filtre_nom', 'filtre_effectif']) {
      expect(textes.masse[k], k).toBeTruthy()
    }
    for (const k of ['segment_trop_grand', 'segment_incertain']) expect(textes.erreur[k], k).toBeTruthy()
    for (const k of ['masse', 'masse_interrompue', 'historique_masse']) expect(textes.resultat[k], k).toBeTruthy()
    for (const k of ['lignes', 'aide_creation_masse']) expect(textes.correspondance[k], k).toBeTruthy()
    expect(textes.outils['proposer_masse']).toBeTruthy()
  })
})
