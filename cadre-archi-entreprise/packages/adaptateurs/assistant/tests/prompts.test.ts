import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { chargerPrompt, instructionsServeurMcp, reglesCadre } from '../src/prompts.ts'

// UX-E34 (T4) : la consigne « valoriser une charge » suit les règles Cadre ; la version tracée est composée ; les conversation*.md ne changent pas.

const DOSSIER = join(import.meta.dirname, '..', 'prompts', 'fr')
const lire = (nom: string): string => readFileSync(join(DOSSIER, nom), 'utf8')
const corps = (brut: string): string => brut.replace(/^---\n(?:.*\n)*?---\n/, '').trim()
const sha = (nom: string): string => createHash('sha256').update(lire(nom)).digest('hex')

describe('consigne cadre_valoriser_charge (UX-E34 F05)', () => {
  it('est chargée après les règles Cadre dans le prompt de conversation', () => {
    const t = chargerPrompt('fr', 'conversation').texte
    expect(t).toContain('## Valoriser une charge en jours et proposer un budget')
    expect(t.indexOf('# Règles Cadre')).toBeGreaterThan(-1)
    expect(t.indexOf('## Valoriser une charge')).toBeGreaterThan(t.indexOf('## Valeurs codées : dis le libellé'))
    expect(t.endsWith(corps(lire('cadre_valoriser_charge.md')))).toBe(true)
    expect(t).not.toContain('version: 1')
  })

  it('la version tracée est composée : version de la conversation + vc + version du fichier', () => {
    const version = (f: string): string => /^---\nversion: (\d+)\n/.exec(lire(f))?.[1] ?? ''
    expect(chargerPrompt('fr', 'conversation').version).toBe(`${version('conversation.md')}+vc${version('cadre_valoriser_charge.md')}`)
    expect(version('cadre_valoriser_charge.md')).toBe('1')
    // Les autres usages gardent leur version simple.
    expect(chargerPrompt('fr', 'qualification').version).toMatch(/^\d+$/)
  })

  it('dit d\'appeler l\'outil, de ne jamais calculer, d\'annoncer l\'origine, d\'orienter vers Paramétrage et de ne proposer le budget que par proposer_modification', () => {
    const t = corps(lire('cadre_valoriser_charge.md'))
    for (const m of ['valoriser_charge', 'Ne calcule jamais toi-même', 'origine du TJM', 'tjm_non_renseigne', 'Paramétrage', 'proposition', 'proposer_modification', '« oui » de l\'utilisateur', 'le code écrit, jamais toi']) expect(t).toContain(m)
  })

  it('les règles servies au serveur MCP portent aussi la consigne, avant les instructions du client', () => {
    expect(reglesCadre().endsWith(corps(lire('cadre_valoriser_charge.md')))).toBe(true)
    const t = instructionsServeurMcp('Socle lecture seule', 'V360 = CRM')
    expect(t.indexOf('## Valoriser une charge')).toBeGreaterThan(t.indexOf('# Règles Cadre'))
    expect(t.indexOf('## Valoriser une charge')).toBeLessThan(t.indexOf('V360 = CRM'))
  })

  it('les fichiers conversation*.md sont inchangés (empreintes figées)', () => {
    expect({ conversation: sha('conversation.md'), conversation_cadre: sha('conversation_cadre.md') }).toEqual({ conversation: '45d8c1bc9248d6eea4f648bd24939741f72788a91a77d44e1689e567eff15cf0', conversation_cadre: '6052f3bd89c9a3b5014194dab334ba3cd03d0f19b67016fc0a4623347400b14b' })
  })
})
