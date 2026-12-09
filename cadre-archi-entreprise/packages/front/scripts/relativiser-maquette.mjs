// Après `nuxt generate` en mode maquette : Nuxt impose `baseURL: '/'` dans la page HTML ; on la rend relative pour qu'elle marche
// servie sur n'importe quel sous-chemin. Les chunks JS/CSS sont déjà relatifs (Vite `base: './'`).
import { readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const dossier = join(import.meta.dirname, '..', '.output-maquette', 'public')
for (const nom of ['index.html', '200.html', '404.html']) {
  const chemin = join(dossier, nom)
  if (!existsSync(chemin)) continue
  const html = readFileSync(chemin, 'utf8')
    .replaceAll(/(href|src)="\/(assets\/)/g, '$1="./$2')
    .replace('baseURL:"/"', 'baseURL:"./"')
    .replace('buildAssetsDir:"/assets/"', 'buildAssetsDir:"assets/"')
  writeFileSync(chemin, html)
}
// Une seule page : 200.html et 404.html (repli d'un serveur) font doublon avec index.html.
for (const nom of ['200.html', '404.html']) rmSync(join(dossier, nom), { force: true })
