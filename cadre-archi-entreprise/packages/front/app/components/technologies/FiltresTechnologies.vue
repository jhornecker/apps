<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { CATEGORIES_TECHNOLOGIE, FILTRES_FIN, POSITIONS_TECHNOLOGIE, type EcranTechnologiesApi } from '~/utils/technologies'

/** Filtres du catalogue (maquette 07) : catégorie, position, fin de support et recherche. Le serveur filtre ; ici, seulement l'URL. */
const props = defineProps<{ filtres: EcranTechnologiesApi['filtres'] }>()
const emit = defineEmits<{ critere: [cle: 'categorie' | 'position' | 'fin' | 'q', valeur: string] }>()
const { t } = useI18n()
const q = ref(props.filtres.q)
watch(() => props.filtres.q, (v) => { q.value = v })
let minuterie: ReturnType<typeof setTimeout> | undefined
const chercher = (): void => {
  clearTimeout(minuterie)
  minuterie = setTimeout(() => emit('critere', 'q', q.value.trim()), 300)
}
const choisir = (cle: 'categorie' | 'position' | 'fin', e: Event): void => emit('critere', cle, (e.target as HTMLSelectElement).value)
</script>

<template>
  <div
    class="filtres"
    role="group"
    :aria-label="t('technologie.ecran.filtres')"
  >
    <div class="listes">
      <label>
        {{ t('technologie.ecran.categorie') }}
        <select
          :value="filtres.categorie ?? ''"
          @change="choisir('categorie', $event)"
        >
          <option value="">{{ t('technologie.ecran.toutes') }}</option>
          <option
            v-for="c in CATEGORIES_TECHNOLOGIE"
            :key="c"
            :value="c"
          >{{ t(`technologie.categorie.${c}`) }}</option>
        </select>
      </label>
      <label>
        {{ t('technologie.ecran.position') }}
        <select
          :value="filtres.position ?? ''"
          @change="choisir('position', $event)"
        >
          <option value="">{{ t('technologie.ecran.toutes') }}</option>
          <option
            v-for="p in POSITIONS_TECHNOLOGIE"
            :key="p"
            :value="p"
          >{{ t(`technologie.position.${p}`) }}</option>
          <option value="aucune">{{ t('technologie.position.aucune') }}</option>
          <option value="classee">{{ t('technologie.position.classee') }}</option>
        </select>
      </label>
      <label>
        {{ t('technologie.ecran.fin') }}
        <select
          :value="filtres.fin ?? ''"
          @change="choisir('fin', $event)"
        >
          <option value="">{{ t('technologie.ecran.toutes') }}</option>
          <option
            v-for="f in FILTRES_FIN"
            :key="f"
            :value="f"
          >{{ t(`technologie.filtre_fin.${f}`) }}</option>
        </select>
      </label>
    </div>
    <input
      v-model="q"
      type="search"
      class="recherche"
      :placeholder="t('technologie.ecran.recherche')"
      :aria-label="t('technologie.ecran.recherche')"
      maxlength="80"
      @input="chercher"
    >
  </div>
</template>

<style scoped>
.filtres { display: grid; gap: 0.5rem; }
@media (max-width: 56.25rem) { .filtres { grid-template-columns: minmax(0, 1fr); } }
.listes { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
label { display: inline-flex; gap: 0.35rem; align-items: center; font-size: 0.85rem; color: var(--texte-secondaire); }
select, .recherche { font: inherit; font-size: 0.85rem; padding: 0.3rem 0.5rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.recherche { width: 100%; max-width: 28rem; box-sizing: border-box; }
@media (max-width: 640px) { .listes { display: grid; } label { justify-content: space-between; } .recherche { max-width: none; } }
</style>
