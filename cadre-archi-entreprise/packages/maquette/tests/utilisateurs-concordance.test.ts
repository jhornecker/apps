import { describe, expect, it } from 'vitest'
// Même principe que `concordance.test.ts` : le même scénario sur le faux serveur et sur le vrai (Fastify), avec le même annuaire fictif en mémoire.
import { creerServeur } from '../../api/src/index.ts'
import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire,
  ParametragePortefeuillesMemoire, RenduFactice, StockageDocumentsMemoire, ZonePreparationMemoire, type Utilisateur,
} from '../../application/src/index.ts'
import { LecteurDocumentsFichiers } from '../../adaptateurs/documents/src/index.ts'
import { EcrivainXlsx, FabriqueGabaritsXlsx, LecteurXlsx } from '../../adaptateurs/xlsx/src/index.ts'
import { creerAnnuaireMaquette, NOM_CLIENT_MAQUETTE } from '../src/donnees-utilisateurs.ts'
import { creerFauxServeur } from '../src/serveur.ts'

type Reponse = { statut: number; corps: unknown }
type Methode = 'GET' | 'POST' | 'PATCH' | 'DELETE'
type Joueur = (methode: Methode, chemin: string, corps?: unknown, role?: 'architecte' | 'lecteur') => Promise<Reponse>

const JETONS: Record<'architecte' | 'lecteur', Utilisateur & { jeton: string }> = {
  architecte: { jeton: 'arch', id: 'a.durand', roles: ['architecte'] },
  lecteur: { jeton: 'lec', id: 'k.leroy', roles: ['lecteur'] },
}

const faux = (): Joueur => {
  const s = creerFauxServeur()
  return async (methode, chemin, corps, role = 'architecte') => {
    s.definirRole(role)
    try {
      return { statut: 200, corps: await s.fetcher(`/api${chemin}`, { method: methode, ...(corps === undefined ? {} : { body: corps }) }) }
    } catch (e) {
      const { statusCode, data } = e as { statusCode: number; data: unknown }
      return { statut: statusCode, corps: data }
    } finally {
      s.definirRole('architecte')
    }
  }
}

/** Le faux serveur ne rend pas le statut d'un succès (201, 204) : tout succès vaut 200 des deux côtés. */
const vrai = async (): Promise<Joueur> => {
  const horloge = new HorlogeFixe('2026-11-29T10:00:00.000Z')
  const serveur = await creerServeur({
    authentifier: async (jeton) => Object.values(JETONS).find((u) => u.jeton === jeton),
    personnes: { annuaire: creerAnnuaireMaquette(), nomClient: NOM_CLIENT_MAQUETTE },
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(),
      tailleMaxDocument: 1024, preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), ecrivain: new EcrivainXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles: new ParametragePortefeuillesMemoire({ portefeuilles: [], origines: [] }), extensions: ['architecture'],
    },
  })
  return async (methode, chemin, corps, role = 'architecte') => {
    const r = await serveur.inject({ method: methode, url: chemin, headers: { authorization: `Bearer ${JETONS[role].jeton}` }, ...(corps === undefined ? {} : { payload: corps as object }) })
    return { statut: r.statusCode < 300 ? 200 : r.statusCode, corps: r.body === '' ? undefined : r.json() }
  }
}

/** Lecture, invitation, refus de domaine, changement de rôle, refus pour soi-même, retrait, inconnu, lecteur refusé, relecture. */
const scenario = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
  const r: Record<string, Reponse> = {}
  r['acces'] = await jouer('GET', '/parametrage/personnes/acces')
  r['acces_lecteur'] = await jouer('GET', '/parametrage/personnes/acces', undefined, 'lecteur')
  r['lire'] = await jouer('GET', '/parametrage/personnes')
  r['inviter'] = await jouer('POST', '/parametrage/personnes', { adresse: 'Jean.Dupont@it.bricodemo.exemple', nom: 'Jean Dupont', role: 'lecteur' })
  r['inviter_hors_domaine'] = await jouer('POST', '/parametrage/personnes', { adresse: 'jean@gmail.com', nom: 'Jean', role: 'lecteur' })
  r['inviter_doublon'] = await jouer('POST', '/parametrage/personnes', { adresse: 'hugo.lambert@bricodemo.exemple', nom: 'Hugo', role: 'lecteur' })
  r['inviter_invalide'] = await jouer('POST', '/parametrage/personnes', { adresse: 'a@bricodemo.exemple', nom: 'A', role: 'root' })
  r['changer_role'] = await jouer('PATCH', '/parametrage/personnes/u-hugo', { role: 'architecte' })
  r['changer_son_role'] = await jouer('PATCH', '/parametrage/personnes/a.durand', { role: 'lecteur' })
  r['retirer_soi'] = await jouer('DELETE', '/parametrage/personnes/a.durand')
  r['retirer'] = await jouer('DELETE', '/parametrage/personnes/u-paul')
  r['retirer_inconnu'] = await jouer('DELETE', '/parametrage/personnes/inconnu')
  r['lecteur_refuse_lire'] = await jouer('GET', '/parametrage/personnes', undefined, 'lecteur')
  r['lecteur_refuse_inviter'] = await jouer('POST', '/parametrage/personnes', { adresse: 'x@bricodemo.exemple', nom: 'X', role: 'lecteur' }, 'lecteur')
  r['relire'] = await jouer('GET', '/parametrage/personnes')
  return r
}

describe('concordance faux serveur / vrai serveur : Paramétrage > Utilisateurs', () => {
  it('rejoue le même scénario avec les mêmes réponses', async () => {
    // `maintenant` : l'horloge de la maquette avance avec le temps réel, celle du vrai serveur de test est fixe ; tout le reste doit être identique.
    const sansHeure = (rs: Record<string, Reponse>): Record<string, Reponse> =>
      JSON.parse(JSON.stringify(rs, (c, x: unknown) => (c === 'maintenant' ? '-' : x))) as Record<string, Reponse>
    const [f, v] = [sansHeure(await scenario(faux())), sansHeure(await scenario(await vrai()))]
    expect(f).toEqual(v)
    expect(f['inviter']?.statut).toBe(200)
    expect(f['inviter_hors_domaine']?.corps).toMatchObject({ erreur: { code: 'personne_refusee', raison: 'domaine_non_autorise' } })
    expect(f['acces_lecteur']?.corps).toEqual({ ouvert: false })
    expect(f['lire']?.corps).toMatchObject({ client: 'Brico Démo', moi: 'a.durand', domaines: ['bricodemo.exemple', 'it.bricodemo.exemple'] })
  })
})
