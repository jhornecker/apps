import { fileURLToPath } from 'node:url'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const racine = fileURLToPath(new URL('../..', import.meta.url))
const eslint = new ESLint({ cwd: racine })

const regles = async (code: string, fichier: string): Promise<string[]> => {
  const [resultat] = await eslint.lintText(code, { filePath: `${racine}${fichier}` })
  return (resultat?.messages ?? []).map((m) => m.ruleId ?? 'syntaxe')
}

describe('règles de lint du projet', () => {
  it('refuse `any`', async () => {
    expect(await regles('export const f = (x: any): string => String(x)\n', 'packages/application/src/exemple.ts')).toContain(
      '@typescript-eslint/no-explicit-any',
    )
  })

  it('refuse @ts-ignore et l’assertion non nulle dans le domaine', async () => {
    const code = '// @ts-ignore\nexport const f = (x: string | undefined): string => x!\n'
    const trouvees = await regles(code, 'packages/domaine/src/exemple.ts')
    expect(trouvees).toContain('@typescript-eslint/ban-ts-comment')
    expect(trouvees).toContain('@typescript-eslint/no-non-null-assertion')
  })

  it('refuse un enum TypeScript', async () => {
    expect(await regles("export enum Statut { Propose = 'propose' }\n", 'packages/domaine/src/exemple.ts')).toContain('no-restricted-syntax')
  })

  it('signale un texte en dur dans un template du front', async () => {
    const vue = '<template>\n  <p>Initiatives en instruction</p>\n</template>\n'
    expect(await regles(vue, 'packages/front/components/Exemple.vue')).toContain('vue/no-bare-strings-in-template')
  })

  it('accepte un template qui passe par vue-i18n', async () => {
    const vue = "<script setup lang=\"ts\">\nimport { useI18n } from 'vue-i18n'\n\nconst { t } = useI18n()\n</script>\n\n<template>\n  <p>{{ t('navigation.initiatives') }}</p>\n</template>\n"
    expect(await regles(vue, 'packages/front/components/Exemple.vue')).toEqual([])
  })
})
