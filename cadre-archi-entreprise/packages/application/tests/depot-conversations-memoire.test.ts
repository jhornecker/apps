import { contratDepotConversations } from '../src/contrats/index.ts'
import { DepotConversationsMemoire } from '../src/index.ts'

contratDepotConversations('mémoire', async () => ({ depot: new DepotConversationsMemoire() }))
