// Temporaire (non commité) : API de démonstration sur les seeds, identité fixe, pour capturer les écrans.
import { cp, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DepotFichiers, ParametragePortefeuillesFichiers, StockageDocumentsFichiers, ZonePreparationFichiers } from '@cadre/adaptateur-fichiers'
import { IndexSqlite } from '@cadre/adaptateur-sqlite'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { HorlogeFixe, JournalAccesMemoire, JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, RenduFactice } from '@cadre/application'
import { TYPES_OBJET, type Objet } from '@cadre/domaine'
import { creerServeur } from '../src/index.ts'

const racine = await mkdtemp(join(tmpdir(), 'cadre-site-'))
await cp(new URL('../../../seeds/referentiel', import.meta.url).pathname, racine, { recursive: true })
const horloge = new HorlogeFixe('2026-11-29T10:00:00.000Z')
const depot = new DepotFichiers(racine, horloge)
const index = new IndexSqlite({ base: ':memory:' })
const objets: Objet[] = []
for (const type of TYPES_OBJET) objets.push(...(await depot.lister(type)))
await index.reconstruire(objets)
const serveur = await creerServeur({
  authentifier: async () => ({ id: 'a.durand', roles: ['architecte', 'decideur', 'porteur'] }),
  application: {
    depot, index, horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsFichiers(racine),
    preparation: new ZonePreparationFichiers(join(racine, '..', 'prep-site')), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
    rendu: new RenduFactice(), notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(),
    envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple', langue: 'fr' },
    portefeuilles: new ParametragePortefeuillesFichiers(racine),
  },
})
await serveur.listen({ host: '127.0.0.1', port: 3999 })
console.log('API de démonstration prête sur 3999')
