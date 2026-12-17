<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import Dialogue from '~/components/socle/Dialogue.vue'

/**
 * « + Rattacher une initiative » (E26) : un formulaire direct, avec une recherche par nom ou par identifiant parmi toutes les initiatives.
 * Le choix annonce l'initiative (`choisir`) ; la page ouvre alors la commande habituelle, qui demande le niveau (réduit ou contribue). Rien n'est écrit ici.
 */
const props = defineProps<{ gap: string; titreGap: string; dejaLiees: readonly string[] }>()
const emit = defineEmits<{ choisir: [initiative: string]; ferme: [] }>()
const { t } = useI18n()
const api = useApiObjets()
type Ligne = { id: string; titre: string }
const lignes = ref<Ligne[]>([])
const recherche = ref('')
const etat = ref<'chargement' | 'pret' | 'erreur'>('chargement')
const normaliser = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
onMounted(async () => {
  try {
    const l = await api.listerObjets<{ id: string; titre?: string }>({ type: 'initiative', statut: '', filtres: {} })
    lignes.value = l.map((x) => ({ id: x.id, titre: String(x.titre ?? '') }))
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
})
const resultats = computed(() => {
  const q = normaliser(recherche.value.trim())
  return lignes.value.filter((l) => !props.dejaLiees.includes(l.id) && (q === '' || normaliser(`${l.id} ${l.titre}`).includes(q))).slice(0, 30)
})
</script>

<template>
  <Dialogue
    :titre="t('matrice.rattacher_titre', { gap: gap })"
    variante="simple"
    @ferme="emit('ferme')"
  >
    <p class="cible">
      {{ titreGap }}
    </p>
    <label class="champ">
      <span>{{ t('matrice.rattacher_recherche') }}</span>
      <input
        v-model="recherche"
        type="search"
        class="saisie"
        :placeholder="t('matrice.rattacher_placeholder')"
        data-testid="rattacher-recherche"
        autocomplete="off"
      >
    </label>
    <p
      v-if="etat === 'erreur'"
      role="alert"
    >
      {{ t('matrice.rattacher_erreur') }}
    </p>
    <ul
      v-else
      class="resultats"
      :aria-label="t('matrice.rattacher_resultats')"
    >
      <li
        v-for="l in resultats"
        :key="l.id"
      >
        <button
          type="button"
          :data-testid="`choisir-${l.id}`"
          @click="emit('choisir', l.id)"
        >
          <code>{{ l.id }}</code> {{ l.titre }}
        </button>
      </li>
      <li
        v-if="etat === 'pret' && resultats.length === 0"
        class="aucun"
      >
        {{ t('matrice.rattacher_aucun') }}
      </li>
    </ul>
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('matrice.rattacher_annuler') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.cible { margin: 0 0 0.75rem; font-weight: 600; }
.champ { display: grid; gap: 0.3rem; font-size: 0.875rem; }
.saisie { font: inherit; padding: 0.45rem 0.6rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.resultats { margin: 0.75rem 0 0; padding: 0; list-style: none; max-height: 16rem; overflow-y: auto; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.resultats li + li { border-top: 1px solid var(--bordure); }
.resultats button { display: block; width: 100%; padding: 0.5rem 0.7rem; font: inherit; text-align: left; color: var(--texte); background: none; border: 0; cursor: pointer; }
.resultats button:hover, .resultats button:focus-visible { background: var(--surface-douce); }
.aucun { padding: 0.5rem 0.7rem; color: var(--texte-secondaire); }
code { font-size: 0.8rem; }
</style>
