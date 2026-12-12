import { spawn } from 'node:child_process'

/** Résultat d'une commande externe. `sortie` peut contenir des secrets (ex. `sops -d`) : ne jamais la journaliser. */
export type ResultatCommande = { readonly code: number; readonly sortie: string; readonly erreur: string }

export type OptionsCommande = {
  readonly cwd?: string
  /** Contenu écrit sur l'entrée standard (jamais en argument : visible dans `ps`). */
  readonly entree?: string
}

/** Seul point d'appel aux binaires externes (`docker`, `sops`) : injectable, donc aucun appel réel dans les tests. */
export type Executeur = (commande: string, args: readonly string[], options?: OptionsCommande) => Promise<ResultatCommande>

/** Exécuteur réel : pas de shell, arguments passés tels quels. */
export const executeurReel: Executeur = (commande, args, options = {}) =>
  new Promise((resoudre) => {
    const enfant = spawn(commande, [...args], { cwd: options.cwd, stdio: ['pipe', 'pipe', 'pipe'] })
    const sortie: Buffer[] = []
    const erreur: Buffer[] = []
    enfant.stdout.on('data', (b: Buffer) => sortie.push(b))
    enfant.stderr.on('data', (b: Buffer) => erreur.push(b))
    enfant.on('error', (e: NodeJS.ErrnoException) => {
      resoudre({ code: 127, sortie: '', erreur: e.code === 'ENOENT' ? `commande introuvable : ${commande}` : `échec de lancement de ${commande}` })
    })
    enfant.on('close', (code) => {
      resoudre({ code: code ?? 1, sortie: Buffer.concat(sortie).toString('utf8'), erreur: Buffer.concat(erreur).toString('utf8') })
    })
    enfant.stdin.on('error', () => undefined)
    enfant.stdin.end(options.entree ?? '')
  })
