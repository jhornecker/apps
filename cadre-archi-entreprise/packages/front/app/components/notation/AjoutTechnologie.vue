<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { useEnvoi } from '~/composables/useEnvoi'
import type { OngletNotationApi } from '~/utils/notation'
import type { Reference } from '~/utils/references'

/**
 * Ajout d'une technologie utilisée (maquette 06, audit L4 i et m9) : recherche par `RechercheObjet` (technologies actives), choix des
 * versions dans le même écran, puis `gererLien` (`utilise`, versions). Technologies ajoutables et leurs versions annoncées par le
 * serveur ; celles déjà liées sont marquées « Ajouté » par la recherche. Le serveur revalide.
 */
const props = defineProps<{ application: string; deja: readonly string[]; ajoutables: OngletNotationApi['ajoutables'] }>()
const emit = defineEmits<{ ferme: []; ajoute: [] }>()
const { t } = useI18n()
const api = useApiObjets()
const { envoi, erreur, executer } = useEnvoi()
const choisie = ref<Reference | null>(null)
const versions = ref<string[]>([])
const cycles = computed(() => props.ajoutables.find((a) => a.technologie === choisie.value?.id)?.versions ?? [])
const choisir = (r: Reference): void => {
  choisie.value = r
  versions.value = []
}
const valider = async (): Promise<void> => {
  const r = choisie.value
  if (r === null || versions.value.length === 0) return
  const ok = await executer(() => api.gererLien({ id: props.application, action: 'ajouter', lien: { type: 'utilise', cible: r.id, versions: versions.value } }))
  if (ok) emit('ajoute')
}
</script>

<template>
  <RechercheObjet
    :titre="t('notation.technologies.dialogue')"
    :aide="t('notation.technologies.aide')"
    :types="['technologie']"
    :statuts="['active']"
    :deja-pris="deja"
    choix-en-place
    @choisi="choisir"
    @ferme="emit('ferme')"
  >
    <fieldset
      v-if="choisie"
      class="versions"
    >
      <legend>{{ t('notation.technologies.versions_de', { titre: choisie.titre }) }}</legend>
      <label
        v-for="c in cycles"
        :key="c"
      >
        <input
          v-model="versions"
          type="checkbox"
          :value="c"
        >
        {{ c }}
      </label>
      <span
        v-if="cycles.length === 0"
        class="discret"
      >{{ t('notation.technologies.sans_version') }}</span>
    </fieldset>
    <MessageErreur :message="erreur" />
    <template #actions>
      <button
        type="button"
        class="valider"
        :disabled="envoi || choisie === null || versions.length === 0"
        @click="valider"
      >
        {{ t('notation.technologies.valider') }}
      </button>
    </template>
  </RechercheObjet>
</template>

<style scoped>
.versions { display: flex; flex-wrap: wrap; gap: 0.4rem 1rem; margin: 0.75rem 0 0; padding: 0.5rem 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.versions legend { font-weight: 600; padding: 0 0.25rem; }
.versions label { display: inline-flex; align-items: center; gap: 0.4rem; }
.discret { color: var(--texte-secondaire); font-size: 0.85rem; }
.valider { font: inherit; padding: 0.3rem 0.9rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
.valider:disabled { opacity: 0.55; cursor: not-allowed; }
</style>
