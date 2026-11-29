import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

/** `import texte from './x.md'` → `export default "<contenu>"`. Lecture limitée aux fichiers `.md` du dépôt local de développement. */
export async function load(url, context, suivant) {
  if (url.startsWith('file:') && url.endsWith('.md')) {
    const contenu = await readFile(fileURLToPath(url), 'utf8')
    return { format: 'module', source: `export default ${JSON.stringify(contenu)}`, shortCircuit: true }
  }
  return suivant(url, context)
}
