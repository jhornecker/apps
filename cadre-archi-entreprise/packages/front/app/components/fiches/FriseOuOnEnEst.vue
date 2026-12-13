<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiMep } from '~/api/mep'
import { useApiObjets } from '~/api/objets'
import { attendusAffiches, compteAttendus, type DocumentsInitiative } from '~/utils/gouvernance-onglet'
import ParcoursValidation from '~/components/validation/ParcoursValidation.vue'
import type { ValidationApi } from '~/utils/validation'

/**
 * Frise « Vous êtes ici » en haut de la synthèse d'une initiative (UX-E20, décision G1) : l'étape en cours, la prochaine échéance
 * de gouvernance et l'avancement des attendus tiennent en une phrase au-dessus du parcours. Tout vient de la lecture de validation
 * (serveur) ; une panne laisse la frise absente sans toucher au reste de la synthèse.
 */
const props = defineProps<{ id: string }>()
const emit = defineEmits<{ ouvrir: [onglet: string] }>()
const { t, te, d } = useI18n()
const api = useApiObjets()
const apiMep = useApiMep()
const validation = ref<ValidationApi | undefined>(undefined)
/** Documents de gouvernance fournis : même source que l'onglet Gouvernance, pour compter les attendus de la même façon. */
const documents = ref<DocumentsInitiative>({})
const charger = async (): Promise<void> => {
  try {
    validation.value = await api.lireValidation({ id: props.id })
  } catch {
    validation.value = undefined
  }
  try {
    const v = await apiMep.lireMisesEnProduction({ id: props.id })
    documents.value = Object.fromEntries((Array.isArray(v.documents) ? v.documents : []).map((d) => [d.type, d.lien !== null]))
  } catch {
    documents.value = {}
  }
}
onMounted(charger)
watch(() => props.id, () => { validation.value = undefined; void charger() })

/** Les « étapes » comptées par la phrase sont les phases (idée, avant-projet, construction, livrée) ; les portes sont des jalons entre elles. */
const phases = computed(() => (validation.value?.parcours ?? []).filter((e) => e.code !== 'porte_a' && e.code !== 'porte_b'))
const courante = computed(() => phases.value.findIndex((e) => e.etat === 'courant'))
const porteProchaine = computed(() => {
  const p = validation.value?.gouvernance.prochaine
  return p === null || p === undefined ? undefined : validation.value?.portes.find((x) => x.code === p.porte)
})
const date = (iso: string): string => d(new Date(`${iso}T00:00:00`), 'court')
const phrase = computed(() => {
  const v = validation.value
  if (v === undefined || courante.value < 0) return ''
  const etape = phases.value[courante.value]
  if (etape === undefined) return ''
  const base = t('fiche.frise.etape', { n: courante.value + 1, total: phases.value.length, etape: t(`validation.parcours.${etape.code}`) })
  const p = porteProchaine.value
  if (p === undefined) return base
  const jours = v.gouvernance.prochaine?.jours
  const quand = p.prevue === null ? t('fiche.frise.sans_date') : t('fiche.frise.au', { instance: t(`validation.porte.instance.${p.instance}`), date: date(p.prevue), jours: jours === undefined ? '' : t('fiche.frise.dans', { n: jours }) })
  return `${base} ${t('fiche.frise.echeance', { porte: p.code.toUpperCase(), quand, fournis: attendus.value?.fournis ?? p.score.fournis, total: attendus.value?.total ?? p.score.total })}`
})
/** Avancement des attendus de la prochaine porte : la barre accompagne la phrase. */
const attendus = computed(() => (porteProchaine.value === undefined ? undefined : compteAttendus(attendusAffiches(porteProchaine.value, documents.value))))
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
    v-if="validation !== undefined"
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
        :portes="validation.portes"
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
.bloc { display: grid; gap: 0.75rem; }
.phrase { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.barre { width: 12rem; height: 0.5rem; accent-color: var(--couleur-accent); }
.alertes { margin: 0; padding: 0.75rem 1.25rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.rouge { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.orange { color: color-mix(in srgb, var(--statut-attente) 60%, var(--texte)); }
.lien { font: inherit; background: none; border: 0; padding: 0; color: var(--couleur-accent); cursor: pointer; font-weight: 600; }
</style>
