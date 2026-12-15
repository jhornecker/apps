<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useApiInstances } from '~/api/instances'
import { urlDossierPresente } from '~/api/revues'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import type { Geste } from '~/utils/notation'

/**
 * « Télécharger le dossier de choix » : suit le geste `telechargerDossier` de la revue (permis dès que la décision a un dossier présenté, porte tranchée comprise). Permis, c'est un lien
 * `download` servi par le BFF (le serveur répond en pièce jointe, jamais en ligne) ; si le dossier présenté est un lien https (document `lien`), c'est ce lien qui s'ouvre, dans un autre
 * onglet. Refusé, le bouton reste affiché, grisé, avec sa raison.
 */
const props = defineProps<{ geste: Geste & { decision: string | null }; libelle: string; principal?: boolean; occupe?: boolean }>()
const api = useApiInstances()
const externe = ref<string | null>(null)
/** Le document `lien` se lit sur le geste de la décision ; sans lecture, le lien de téléchargement du BFF reste le repli. */
const lire = async (): Promise<void> => {
  externe.value = null
  if (!props.geste.permis || props.geste.decision === null) return
  try {
    const d = (await api.lireGesteDecision({ id: props.geste.decision })).document
    externe.value = d?.nature === 'lien' && /^https:\/\//i.test(d.url) ? d.url : null
  } catch {
    externe.value = null
  }
}
onMounted(lire)
watch(() => props.geste.decision, lire)
const lienFichier = computed(() => (props.geste.decision === null ? '' : urlDossierPresente({ decision: props.geste.decision })))
</script>

<template>
  <a
    v-if="geste.permis && externe !== null"
    class="bouton"
    :class="{ principal }"
    :href="externe"
    target="_blank"
    rel="noopener noreferrer"
    data-testid="telecharger-dossier"
  >{{ libelle }}</a>
  <a
    v-else-if="geste.permis && geste.decision !== null"
    class="bouton"
    :class="{ principal }"
    :href="lienFichier"
    download
    data-testid="telecharger-dossier"
  >{{ libelle }}</a>
  <BoutonGeste
    v-else
    :geste="geste"
    :libelle="libelle"
    :occupe="occupe === true"
  />
</template>

<style scoped>
a.bouton { text-decoration: none; display: inline-block; }
</style>
