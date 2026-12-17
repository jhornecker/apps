<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RevueApi } from '~/api/revues.types'
import { estTranchee } from '~/utils/revues-engagement'
import IconeInfo from '~/components/socle/IconeInfo.vue'

/**
 * Guide « i » des portes A et B (PNG fiche.png) : à quoi sert la porte, qui décide, les cinq étapes. L'étape en cours est la première non faite, d'après ce que le
 * serveur sert (recueil, avis, décision, séance) ; chaque étape a un bouton qui mène à l'endroit où l'avancer. Aucune règle : le guide ne décide de rien.
 */
const props = defineProps<{ revue: RevueApi }>()
const { t } = useI18n()
const ouvert = ref(false)
const porte = computed(() => props.revue.type.toUpperCase())
const bord = computed(() => (props.revue.type === 'a' ? 'a' : 'b'))

const recueilFait = computed(() => props.revue.attendus.filter((a) => a.code !== 'avis_da' && a.code !== 'archi_simple').every((a) => a.statut === 'fourni'))
const avisRendu = computed(() => ['favorable', 'reserves', 'defavorable'].includes(props.revue.avisPrealable.etat))
const faites = computed<readonly boolean[]>(() => [recueilFait.value, avisRendu.value, props.revue.decision !== null, props.revue.seance !== null, estTranchee(props.revue)])
const courante = computed(() => { const i = faites.value.findIndex((f) => !f); return i === -1 ? 5 : i + 1 })

const CIBLES: Readonly<Record<number, string>> = { 1: '[data-testid="recueil-porte"]', 2: '[data-testid="recueil-porte"] [data-code="avis_da"], [data-testid="recueil-porte"] [data-code="archi_simple"]', 3: '[data-testid="dossier-decision-porte"]', 4: '[data-testid="date-porte"]' }
const aller = (n: number): void => {
  const cible = CIBLES[n]
  if (cible === undefined) return
  document.querySelector(cible)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}
</script>

<template>
  <div
    class="guide"
    :class="{ 'guide--ouvert': ouvert }"
    data-testid="guide-porte"
  >
    <button
      type="button"
      class="info"
      :aria-expanded="ouvert"
      :aria-label="t(ouvert ? 'recueil.guide.fermer' : 'recueil.guide.ouvrir', { porte })"
      @click="ouvert = !ouvert"
    >
      <IconeInfo :taille="18" />
    </button>
    <section
      v-if="ouvert"
      class="panneau"
      :aria-label="t('recueil.guide.titre', { porte })"
    >
      <h3>{{ t('recueil.guide.titre', { porte }) }}</h3>
      <p><strong>{{ t('recueil.guide.but') }}</strong> {{ t(`recueil.guide.${bord}.but`) }}</p>
      <p><strong>{{ t('recueil.guide.qui') }}</strong> {{ t(`recueil.guide.${bord}.qui`) }}</p>
      <ol class="etapes">
        <li
          v-for="n in 5"
          :key="n"
          :class="{ 'etape--courante': n === courante, 'etape--faite': faites[n - 1] }"
          :aria-current="n === courante ? 'step' : undefined"
        >
          <span class="num">{{ n }}</span>
          <span class="libelle">{{ t(`recueil.guide.etape.${n}`) }}</span>
          <button
            v-if="n <= 4"
            type="button"
            class="aller"
            @click="aller(n)"
          >
            {{ t(`recueil.guide.bouton.${n}`) }}
          </button>
        </li>
      </ol>
      <p
        v-if="revue.type === 'b'"
        class="note"
      >
        {{ t('recueil.guide.autre_porte') }}
      </p>
    </section>
  </div>
</template>

<style scoped>
.guide { display: grid; gap: 0.5rem; justify-items: start; }
.info { display: inline-flex; align-items: center; justify-content: center; width: 1.8rem; height: 1.8rem; border: 1px solid var(--couleur-accent); border-radius: 50%; background: var(--surface); color: var(--couleur-accent); cursor: pointer; padding: 0; }
.panneau { width: 100%; box-sizing: border-box; padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface-douce); }
.panneau h3 { margin: 0 0 0.4rem; font-size: 1rem; }
.panneau p { margin: 0.2rem 0; }
.note { color: var(--texte-secondaire); font-size: 0.85rem; }
.etapes { list-style: none; margin: 0.6rem 0 0; padding: 0; display: grid; gap: 0.35rem; }
@media (max-width: 56.25rem) { .etapes { grid-template-columns: minmax(0, 1fr); } }
.etapes li { display: grid; grid-template-columns: 1.6rem minmax(0, 1fr) auto; gap: 0.6rem; align-items: center; padding: 0.3rem 0.5rem; border-radius: var(--rayon-petit); }
.num { display: inline-flex; align-items: center; justify-content: center; width: 1.5rem; height: 1.5rem; border-radius: 50%; border: 2px solid var(--bordure); font-weight: 700; font-size: 0.85rem; }
.etape--faite .num { border-color: var(--statut-conforme); color: var(--statut-conforme); }
.etape--courante { background: color-mix(in srgb, var(--couleur-accent) 10%, var(--surface)); font-weight: 600; }
.etape--courante .num { border-color: var(--couleur-accent); background: var(--couleur-accent); color: var(--surface); }
.aller { padding: 0.15rem 0.7rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); font: inherit; font-size: 0.875rem; cursor: pointer; white-space: nowrap; }
</style>
