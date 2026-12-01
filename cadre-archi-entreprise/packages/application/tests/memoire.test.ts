import { DepotDocumentsFigesMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire } from '../src/index.ts'
import { contratDepotDocumentsFiges, contratDepotObjets, contratIndex } from '../src/contrats/index.ts'

contratDepotObjets('mémoire', async () => {
  const horloge = new HorlogeFixe()
  return { depot: new DepotObjetsMemoire(horloge), horloge }
})

contratIndex('mémoire', async () => ({ index: new IndexMemoire() }))

contratDepotDocumentsFiges('mémoire', async () => ({ depot: new DepotDocumentsFigesMemoire() }))
