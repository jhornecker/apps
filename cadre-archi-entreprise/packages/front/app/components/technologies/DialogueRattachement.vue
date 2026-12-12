<script setup lang="ts">
import { useApiTechnologies } from '~/api/technologies'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import RechercheProduit from '~/components/technologies/RechercheProduit.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { corpsRattacher, type ChoixProduit, type LigneRattachementApi } from '~/utils/technologies'

/** « Choisir… » (maquette b) : la recherche de produit pour une technologie du bloc ; `rattacherTechnologie`, le serveur valide. */
const props = defineProps<{ ligne: LigneRattachementApi }>()
const emit = defineEmits<{ ferme: []; rattachee: [choix: ChoixProduit] }>()
const { t } = useI18n()
const api = useApiTechnologies()
const { envoi, erreur, executer } = useEnvoi()
const choix = ref<ChoixProduit | null>(null)
const rattacher = async (): Promise<void> => {
  const c = choix.value
  if (c === null) return
  if (await executer(() => api.rattacherTechnologie(corpsRattacher(props.ligne.technologie, c)))) emit('rattachee', c)
}
</script>

<template>
  <Dialogue
    :titre="t('technologie.ecran.rattachement.dialogue.titre', { titre: ligne.titre })"
    soumettre
    @ferme="emit('ferme')"
    @soumet="rattacher"
  >
    <RechercheProduit
      :nom="ligne.titre"
      @choisi="(c) => (choix = c)"
    />
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('technologie.ecran.rattachement.dialogue.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi || choix === null"
      >
        {{ t('technologie.ecran.rattachement.dialogue.valider') }}
      </button>
    </template>
  </Dialogue>
</template>
