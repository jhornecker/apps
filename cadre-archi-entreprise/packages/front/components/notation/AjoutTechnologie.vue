<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Ajout d'une technologie utilisée : recherche dans le catalogue (`GET technologies`, résultats visibles), choix des versions, puis
 * `gererLien` (`utilise`, versions). Les technologies déjà liées ne sont pas proposées (un lien par technologie) ; le serveur revalide.
 */
type LigneCatalogue = { technologie: string; titre: string; statut: string; cycle: string | null }
const props = defineProps<{ application: string; deja: readonly string[] }>()
const emit = defineEmits<{ ferme: []; ajoute: [] }>()
const { t } = useI18n()
const api = useApi()
const { envoi, erreur, executer, dire } = useEnvoi()
const lignes = ref<LigneCatalogue[]>([])
const filtre = ref('')
const choisie = ref('')
const versions = ref<string[]>([])
onMounted(async () => {
  try {
    lignes.value = (await api.lire<{ lignes: LigneCatalogue[] }>('technologies')).lignes
  } catch (e) {
    dire(e)
  }
})
const technologies = computed(() => {
  const vues = new Map<string, string>()
  for (const l of lignes.value) if (l.statut === 'active' && !props.deja.includes(l.technologie)) vues.set(l.technologie, l.titre)
  const f = filtre.value.trim().toLocaleLowerCase('fr')
  return [...vues].filter(([id, titre]) => f === '' || titre.toLocaleLowerCase('fr').includes(f) || id.toLocaleLowerCase('fr').includes(f)).map(([id, titre]) => ({ id, titre }))
})
const cycles = computed(() => lignes.value.filter((l) => l.technologie === choisie.value && l.cycle !== null).map((l) => l.cycle as string))
const choisir = (id: string): void => {
  choisie.value = id
  versions.value = []
}
const valider = async (): Promise<void> => {
  if (choisie.value === '' || versions.value.length === 0) return
  const ok = await executer(() => api.ecrire('commandes/gererLien', 'POST', { id: props.application, action: 'ajouter', lien: { type: 'utilise', cible: choisie.value, versions: versions.value } }))
  if (ok) emit('ajoute')
}
</script>

<template>
  <Dialogue
    :titre="t('notation.technologies.dialogue')"
    soumettre
    @ferme="emit('ferme')"
    @soumet="valider"
  >
    <label class="champ">
      {{ t('notation.technologies.technologie') }}
      <input
        v-model="filtre"
        type="search"
        :placeholder="t('notation.technologies.choisir')"
      >
    </label>
    <fieldset class="liste">
      <legend>{{ t('notation.technologies.choisir') }}</legend>
      <label
        v-for="x in technologies"
        :key="x.id"
      >
        <input
          type="radio"
          name="technologie"
          :checked="choisie === x.id"
          @change="choisir(x.id)"
        >
        {{ x.titre }}
      </label>
    </fieldset>
    <fieldset
      v-if="cycles.length > 0"
      class="liste"
    >
      <legend>{{ t('notation.technologies.versions') }}</legend>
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
    </fieldset>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('notation.parc.motif_annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi || choisie === '' || versions.length === 0"
      >
        {{ t('notation.technologies.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.champ { display: grid; gap: 0.3rem; font-weight: 600; }
.champ input { font: inherit; padding: 0.45rem 0.6rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.liste { display: grid; gap: 0.3rem; max-height: 14rem; overflow-y: auto; margin: 0.75rem 0 0; padding: 0.5rem 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.liste legend { font-weight: 600; padding: 0 0.25rem; }
.liste label { display: flex; align-items: center; gap: 0.5rem; }
</style>
