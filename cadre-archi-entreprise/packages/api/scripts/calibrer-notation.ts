/**
 * Calibrage de l'usage `noter_application` (UX-E10-F12, LLD N12-14 ; conventions/ia.md) : confronte le modèle configuré au jeu de
 * calibrage fictif (`CALIBRAGE_NOTATION`) et dit, par application, les critères attendus trouvés, manqués ou différents. **Hors CI**
 * (coût) : à lancer à chaque changement de prompt ou de modèle.
 *
 * Usage : `pnpm --filter @cadre/api calibrer:notation` (fournisseur et clé lus comme par l'API, depuis l'environnement ou `.env`).
 * Rien n'est écrit sur disque : le référentiel est en mémoire.
 */
import { creerAssistant } from '@cadre/adaptateur-assistant'
import { ConfigurationComposee, ConfigurationEnv } from '@cadre/adaptateur-configuration'
import {
  CALIBRAGE_NOTATION, demanderPropositionsNotation, DepotObjetsMemoire, HorlogeFixe, IdentiteMemoire, IndexMemoire, JournalAccesMemoire, JournalIaMemoire,
} from '@cadre/application'
import { Objet, type Application } from '@cadre/domaine'

const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-20', modifiePar: 'a.durand' }

const principal = async (): Promise<number> => {
  const assistant = await creerAssistant(new ConfigurationComposee([new ConfigurationEnv(process.env)]))
  if (!assistant.actif) {
    console.error('Assistant inactif : configurez un fournisseur (CADRE_ASSISTANT_*) avant le calibrage.')
    return 2
  }
  const horloge = new HorlogeFixe()
  const depot = new DepotObjetsMemoire(horloge)
  const index = new IndexMemoire()
  for (const c of CALIBRAGE_NOTATION) {
    for (const o of [
      Objet.parse({ ...communs, ...c.application, type: 'application', statut: 'actuelle', criticite: 'moyenne' }),
      Objet.parse({ ...communs, ...c.initiative, type: 'initiative', statut: 'en_instruction', categorie: 'evolution', liens: [{ type: 'touche', cible: c.application.id, nature: 'modifie' }] }),
    ]) {
      await depot.ecrire(o, 'a.durand')
      await index.indexer(o)
    }
  }
  const traces = new JournalIaMemoire()
  const deps = { depot, index, horloge, journal: new JournalAccesMemoire(), identite: IdentiteMemoire.avecRoles('a.durand', 'architecte'), assistant, traces }
  const r = await demanderPropositionsNotation(deps)({ applications: CALIBRAGE_NOTATION.map((c) => c.application.id) })
  if (!r.ok) {
    console.error(`Échec : ${JSON.stringify(r.erreur)}`)
    return 1
  }
  let ecarts = 0
  for (const c of CALIBRAGE_NOTATION) {
    const lu = await depot.lire(c.application.id as Application['id'])
    const props = lu.ok && lu.valeur.type === 'application' ? lu.valeur.propositionsNotation?.propositions ?? [] : []
    const recu = new Map(props.map((p) => [p.critere as string, p.valeur]))
    const resultat = r.valeur.resultats.find((x) => x.application === c.application.id)
    console.log(`${c.application.id} (${resultat?.statut ?? '?'}, ${String(resultat?.ecartees ?? 0)} écartée(s))`)
    for (const [critere, attendu] of Object.entries(c.attendus)) {
      const v = recu.get(critere)
      const etat = v === attendu ? 'ok' : v === undefined ? 'manquant' : `différent (${String(v)})`
      if (etat !== 'ok') ecarts += 1
      console.log(`  ${critere} = ${String(attendu)} : ${etat}`)
    }
  }
  for (const t of traces.traces) console.log(`trace ${t.objet} : ${t.modele ?? '?'} v${t.versionPrompt ?? '?'}, ${String(t.dureeMs)} ms, ${String(t.jetonsEntree)}+${String(t.jetonsSortie)} jetons, ${t.statut}`)
  return ecarts === 0 ? 0 : 1
}

process.exitCode = await principal()
