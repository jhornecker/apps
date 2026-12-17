<script setup lang="ts">
import { usePreparationPorte } from '~/composables/usePreparationPorte'
import { computed, onMounted, ref, watch } from 'vue'
import { useTitresObjets } from '~/composables/useTitresObjets'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import type { ValidationApi } from '~/utils/validation'

/**
 * Alertes du parcours en une ligne, en haut de la synthèse d'une initiative (UX-E20). La frise et ses chiffres sont passés dans l'en-tête (`EnteteInitiative`, 17 décembre). Lecture du serveur ; une panne laisse la ligne absente.
 */
const props = defineProps<{ id: string }>()
const { t, te } = useI18n()
const preparation = usePreparationPorte()
const api = useApiObjets()
/** Règle « on garde les codes mais avec leur libellé » : la dépendance citée est suivie du titre de l'initiative (« INI-006 Portail… »). */
const cites = useTitresObjets()
const validation = ref<ValidationApi | undefined>(undefined)
const charger = async (): Promise<void> => {
  try {
    validation.value = await api.lireValidation({ id: props.id })
  } catch {
    validation.value = undefined
  }
}
watch(() => validation.value?.alertes, (liste) => { void cites.charger((liste ?? []).flatMap((a) => (typeof a.cible === 'string' ? [a.cible] : []))) }, { immediate: true })
onMounted(charger)
watch(() => props.id, () => { validation.value = undefined; void charger() })

/** Alertes du parcours en une ligne (UX-E20) : le nombre par couleur, les causes, un renvoi vers l'onglet Gouvernance. */
const rouges = computed(() => (validation.value?.alertes ?? []).filter((a) => a.niveau === 'rouge'))
const oranges = computed(() => (validation.value?.alertes ?? []).filter((a) => a.niveau === 'orange'))
const minuscule = (x: string): string => x.charAt(0).toLowerCase() + x.slice(1)
/** Libellé d'une alerte : titre de validation, sinon libellé de dépendance (alertes de dépendance du parcours), sinon le code. */
const libelleAlerte = (a: { code: string; cible?: string | undefined }): string => {
  if (te(`validation.alerte.${a.code}.titre`)) return t(`validation.alerte.${a.code}.titre`)
  if (te(`dependances.alerte_validation.${a.code}.titre`)) return t(`dependances.alerte_validation.${a.code}.titre`, { cible: a.cible === undefined ? '' : `${a.cible} ${cites.titre(a.cible) === a.cible ? '' : cites.titre(a.cible)}`.trim() })
  return a.code
}
const causes = computed(() => (validation.value?.alertes ?? []).map((a) => minuscule(libelleAlerte(a))).join(', '))
</script>

<template>
  <div
    v-if="validation !== undefined"
    class="bloc"
  >
    <p
      v-if="rouges.length + oranges.length > 0"
      class="alertes"
      data-testid="alertes-parcours"
    >
      <strong
        v-if="rouges.length > 0"
        class="rouge"
      >{{ t('fiche.frise.rouges', { n: rouges.length }, rouges.length) }}</strong>
      <template v-if="rouges.length > 0 && oranges.length > 0">
        {{ t('fiche.frise.et') }}
      </template>
      <template v-if="oranges.length > 0">
        <strong class="orange">{{ t('fiche.frise.oranges', { n: oranges.length }, oranges.length) }}</strong>
      </template>
      {{ t('fiche.frise.sur_parcours', { causes }) }}
      <button
        type="button"
        class="lien"
        @click="preparation.ouvrir('prochaine')"
      >
        {{ t('preparation.bandeau.reprendre_fleche') }}
      </button>
    </p>
  </div>
</template>

<style scoped>
.bloc { display: grid; gap: 0.75rem; }
@media (max-width: 56.25rem) { .bloc { grid-template-columns: minmax(0, 1fr); } }
.alertes { margin: 0; padding: 0.75rem 1.25rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.rouge { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.orange { color: color-mix(in srgb, var(--statut-attente) 60%, var(--texte)); }
.lien { font: inherit; background: none; border: 0; padding: 0; color: var(--couleur-accent); cursor: pointer; font-weight: 600; }
</style>
