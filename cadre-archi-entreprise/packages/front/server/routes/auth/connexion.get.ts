export default defineEventHandler(async (event) => repondre(event, await useBff().connexion(versRequeteBff(event))))
