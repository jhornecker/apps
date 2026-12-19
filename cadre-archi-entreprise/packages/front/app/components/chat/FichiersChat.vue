<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { FichierVueApi } from '~/utils/chat'

/**
 * Fichiers de la conversation : liste (nom, format, taille du texte) et dépôt par `ZoneDepot` (glisser-déposer ou parcourir,
 * jamais l'`input` natif brut). Le contenu des fichiers est une donnée pour l'assistant ; le serveur reste l'autorité sur le type et la taille.
 */
const props = defineProps<{ fichiers: readonly FichierVueApi[]; occupe: boolean; max: number }>()
const emit = defineEmits<{ deposer: [fichiers: File[]]; refus: [noms: string[]]; retirer: [fichier: string] }>()
const { t, n } = useI18n()
const ouvert = ref(false)
/** Fichier dont le retrait attend la confirmation (`Dialogue` commun) ; le geste n'existe que sur un fichier non retiré. */
const aRetirer = ref<FichierVueApi | null>(null)
const actifs = computed(() => props.fichiers.filter((f) => f.retireLe === null).length)
const confirmer = (): void => {
  if (aRetirer.value !== null) emit('retirer', aRetirer.value.id)
  aRetirer.value = null
}
const ACCEPTEES = ['pptx', 'docx', 'pdf', 'md', 'xlsx', 'csv', 'txt'] as const
</script>

<template>
  <section class="fichiers">
    <button
      type="button"
      class="bascule"
      :aria-expanded="ouvert"
      aria-controls="chat-depot"
      @click="ouvert = !ouvert"
    >
      {{ ouvert ? t('chat.depot.masquer') : t('chat.depot.afficher') }}
      <span
        v-if="fichiers.length > 0"
        class="nb"
      >{{ fichiers.length }}</span>
    </button>
    <ul
      v-if="fichiers.length > 0"
      class="liste"
    >
      <li
        v-for="f in fichiers"
        :key="f.id"
        :class="{ retire: f.retireLe !== null }"
        :title="f.retireLe === null ? t('chat.depot.caracteres', { n: n(f.caracteres, 'entier') }) : undefined"
      >
        <span class="format">{{ f.format }}</span>
        <span class="nom">{{ f.nom }}</span>
        <span
          v-if="f.retireLe !== null"
          class="mention"
        >{{ t('chat.depot.retire') }}</span>
        <button
          v-else
          type="button"
          class="retirer"
          :aria-label="`${t('chat.depot.retirer_fichier')} ${f.nom}`"
          @click="aRetirer = f"
        >
          {{ t('chat.depot.retirer_fichier') }}
        </button>
      </li>
    </ul>
    <div
      v-if="ouvert"
      id="chat-depot"
      class="zone"
    >
      <p class="aide">
        {{ t('chat.depot.aide') }}
      </p>
      <ZoneDepot
        :acceptees="ACCEPTEES"
        :occupe="occupe || actifs >= max"
        multiple
        @fichiers="emit('deposer', $event)"
        @refus="emit('refus', $event)"
      />
      <p
        v-if="occupe"
        class="aide"
        role="status"
      >
        {{ t('chat.depot.envoi') }}
      </p>
    </div>
    <Dialogue
      v-if="aRetirer !== null"
      :titre="t('chat.depot.retirer_titre')"
      @ferme="aRetirer = null"
    >
      <p>{{ t('chat.depot.retirer_texte') }}</p>
      <p class="cible">
        {{ aRetirer.nom }}
      </p>
      <template #pied>
        <button
          type="button"
          class="secondaire"
          @click="aRetirer = null"
        >
          {{ t('chat.depot.retirer_annuler') }}
        </button>
        <button
          type="button"
          class="danger"
          @click="confirmer"
        >
          {{ t('chat.depot.retirer_confirmer') }}
        </button>
      </template>
    </Dialogue>
  </section>
</template>

<style scoped>
.fichiers { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.6rem; margin-bottom: 0.5rem; }
.bascule { font: inherit; font-size: 0.8125rem; padding: 0.25rem 0.7rem; border-radius: 999px; border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
.bascule:hover { border-color: var(--couleur-accent); color: var(--couleur-accent); }
.nb { margin-left: 0.3rem; font-weight: 700; color: var(--couleur-accent); }
.liste { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.4rem; min-width: 0; }
.liste li { display: inline-flex; align-items: center; gap: 0.35rem; max-width: 16rem; padding: 0.15rem 0.6rem 0.15rem 0.2rem; border: 1px solid var(--bordure); border-radius: 999px; background: var(--surface-douce); font-size: 0.8125rem; }
.format { font-family: var(--police-mono); font-size: 0.6875rem; text-transform: uppercase; padding: 0.05rem 0.4rem; border-radius: 999px; background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.nom { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.liste li.retire { opacity: 0.65; }
.liste li.retire .nom { text-decoration: line-through; }
.mention { font-size: 0.75rem; font-style: italic; color: var(--texte-secondaire); white-space: nowrap; }
.retirer { font: inherit; font-size: 0.75rem; padding: 0 0.4rem; border: 0; background: none; color: var(--texte-secondaire); text-decoration: underline; cursor: pointer; }
.retirer:hover { color: var(--statut-ecart, var(--couleur-accent)); }
.danger { background: var(--statut-ecart); color: var(--couleur-sur-statut); }
.cible { font-weight: 600; }
.zone { flex: 1 1 100%; display: grid; gap: 0.4rem; }
@media (max-width: 56.25rem) { .zone { grid-template-columns: minmax(0, 1fr); } }
.aide { margin: 0; font-size: 0.75rem; color: var(--texte-secondaire); }
</style>
