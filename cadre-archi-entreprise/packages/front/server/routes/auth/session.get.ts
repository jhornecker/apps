export default defineEventHandler(async (event) => repondre(event, await useBff().session(versRequeteBff(event))))
