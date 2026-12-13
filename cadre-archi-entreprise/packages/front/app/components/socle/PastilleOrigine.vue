<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { teinteOrigine } from '~/utils/parametrage'

/**
 * Pastille d'origine d'une initiative : la couleur vient du rang de l'origine dans le paramétrage (variables `--origine-N` du
 * thème, jamais de couleur en dur), le libellé de vue-i18n (le code lui-même pour une origine non traduite ou inconnue).
 */
const props = defineProps<{ code: string; origines: readonly string[] }>()
const { t, te } = useI18n()
const libelle = computed(() => (te(`code.origine.${props.code}`) ? t(`code.origine.${props.code}`) : props.code))
const teinte = computed(() => teinteOrigine(props.origines, props.code))
</script>

<template>
  <span
    class="origine"
    :class="`origine--${teinte}`"
    :title="t('portefeuilles.origine_titre', { origine: libelle })"
  >{{ libelle }}</span>
</template>

<style scoped>
.origine {
  --origine-couleur: var(--origine-0);
  display: inline-block;
  padding: 0.1rem 0.6rem;
  border-radius: 999px;
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1.5;
  white-space: nowrap;
  color: color-mix(in srgb, var(--origine-couleur) 50%, var(--texte));
  background: color-mix(in srgb, var(--origine-couleur) 16%, var(--surface));
}
.origine--1 { --origine-couleur: var(--origine-1); }
.origine--2 { --origine-couleur: var(--origine-2); }
.origine--3 { --origine-couleur: var(--origine-3); }
.origine--4 { --origine-couleur: var(--origine-4); }
.origine--5 { --origine-couleur: var(--origine-5); }
.origine--6 { --origine-couleur: var(--origine-6); }
</style>
