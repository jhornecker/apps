// Pour `pnpm dev` seulement : enregistre le chargeur qui rend un `.md` importé comme une chaîne (comme `esbuild --loader:.md=text`
// dans le build de production). Les prompts de l'assistant sont des fichiers `.md` importés comme texte.
import { register } from 'node:module'

register('./md-texte-hooks.mjs', import.meta.url)
