<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import ChampsTjm from './ChampsTjm.vue'
import { useTjmSimule } from '~/composables/useTjmSimule'

/** Paramétrage › Général : TJM moyen interne et externe du client (valeur globale), avec liens directs vers les surcharges (UX-E34-F01, simulé). */
const { t } = useI18n()
const tjm = useTjmSimule()
const interne = ref(String(tjm.etat.global.interne))
const externe = ref(String(tjm.etat.global.externe))
const message = ref('')
const valide = (v: string): boolean => /^\d{1,5}$/.test(v.trim())
const enregistrer = (): void => {
  if (!valide(interne.value) || !valide(externe.value)) { message.value = t('tjm.erreur'); return }
  tjm.definirGlobal('interne', Number(interne.value))
  tjm.definirGlobal('externe', Number(externe.value))
  message.value = t('tjm.enregistre')
}
</script>

<template>
  <Carte :titre="t('tjm.global.titre')">
    <p class="aide">
      {{ t('tjm.global.aide') }}
    </p>
    <ChampsTjm
      v-model:interne="interne"
      v-model:externe="externe"
      id-prefixe="tjm-global"
    />
    <p class="aide liens">
      {{ t('tjm.global.surcharges') }}
      <NuxtLink
        to="/portefeuilles"
        data-testid="lien-portefeuilles"
      >
        {{ t('tjm.global.nb_portefeuilles', { n: tjm.nbPortefeuilles() }) }}
      </NuxtLink>
      ·
      <NuxtLink
        :to="{ path: '/parametrage', query: { onglet: 'equipes' } }"
        data-testid="lien-equipes"
      >
        {{ t('tjm.global.nb_equipes', { n: tjm.nbEquipes() }) }}
      </NuxtLink>
    </p>
    <p class="aide">
      {{ t('tjm.priorite') }}
    </p>
    <button
      type="button"
      class="enregistrer"
      data-testid="tjm-enregistrer"
      @click="enregistrer"
    >
      {{ t('tjm.enregistrer') }}
    </button>
    <span
      v-if="message !== ''"
      class="aide"
      role="status"
    > {{ message }}</span>
  </Carte>
</template>

<style scoped>
.aide { margin: 0.75rem 0; color: var(--texte-secondaire); font-size: 0.85rem; }
.enregistrer { font: inherit; padding: 0.4rem 0.9rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure-controle); background: var(--surface); color: var(--texte); cursor: pointer; }
</style>
