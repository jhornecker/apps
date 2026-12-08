/**
 * Calibrage des usages `remplir_source` et `valeur_qualification` (UX-E13-L3, LLD § 12 ; conventions/ia.md) : confronte le modèle configuré (niveau
 * `analyse`) au jeu fictif `CALIBRAGE_SOURCE` et dit, par cas, les valeurs attendues trouvées, manquées ou différentes. **Hors CI** (coût) : à lancer à
 * chaque changement de prompt ou de modèle.
 *
 * Usage : `pnpm --filter @cadre/api calibrer:source` (fournisseur et clé lus comme par l'API, depuis l'environnement ou `.env`).
 * Jeu privé facultatif : `CADRE_CALIBRAGE_PRIVE=<répertoire>` (hors dépôt, jamais commité) ; chaque `*.json` y est un cas au format de `CasCalibrageSource`.
 * Pour un cas privé, **seuls des nombres** sont affichés (jamais un extrait, une valeur ni le nom d'un fichier). Rien n'est écrit sur disque.
 */
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { creerAssistant } from '@cadre/adaptateur-assistant'
import { ConfigurationComposee, ConfigurationEnv } from '@cadre/adaptateur-configuration'
import {
  CALIBRAGE_SOURCE, calibrerCasSource, DepotObjetsMemoire, HorlogeFixe, IdentiteMemoire, IndexMemoire, JournalAccesMemoire, JournalIaMemoire,
  type CasCalibrageSource,
} from '@cadre/application'

const lirePrives = async (dossier: string): Promise<readonly CasCalibrageSource[]> => {
  const cas: CasCalibrageSource[] = []
  for (const nom of (await readdir(dossier)).filter((n) => n.endsWith('.json')).toSorted()) {
    const brut: unknown = JSON.parse(await readFile(join(dossier, nom), 'utf8'))
    if (typeof brut !== 'object' || brut === null || !('id' in brut) || !('source' in brut) || !('initiative' in brut)) throw new Error('Cas privé invalide : id, initiative et source requis.')
    cas.push(brut as CasCalibrageSource)
  }
  return cas
}

const principal = async (): Promise<number> => {
  const assistant = await creerAssistant(new ConfigurationComposee([new ConfigurationEnv(process.env)]))
  if (!assistant.actif) {
    console.error('Assistant inactif : configurez un fournisseur (CADRE_ASSISTANT_*) avant le calibrage.')
    return 2
  }
  const dossierPrive = process.env['CADRE_CALIBRAGE_PRIVE']
  const prives = dossierPrive === undefined || dossierPrive === '' ? [] : await lirePrives(dossierPrive)
  const horloge = new HorlogeFixe()
  const traces = new JournalIaMemoire()
  const deps = { depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), identite: IdentiteMemoire.avecRoles('a.durand', 'architecte'), assistant, traces }
  const utilisateur = { id: 'a.durand', roles: ['architecte'] as const }
  let ecarts = 0
  for (const cas of CALIBRAGE_SOURCE) {
    const r = await calibrerCasSource(deps as never, utilisateur as never, cas)
    console.log(`${cas.id} : ${String(r.retenues.length)} retenue(s), ${String(r.ecartees.length)} écartée(s), ${String(r.contradictions.length)} contradiction(s)`)
    for (const e of r.ecarts) console.log(`  ${e}`)
    ecarts += r.ecarts.length
  }
  let numero = 0
  for (const cas of prives) {
    numero += 1
    const r = await calibrerCasSource(deps as never, utilisateur as never, cas)
    console.log(`privé ${String(numero)} : ${String(r.retenues.length)} retenue(s), ${String(r.ecartees.length)} écartée(s), ${String(r.contradictions.length)} contradiction(s), ${String(r.ecarts.length)} écart(s)`)
    ecarts += r.ecarts.length
  }
  for (const t of traces.traces) console.log(`trace ${t.usage} : ${t.modele ?? '?'} v${t.versionPrompt ?? '?'}, ${String(t.dureeMs)} ms, ${String(t.jetonsEntree)}+${String(t.jetonsSortie)} jetons, ${t.statut}`)
  return ecarts === 0 ? 0 : 1
}

process.exitCode = await principal()
