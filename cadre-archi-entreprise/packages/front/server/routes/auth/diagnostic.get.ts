export default defineEventHandler(async (event) => repondre(event, await useBff().diagnostic(versRequeteBff(event))))
