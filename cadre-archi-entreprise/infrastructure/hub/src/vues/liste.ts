import { h, type Brut } from '../html.ts'
import { AVIS } from './fiche.ts'
import type { VueClient } from '../registre.ts'
import { ARTICLE_BRIQUE, CLASSE_POINT, formaterDate, formaterHeure, hoteDe, page, pastilleEtat, type Operateur } from './commun.ts'
import type { Etat } from '../spawner.ts'

export const FILTRES = ['tous', 'actif', 'arrete', 'en-erreur', 'en-attente'] as const
export type Filtre = (typeof FILTRES)[number]

export const filtreDe = (v: unknown): Filtre => (FILTRES as readonly string[]).includes(v as string) ? (v as Filtre) : 'tous'

const etatDe = (c: VueClient): Etat['etat'] => c.etat?.etat ?? 'en-attente'
const nomDe = (c: VueClient): string => c.d?.nom ?? c.code

const piloteLigne = (c: VueClient): Brut => {
  const d = c.d
  if (d === undefined) return h`<span class="sec">—</span>`
  const pilote = c.etat?.pilote ?? d.pilote ?? 'compose'
  if (pilote === 'compose') return h`VM compose`
  if (pilote === 'ecs') return h`AWS ECS<div class="sec petit">Fargate (${d.offre.mcp.actif ? '4' : '3'} services)</div>`
  const pods = d.kubernetes.topologie === 'groupee' ? '1 pod' : `${d.offre.mcp.actif ? '4' : '3'} pods`
  return h`Kubernetes<div class="sec petit">${d.kubernetes.topologie === 'groupee' ? 'groupée' : 'séparée'} (${pods})</div>`
}

const sante = (c: VueClient): Brut => {
  if (c.etat === undefined || c.etat.briques.length === 0) return h`<span class="sec">—</span>`
  return h`${c.etat.briques.map((b) => h`<span class="dot${CLASSE_POINT[b.etat]}"></span> ${b.nom}${b.etat === 'desactivee' ? h` <span class="sec petit">(désactivé)</span>` : ''} &nbsp;`)}`
}

/** Un bandeau par client en difficulté : brique qui ne répond plus, ou dernière demande échouée. */
const bandeaux = (clients: readonly VueClient[]): Brut[] => {
  const sortie: Brut[] = []
  for (const c of clients) {
    const e = c.etat
    if (e === undefined) continue
    const mortes = e.briques.filter((b) => b.etat === 'ne-repond-pas' || b.etat === 'inconnu')
    const lien = h`<a class="nom" href="/clients/${c.code}">${nomDe(c)}</a>`
    if (mortes.length > 0) {
      const depuis = mortes.map((b) => b.depuis).filter((x): x is string => x !== undefined).sort()[0]
      const quoi = mortes.length === 1 ? `${ARTICLE_BRIQUE[mortes[0]?.nom ?? 'api']} ne répond plus` : `${mortes.map((b) => b.nom).join(', ')} ne répondent plus`
      sortie.push(h`<div class="card bandeau-erreur"><b>${lien} : ${quoi}${depuis !== undefined ? ` depuis ${formaterHeure(depuis)}` : ''}.</b> <span class="sec">Ouvrez la fiche pour voir le journal et relancer.</span></div>`)
    } else if (e.derniere_erreur !== undefined) {
      sortie.push(h`<div class="card bandeau-erreur"><b>${lien} : la dernière demande a échoué.</b> <span class="sec">${e.derniere_erreur.message}</span></div>`)
    }
  }
  return sortie
}

export type ArgsListe = { readonly clients: readonly VueClient[]; readonly filtre: Filtre; readonly operateur: Operateur; readonly csrf: string; readonly dev: boolean; readonly demande?: string | undefined }

export const vueListe = (a: ArgsListe): Brut => {
  const nombre = (f: Filtre): number => (f === 'tous' ? a.clients.length : a.clients.filter((c) => etatDe(c) === f).length)
  const visibles = a.filtre === 'tous' ? a.clients : a.clients.filter((c) => etatDe(c) === a.filtre)
  const pastilles: [Filtre, string][] = [['tous', 'Tous'], ['actif', 'Actif'], ['arrete', 'Arrêté'], ['en-erreur', 'En erreur']]
  if (nombre('en-attente') > 0) pastilles.push(['en-attente', 'En attente'])
  const n = a.clients.length
  const avis = a.demande !== undefined && a.demande in AVIS ? h`<div class="card bandeau-info">${AVIS[a.demande] ?? ''}</div>` : ''
  const contenu = h`${avis}
<div class="entete"><div><h1>Clients</h1><div class="sec">${String(n)} ${n > 1 ? 'clients' : 'client'} sur ce hub. L'état est remonté par le spawner ; le hub n'a pas la main sur la machine.</div></div><a class="btn p" href="/clients/nouveau">+ Client</a></div>
<div class="filtres"><span class="sec">Filtrer par état :</span>${pastilles.map(([f, l]) => h`<a class="pill ${f === a.filtre ? 'sel' : 'ar filtre'}" href="${f === 'tous' ? '/' : `/?etat=${f}`}">${l} (${String(nombre(f))})</a>`)}</div>
<div class="card rogne"><table>
<tr><th>Client</th><th>URL</th><th>Version</th><th>Pilote</th><th>État</th><th>Santé des briques</th><th>Dernière sauvegarde</th></tr>
${visibles.length === 0 ? h`<tr><td colspan="7" class="vide">Aucun client${a.filtre === 'tous' ? '' : ' dans cet état'}.</td></tr>` : ''}
${visibles.map(
  (c) => h`<tr><td><a class="nom" href="/clients/${c.code}"><b>${nomDe(c)}</b></a><div class="mono sec">${c.code}</div></td><td class="mono">${c.d !== undefined ? hoteDe(c.d.url) : '—'}</td><td>${c.etat?.version_installee ?? c.d?.version ?? '—'}</td><td>${piloteLigne(c)}</td><td>${c.d === undefined ? h`<span class="pill ko">Fiche illisible</span>` : pastilleEtat(etatDe(c))}</td><td>${sante(c)}</td><td>${c.etat?.derniere_sauvegarde !== undefined ? formaterDate(c.etat.derniere_sauvegarde.quand) : h`<span class="sec">Aucune</span>`}</td></tr>`,
)}
</table></div>
${bandeaux(a.clients)}
<div class="legende">Pastille verte : la brique répond · rouge : elle ne répond pas · grise : arrêtée ou non activée. · <a href="/journal">Journal du hub</a></div>`
  return page({ titre: 'Clients', operateur: a.operateur, csrf: a.csrf, dev: a.dev, contenu })
}
