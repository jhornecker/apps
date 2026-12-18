<script setup lang="ts">
import { usePreparationPorte } from '~/composables/usePreparationPorte'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiRevues } from '~/api/revues'
import type { RevuesApi } from '~/api/revues.types'
import { prochaineRevue, questionsManquantes } from '~/utils/a-completer'
import { porteSuivante } from '~/utils/preparation-porte'
import type { FicheVue } from '~/utils/fiches/types'

/**
 * Bandeau « Prochaine étape » en haut de la Synthèse (UX-E40, maquette porte-a.html) : un titre, la séance visée, une jauge et UN bouton dont le
 * libellé suit l'état (compléter la demande, préparer ou reprendre la porte A puis B, inscrire). Tout vient des lectures du serveur ; aucune règle ici.
 */
const props = defineProps<{ fiche: FicheVue; /** Le parcours est ouvert juste dessous : le bouton disparaît, le bandeau reste comme repère. */ ouvert?: boolean }>()
/** `completer` : la demande d'opportunité est incomplète ; la Synthèse rouvre le parcours de création sur cette initiative. */
const emit = defineEmits<{ ouvrir: [onglet: string]; completer: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApiRevues()
const preparation = usePreparationPorte()
const revues = ref<RevuesApi | undefined>(undefined)
const lu = ref(false)
const charger = async (): Promise<void> => {
  try { revues.value = await api.lireRevues({ id: props.fiche.id }) } catch { revues.value = undefined }
  lu.value = true
}
onMounted(charger)
watch(() => [props.fiche.id, props.fiche.empreinte, preparation.ouverte.value], () => void charger())

const ouverte = computed(() => prochaineRevue(revues.value))
/** Porte visée : celle de la revue ouverte, sinon celle qui suit l'étape servie (idée → A, avant-projet → B). */
const cible = computed(() => porteSuivante(revues.value?.situation.code, ouverte.value))
/** Revue de la porte visée, si sa préparation est déjà ouverte ; sinon le bouton l'ouvrira. */
const revue = computed(() => (ouverte.value?.type === cible.value ? ouverte.value : undefined))
const porte = computed(() => (cible.value === 'b' ? 'B' : 'A'))
const total = computed(() => revue.value?.score.total ?? 0)
const reste = computed(() => (revue.value === undefined ? 0 : revue.value.score.total - revue.value.score.fournis))
const pret = computed(() => revue.value !== undefined && reste.value === 0)
const commence = computed(() => (revue.value?.score.fournis ?? 0) > 0)
/** Demande d'opportunité incomplète : l'initiative est encore en brouillon et des questions de qualification restent sans réponse. */
const nbManquantes = computed(() => questionsManquantes((props.fiche.brut['qualification'] ?? {}) as never).length)
const demandeIncomplete = computed(() => props.fiche.statut === 'brouillon' && nbManquantes.value > 0)

const titre = computed(() => {
  if (demandeIncomplete.value) return t('preparation.bandeau.demande_titre')
  if (revue.value === undefined) return t('preparation.bandeau.a_ouvrir', { porte: porte.value })
  return pret.value ? t('preparation.bandeau.titre_pret', { porte: porte.value }) : t('preparation.bandeau.titre', { porte: porte.value, n: reste.value, total: total.value }, reste.value)
})
const detail = computed(() => {
  if (demandeIncomplete.value) return t('preparation.bandeau.demande_reste', { n: nbManquantes.value }, nbManquantes.value)
  const s = revue.value?.seance
  return s ? t('preparation.bandeau.comite', { date: date(s.date) }) : t('preparation.bandeau.sans_comite')
})
const jauge = computed(() => (demandeIncomplete.value ? 0 : revue.value?.score.pourcent ?? 0))
const libelleBouton = computed(() => {
  if (demandeIncomplete.value) return t('preparation.bandeau.completer_demande')
  const p = { porte: porte.value }
  if (pret.value) return t('preparation.bandeau.inscrire')
  return commence.value ? t('preparation.bandeau.reprendre_porte', p) : t('preparation.bandeau.preparer', p)
})
</script>

<template>
  <div
    v-if="lu && (cible !== null || demandeIncomplete)"
    class="wz"
    :class="{ collant: !ouvert }"
  >
    <section
      class="prochaine"
      :class="{ ouvert }"
      data-testid="bandeau-prochaine-etape"
      :aria-label="titre"
    >
      <div class="t">
        <b>{{ titre }}</b>
        <span class="petit m">{{ detail }}</span>
        <progress
          class="jauge"
          :value="jauge"
          max="100"
          aria-hidden="true"
        />
      </div>
      <template v-if="!ouvert">
        <button
          v-if="demandeIncomplete"
          type="button"
          class="btn p"
          data-testid="bandeau-bouton"
          @click="emit('completer')"
        >
          {{ libelleBouton }}
        </button>
        <NuxtLink
          v-else
          class="btn p"
          :to="preparation.lien(cible ?? 'prochaine')"
          data-testid="bandeau-bouton"
        >
          {{ libelleBouton }}
        </NuxtLink>
      </template>
    </section>
  </div>
</template>

<style scoped>
/* Jauge de la maquette (porte-a.html) en <progress> : aucun style en ligne (CSP). */
.jauge { appearance: none; border: 0; width: 100%; height: 0.45rem; border-radius: 99px; overflow: hidden; background: var(--surface); }
.jauge::-webkit-progress-bar { background: var(--surface); border-radius: 99px; }
.jauge::-webkit-progress-value { background: var(--couleur-accent); border-radius: 99px; }
.jauge::-moz-progress-bar { background: var(--couleur-accent); border-radius: 99px; }
.prochaine .btn { text-decoration: none; white-space: nowrap; }
/* Téléphone : le bouton passe sous le texte, pleine largeur, et le bandeau reste collé en bas tant que le parcours est fermé. */
@media (max-width: 44rem) {
  .prochaine .btn { flex: 1 1 100%; justify-content: center; text-align: center; min-height: 2.8rem; display: inline-flex; align-items: center; }
  .prochaine .t { min-width: 0; }
  /* Fixé en bas de l'écran (le collant ne tient pas dans la grille de la Synthèse) ; la place est gardée dans le flux. À droite, la bulle du chat. */
  .collant { min-height: 7.5rem; }
  .collant .prochaine { position: fixed; left: 0.5rem; right: 4.25rem; bottom: 0.5rem; z-index: 20; box-shadow: 0 4px 14px rgb(0 0 0 / 0.18); padding: 0.6rem 0.75rem; gap: 0.4rem; }
}
</style>
