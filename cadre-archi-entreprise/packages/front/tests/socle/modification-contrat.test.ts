import { describe, expect, it } from 'vitest'
import chat from '~/locales/fr/chat.json'
import fiche from '~/locales/fr/fiche.json'
import historique from '~/locales/fr/historique.json'
import {
  budgetEnAttente, CHAMPS_SAISIE, conflit, conversationAvecResultat, expiree, historiqueAssistant, lot, partielle, plafondEnAttente, prioriteEnAttente, prioriteExecutee,
} from './modification-fixtures'

// UX-E13-L1, contrat : les données générées par le serveur (`modification-fixtures.ts`) sont lues par les types du front et chaque code qu'elles
// portent a son texte dans `locales/fr` (aucun texte en dur côté front).

const signaux = [budgetEnAttente, plafondEnAttente, prioriteEnAttente, partielle, conflit, expiree, lot].flatMap((p) => [...(p.modification?.alertes ?? []), ...(p.modification?.infos ?? [])])
const bilans = [partielle, prioriteExecutee].flatMap((p) => p.modification?.bilan ?? [])
const textes = chat.modification as unknown as { signal: Record<string, string>; bilan: Record<string, string>; etat: Record<string, string> }

describe('fixtures de la saisie par l\'assistant', () => {
  it('portent la modification, le jeton seulement en attente, et un bloc résultat dans la conversation', () => {
    expect(prioriteEnAttente.modification?.lignes[0]).toMatchObject({ champ: 'priorite', avant: { genre: 'code', code: 'p2' }, apres: { genre: 'code', code: 'p1' } })
    expect(prioriteEnAttente.jeton).not.toBeNull()
    expect(prioriteExecutee.jeton).toBeNull()
    expect(partielle.modification?.bilan.map((b) => b.statut)).toEqual(['appliquee', 'echec', 'non_tentee'])
    expect(conflit.erreur?.code).toBe('conflit_modification')
    expect(conversationAvecResultat.messages.at(-1)).toMatchObject({ role: 'assistant', blocs: [{ type: 'resultat', proposition: 'PRO-2' }] })
    expect(historiqueAssistant.note).toMatchObject({ canal: 'assistant', saisie: 'CNV-0123456789ab.PRO-2' })
  })
})

describe('textes de la saisie par l\'assistant', () => {
  it('chaque code de signal, de bilan et d\'état a son texte', () => {
    for (const s of signaux) expect(textes.signal[s.code], s.code).toBeTruthy()
    for (const b of bilans) expect(textes.bilan[b.statut], b.statut).toBeTruthy()
    for (const p of [prioriteEnAttente, prioriteExecutee, partielle, conflit, expiree]) expect(textes.etat[p.statut], p.statut).toBeTruthy()
    expect(chat.erreur.conflit_modification).toBeTruthy()
  })
  it('chaque champ du catalogue de saisie a son libellé (`chat.champ` ou `fiche.champ`)', () => {
    const connus = new Set([...Object.keys(chat.champ), ...Object.keys(fiche.champ)])
    for (const [type, champs] of Object.entries(CHAMPS_SAISIE)) for (const c of champs) expect(connus.has(c), `${type}.${c}`).toBe(true)
  })
  it('l\'historique sait dire « via l\'assistant »', () => {
    expect(historique.canal.assistant).toBe('via l\'assistant')
    expect(historique.saisie_de).toContain('{auteur}')
  })
})
