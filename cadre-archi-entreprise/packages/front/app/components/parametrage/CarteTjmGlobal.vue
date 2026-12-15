<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import ChampsTjm from './ChampsTjm.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useLectureTjm } from '~/composables/useLectureTjm'
import { tjmDeSaisie, texteTjm } from '~/utils/tjm'

/**
 * Paramétrage › Général : TJM moyen interne et externe du client (valeur globale), avec liens directs vers les surcharges (UX-E34-F01). Les valeurs et
 * le nombre de surcharges viennent du serveur (`GET /daily-rates`) ; la saisie n'est offerte que si le serveur annonce le droit (`modifiable`).
 */
const { t } = useI18n()
const { api, lecture, erreur: erreurLecture, charger } = useLectureTjm()
const { envoi, erreur, executer } = useEnvoi()
const interne = ref('')
const externe = ref('')
const message = ref('')
const modifiable = computed(() => lecture.value?.modifiable === true)
const remplir = (): void => {
  interne.value = texteTjm(lecture.value?.global.interne)
  externe.value = texteTjm(lecture.value?.global.externe)
}
watch(lecture, remplir)
onMounted(charger)

const enregistrer = async (): Promise<void> => {
  message.value = ''
  erreur.value = ''
  const i = tjmDeSaisie(interne.value)
  const e = tjmDeSaisie(externe.value)
  // Le TJM interne est requis ; l'externe peut rester non saisi, mais une valeur saisie ne s'efface pas (le serveur n'a pas de « sans valeur » global).
  if (i === undefined || i === null || e === undefined || (e === null && lecture.value?.global.externe != null)) {
    erreur.value = t('tjm.erreur')
    return
  }
  const fait = await executer(async () => {
    await api.definirTjmGlobal({ interne: i, ...(e === null ? {} : { externe: e }) })
    await charger()
  })
  if (fait) message.value = t('tjm.enregistre')
}
</script>

<template>
  <Carte :titre="t('tjm.global.titre')">
    <p class="aide">
      {{ t('tjm.global.aide') }}
    </p>
    <MessageErreur :message="erreurLecture ? t('tjm.erreur_lecture') : ''" />
    <ChampsTjm
      v-model:interne="interne"
      v-model:externe="externe"
      :lecture-seule="!modifiable"
      id-prefixe="tjm-global"
    />
    <p class="aide liens">
      {{ t('tjm.global.surcharges') }}
      <NuxtLink
        to="/portefeuilles"
        data-testid="lien-portefeuilles"
      >
        {{ t('tjm.global.nb_portefeuilles', { n: lecture?.surcharges.portefeuilles ?? 0 }) }}
      </NuxtLink>
      ·
      <NuxtLink
        :to="{ path: '/parametrage', query: { onglet: 'equipes' } }"
        data-testid="lien-equipes"
      >
        {{ t('tjm.global.nb_equipes', { n: lecture?.surcharges.equipes ?? 0 }) }}
      </NuxtLink>
    </p>
    <p class="aide">
      {{ t('tjm.priorite') }}
    </p>
    <button
      v-if="modifiable"
      type="button"
      class="enregistrer"
      data-testid="tjm-enregistrer"
      :disabled="envoi"
      @click="enregistrer"
    >
      {{ t('tjm.enregistrer') }}
    </button>
    <span
      v-if="message !== ''"
      class="aide"
      role="status"
    > {{ message }}</span>
    <MessageErreur :message="erreur" />
  </Carte>
</template>

<style scoped>
.aide { margin: 0.75rem 0; color: var(--texte-secondaire); font-size: 0.85rem; }
.enregistrer { font: inherit; padding: 0.4rem 0.9rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure-controle); background: var(--surface); color: var(--texte); cursor: pointer; }
</style>
