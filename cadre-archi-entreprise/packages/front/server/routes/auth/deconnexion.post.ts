export default defineEventHandler(async (event) => repondre(event, await useBff().deconnexion(versRequeteBff(event))))
