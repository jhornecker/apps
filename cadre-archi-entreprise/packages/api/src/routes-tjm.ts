import type { FastifyInstance } from 'fastify'
import { EntreeDefinirTjmEquipe, EntreeDefinirTjmGlobal, EntreeDefinirTjmPortefeuille, EntreeValoriserCharge, LectureTjm, SortieValorisation } from '@cadre/application'
import { ExerciceId, JoursValorises, NatureTjm, ok, SurchargeTjm, TjmGlobal } from '@cadre/domaine'
import { z } from 'zod'
import { commande, lecture } from './routes-aide.ts'
import type { DepsRoutes } from './routes-aide.ts'
import { optionnel, sortieObjet } from './routes-communs.ts'

// TJM interne et externe du Paramétrage (UX-E34, LLD `docs/lld/tjm-parametrage.md` § 7). Chemins hors `/settings/` : la valorisation doit rester visible des tools.

/** « TJM externe du portefeuille Finance » : l'origine d'une valorisation en français, composée ici (comme `etatLibelle` des agrégats). */
export const origineLibelle = (v: Pick<SortieValorisation, 'nature' | 'tjm' | 'origineNom'>): string => {
  const base = `TJM ${v.nature}`
  if (v.tjm.origine === 'global') return `${base} global`
  const nom = v.origineNom ?? ''
  return v.tjm.origine === 'portefeuille' ? `${base} du portefeuille ${nom}` : `${base} de l'équipe ${nom}`
}

const SortieValorisationApi = SortieValorisation.extend({ origineLibelle: z.string() })

export const enregistrerRoutesTjm = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const strict = z.strictObject
  lecture(serveur, deps, '/daily-rates', z.object({}), LectureTjm, (c) => c.lireTjm())
  // `jours` arrive en texte dans la requête : converti puis validé par le schéma du domaine (> 0, 100 000 au plus, deux décimales).
  lecture(serveur, deps, '/daily-rates/valuation', strict({
    jours: z.coerce.number().pipe(JoursValorises), nature: NatureTjm, portefeuille: optionnel(EntreeValoriserCharge.shape.portefeuille.unwrap()), equipe: optionnel(EntreeValoriserCharge.shape.equipe.unwrap()),
  }), SortieValorisationApi, async (c, e) => {
    const r = await c.valoriserCharge(e)
    if (!r.ok) return r
    return ok({ ...r.valeur, origineLibelle: origineLibelle(r.valeur) })
  })
  commande(serveur, deps, 'definirTjmGlobal', EntreeDefinirTjmGlobal, TjmGlobal, (c, e) => c.definirTjmGlobal(e))
  commande(serveur, deps, 'definirTjmPortefeuille', EntreeDefinirTjmPortefeuille, SurchargeTjm, (c, e) => c.definirTjmPortefeuille(e))
  commande(serveur, deps, 'definirTjmEquipe', EntreeDefinirTjmEquipe, SurchargeTjm, (c, e) => c.definirTjmEquipe(e))
  // Geste : l'exercice ouvert que la conversion a figé hérite du Paramétrage courant.
  commande(serveur, deps, 'heriterTjmExercice', strict({ id: ExerciceId, empreinte: optionnel(z.string().min(1).max(64)) }), sortieObjet, (c, e) => c.heriterTjmExercice(e))
}

