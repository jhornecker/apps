/* eslint-disable @typescript-eslint/no-require-imports */
// Rend chaque page autonome : les feuilles `css/commun-N.css` sont recopiées en ligne (<style>), pour qu'un zip s'ouvre partout
// (visionneuse, mail, téléphone) sans dépendre de fichiers voisins. Usage : node autonome.cjs <dossier-de-sortie>
const fs = require('node:fs')
const path = require('node:path')

const source = path.join(__dirname, 'pages')
const sortie = path.resolve(process.argv[2] ?? path.join(__dirname, 'autonome'))
fs.mkdirSync(path.join(sortie, 'pages'), { recursive: true })
const css = new Map()
const feuille = (nom) => {
  if (!css.has(nom)) css.set(nom, fs.readFileSync(path.join(source, nom), 'utf8'))
  return css.get(nom)
}
for (const f of fs.readdirSync(source).filter((n) => n.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(source, f), 'utf8').replace(/<link rel="stylesheet" href="(css\/[^"]+\.css)">/g, (_m, nom) => `<style>${feuille(nom)}</style>`)
  fs.writeFileSync(path.join(sortie, 'pages', f), html)
}
fs.copyFileSync(path.join(__dirname, 'index.html'), path.join(sortie, 'index.html'))
console.log('pages autonomes écrites dans', sortie)
