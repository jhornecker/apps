<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { useApiRevues } from '~/api/revues'
import type { RevuesApi } from '~/api/revues.types'
import ParcoursValidation from '~/components/validation/ParcoursValidation.vue'
import type { ValidationApi } from '~/utils/validation'
import { prochaineRevue } from '~/utils/a-completer'

/**
 * Frise « Vous êtes ici » en haut de la synthèse d'une initiative (UX-E20, décision G1) : l'étape en cours, la prochaine échéance
 * de gouvernance et l'avancement des attendus tiennent en une phrase au-dessus du parcours. Tout vient des lectures du serveur (validation et revues d'engagement) ;
 * une panne laisse la frise absente sans toucher au reste de la synthèse.
 */
const props = defineProps<{ id: string }>()
const emit = defineEmits<{ ouvrir: [onglet: string] }>()
const { t, te, d } = useI18n()
const api = useApiObjets()
const apiRevues = useApiRevues()
const validation = ref<ValidationApi | undefined>(undefined)
const revues = ref<RevuesApi | undefined>(undefined)
const charger = async (): Promise<void> => {
  try {
    const [v, r] = await Promise.all([api.lireValidation({ id: props.id }), apiRevues.lireRevues({ id: props.id })])
    validation.value = v
    revues.value = r
  } catch {
    validation.value = undefined
    revues.value = undefined
  }
}
onMounted(charger)
watch(() => props.id, () => { validation.value = undefined; revues.value = undefined; void charger() })

/** Les « étapes » comptées par la phrase sont les phases (idée, avant-projet, construction, livrée) ; les portes sont des jalons entre elles. */
const phases = computed(() => (validation.value?.parcours ?? []).filter((e) => e.code !== 'porte_a' && e.code !== 'porte_b'))
const courante = computed(() => phases.value.findIndex((e) => e.etat === 'courant'))
/** Revue visée par la prochaine action annoncée par le serveur. */
const prochaine = computed(() => prochaineRevue(revues.value))
const date = (iso: string): string => d(new Date(`${iso}T00:00:00`), 'court')
const phrase = computed(() => {
  if (validation.value === undefined || courante.value < 0) return ''
  const etape = phases.value[courante.value]
  if (etape === undefined) return ''
  const base = t('fiche.frise.etape', { n: courante.value + 1, total: phases.value.length, etape: t(`validation.parcours.${etape.code}`) })
  const r = prochaine.value
  if (r === undefined) return base
  const jours = r.seance?.jours ?? undefined
  const quand = r.seance === null ? t('fiche.frise.sans_date') : t('fiche.frise.au', { instance: t(`validation.porte.instance.${r.instance}`), date: date(r.seance.date), jours: jours === undefined ? '' : t('fiche.frise.dans', { n: jours }) })
  return `${base} ${t('fiche.frise.echeance', { revue: t(`revue.nom_court.${r.type}`), quand, fournis: r.score.fournis, total: r.score.total })}`
})
/** Avancement des attendus de la prochaine revue : la barre accompagne la phrase. */
const attendus = computed(() => prochaine.value?.score)
/** Alertes du parcours en une ligne (UX-E20) : le nombre par couleur, les causes, un renvoi vers l'onglet Gouvernance. */
const rouges = computed(() => (validation.value?.alertes ?? []).filter((a) => a.niveau === 'rouge'))
const oranges = computed(() => (validation.value?.alertes ?? []).filter((a) => a.niveau === 'orange'))
const minuscule = (x: string): string => x.charAt(0).toLowerCase() + x.slice(1)
/** Libellé d'une alerte : titre de validation, sinon libellé de dépendance (alertes de dépendance du parcours), sinon le code. */
const libelleAlerte = (a: { code: string; cible?: string | undefined }): string => {
  if (te(`validation.alerte.${a.code}.titre`)) return t(`validation.alerte.${a.code}.titre`)
  if (te(`dependances.alerte_validation.${a.code}.titre`)) return t(`dependances.alerte_validation.${a.code}.titre`, { cible: a.cible ?? '' })
  return a.code
}
const causes = computed(() => (validation.value?.alertes ?? []).map((a) => minuscule(libelleAlerte(a))).join(', '))
</script>

<template>
  <div
    v-if="validation !== undefined && revues !== undefined"
    class="bloc"
  >
    <section
      class="frise"
      :aria-label="t('fiche.frise.titre')"
      data-testid="frise-ou-on-en-est"
    >
      <p
        v-if="phrase"
        class="phrase"
      >
        <span>{{ phrase }}</span>
        <progress
          v-if="attendus"
          class="barre"
          :value="attendus.fournis"
          :max="attendus.total"
          :aria-label="t('fiche.frise.attendus')"
        />
      </p>
      <ParcoursValidation
        :parcours="validation.parcours"
        :revues="revues"
        :maturite="validation.maturiteChiffrage"
        marquer-ici
        sans-confiance
      />
    </section>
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
        @click="emit('ouvrir', 'gouvernance')"
      >
        {{ t('fiche.frise.voir_gouvernance') }}
      </button>
    </p>
  </div>
</template>

<style scoped>
.frise { padding: 1rem 1.25rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .frise { grid-template-columns: minmax(0, 1fr); } }
.bloc { display: grid; gap: 0.75rem; }
@media (max-width: 56.25rem) { .bloc { grid-template-columns: minmax(0, 1fr); } }
.phrase { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.barre { width: 12rem; height: 0.5rem; accent-color: var(--couleur-accent); }
.alertes { margin: 0; padding: 0.75rem 1.25rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.rouge { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.orange { color: color-mix(in srgb, var(--statut-attente) 60%, var(--texte)); }
.lien { font: inherit; background: none; border: 0; padding: 0; color: var(--couleur-accent); cursor: pointer; font-weight: 600; }
</style>
