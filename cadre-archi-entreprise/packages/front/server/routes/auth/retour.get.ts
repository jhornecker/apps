export default defineEventHandler(async (event) => repondre(event, await useBff().retour(versRequeteBff(event))))
