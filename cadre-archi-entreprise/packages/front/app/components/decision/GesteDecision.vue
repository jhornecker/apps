<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BandeauDecision from './BandeauDecision.vue'
import FriseOption from './FriseOption.vue'
import OptionsCoteACote from './OptionsCoteACote.vue'
import RendreDecision from './RendreDecision.vue'
import { useApiObjets } from '~/api/objets'
import { optionsDeLArbitrage, type ArbitrageBrut } from '~/utils/geste-decision'
import type { FicheVue } from '~/utils/fiches/types'

/**
 * Le geste de décision sur la fiche d'un arbitrage (UX-E27-F02 et F03, PNG `fiche-decision`) : bandeau ambre, options côte à côte, calendrier de l'option choisie, avis et
 * document, puis « Rendre la décision » avec ses suites. Les options viennent du serveur (`arbitrage.options`) ; leurs effets sont SIMULÉS (`utils/geste-decision.ts`).
 */
const props = defineProps<{ fiche: FicheVue }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { etat: session } = useSession()
const api = useApiObjets()

const arbitrage = computed(() => (props.fiche.brut['arbitrage'] ?? null) as ArbitrageBrut | null)
const listes = computed(() => (arbitrage.value === null ? { principales: [], autres: [] } : optionsDeLArbitrage(arbitrage.value)))
const aRendre = computed(() => props.fiche.statut === 'brouillon' || props.fiche.statut === 'soumise')
const choisie = ref<string | null>(null)
watch(() => props.fiche.id, () => { choisie.value = listes.value.principales.find((o) => o.recommandee)?.id ?? null }, { immediate: true })
const option = computed(() => [...listes.value.principales, ...listes.value.autres].find((o) => o.id === choisie.value) ?? null)

const liens = computed(() => (Array.isArray(props.fiche.brut['liens']) ? (props.fiche.brut['liens'] as { type?: string; cible?: string }[]) : []))
const seance = computed(() => liens.value.find((l) => l.type === 'inscrit_a')?.cible)
const initiatives = computed(() => liens.value.filter((l) => l.type === 'decide_pour' && typeof l.cible === 'string').map((l) => l.cible as string))
const nomA = computed(() => option.value?.initiative ?? initiatives.value[0] ?? t('geste_decision.frise.prerequis'))
const nomB = computed(() => initiatives.value.find((i) => i !== nomA.value) ?? t('geste_decision.frise.prerequis'))
/** Décision rendue : la phrase de l'option retenue est écrite dans le motif de la dernière issue (voir `RendreDecision`). */
const retenue = computed(() => {
  const trace = Array.isArray(props.fiche.brut['trace']) ? (props.fiche.brut['trace'] as { nature?: string; motif?: string }[]) : []
  const m = [...trace].reverse().find((e) => e.nature === 'issue')?.motif ?? ''
  return m.replace(/^[^:]+:\s*/, '').split('. ')[0]
})
/** La séance liée n'accueille une décision que si son ordre du jour est validé ; sinon la décision se rend hors séance. */
const seanceValidee = ref(false)
watch(seance, async (id) => {
  seanceValidee.value = false
  if (id === undefined) return
  try { seanceValidee.value = (await api.lireFiche({ id })).objet['statut'] === 'ordre_du_jour_valide' } catch { seanceValidee.value = false }
}, { immediate: true })
const peutRendre = computed(() => session.value.roles.includes('decideur'))
const avis = computed(() => (Array.isArray(props.fiche.brut['commentaires']) ? (props.fiche.brut['commentaires'] as { texte?: string; auteur?: unknown }[]) : []).filter((c) => typeof c.texte === 'string'))
</script>

<template>
  <div
    class="geste"
    data-testid="geste-decision"
  >
    <BandeauDecision
      :fiche="fiche"
      :retenue="aRendre ? undefined : retenue"
    />
    <OptionsCoteACote
      :options="listes.principales"
      :autres="listes.autres"
      :choisie="choisie"
      :figee="!aRendre"
      @choisir="choisie = $event"
    />
    <div
      v-if="option"
      class="deux"
    >
      <section class="carte">
        <h2>{{ t('geste_decision.frise.titre') }}</h2>
        <FriseOption
          :barres="option.barres"
          :nom-a="nomA"
          :nom-b="nomB"
        />
        <p class="aide">
          {{ t('geste_decision.frise.aide') }}
        </p>
      </section>
      <section class="carte">
        <h2>{{ t('geste_decision.avis.titre') }}</h2>
        <p
          v-if="avis.length === 0"
          class="aide"
        >
          {{ t('geste_decision.avis.aucun') }}
        </p>
        <p
          v-for="(c, i) in avis"
          :key="i"
          class="aide"
        >
          {{ c.texte }}
        </p>
      </section>
    </div>
    <RendreDecision
      v-if="aRendre"
      :fiche="fiche"
      :option="option"
      :peut-rendre="peutRendre"
      :seance="seance"
      :seance-validee="seanceValidee"
      @rendue="emit('change')"
      @retiree="emit('change')"
    />
    <p class="simule">
      {{ t('geste_decision.simule') }}
    </p>
  </div>
</template>

<style scoped>
.geste { display: grid; gap: 1rem; }
.deux { display: grid; grid-template-columns: repeat(auto-fit, minmax(22rem, 1fr)); gap: 1rem; align-items: start; }
.carte { padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
h2 { margin: 0 0 0.6rem; font-size: 1rem; }
.aide { color: var(--texte-secondaire); font-size: 0.875rem; margin: 0.4rem 0 0; }
.simule { margin: 0; padding: 0.5rem 0.8rem; font-size: 0.8125rem; color: var(--texte-secondaire); background: color-mix(in srgb, var(--texte-secondaire) 8%, var(--surface)); border-radius: var(--rayon-petit); }
</style>
