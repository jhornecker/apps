<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import type { PorteApi } from '~/utils/validation'

/**
 * « Proposer la décision ▾ » d'une porte : un seul bouton qui ouvre la liste des issues (ou « À fixer par l'instance »). Chaque issue porte
 * le geste annoncé par le serveur : une porte B à franchir sans valeur déclarée (UX-E08-F02, RG-VPB-06) rend l'issue désactivée avec sa raison.
 * Aucune règle ici.
 */
const props = defineProps<{ porte: PorteApi; occupe: boolean }>()
const emit = defineEmits<{ proposer: [porte: string, issue: string | null] }>()
const { t } = useI18n()
const ouvert = ref(false)
const choisir = (issue: string | null): void => {
  ouvert.value = false
  emit('proposer', props.porte.code, issue)
}
</script>

<template>
  <div class="proposer">
    <BoutonGeste
      v-if="!porte.proposer.permis"
      :geste="porte.proposer"
      :libelle="t('validation.porte.proposer')"
      :occupe="occupe"
    />
    <template v-else>
      <button
        type="button"
        class="bouton"
        aria-haspopup="menu"
        :aria-expanded="ouvert"
        :disabled="occupe"
        @click="ouvert = !ouvert"
      >
        {{ t('validation.onglet.proposer_decision') }}
      </button>
      <ul
        v-if="ouvert"
        class="menu"
        role="menu"
      >
        <li role="none">
          <button
            type="button"
            role="menuitem"
            @click="choisir(null)"
          >
            {{ t('validation.porte.issue_aucune') }}
          </button>
        </li>
        <li
          v-for="i in porte.issuesProposables"
          :key="i.issue"
          role="none"
        >
          <button
            type="button"
            role="menuitem"
            :aria-disabled="!i.geste.permis"
            :data-raison="i.geste.permis ? undefined : (i.geste.raison ?? 'role')"
            @click="i.geste.permis && choisir(i.issue)"
          >
            {{ t(`validation.porte.issue.${i.issue}`) }}
            <small v-if="!i.geste.permis">{{ t(`notation.geste.raison.${i.geste.raison ?? 'role'}`) }}</small>
          </button>
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.proposer { position: relative; display: inline-block; }
.menu { position: absolute; z-index: 5; top: 100%; left: 0; margin: 0.25rem 0 0; padding: 0.25rem; list-style: none; min-width: 12rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); box-shadow: 0 4px 14px rgb(0 0 0 / 12%); }
.menu button { display: block; width: 100%; text-align: left; font: inherit; padding: 0.35rem 0.6rem; border: 0; background: transparent; color: var(--texte); cursor: pointer; border-radius: var(--rayon-petit); }
.menu button:hover:not(:disabled) { background: var(--surface-douce); }
.menu button[aria-disabled='true'] { opacity: 0.55; cursor: not-allowed; }
.menu small { display: block; color: var(--texte-secondaire); }
</style>
