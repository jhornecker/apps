<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import IdLink from '~/components/socle/IdLink.vue'
import { nomDecideur, optionsDeLArbitrage, type ArbitrageBrut } from '~/utils/geste-decision'
import { lienFiche } from '~/utils/ids'

/**
 * Les points de la séance, un par décision à rendre (UX-E29-F04, PNG `seance`) : la question, qui tranche, les options et la recommandée, avec « Rendre la décision » (ouvre la
 * fiche, où se tranche) et « Retirer de la séance ». Lecture des fiches par `lireFiche` ; les options sont celles du serveur, leurs effets SIMULÉS ne sont pas montrés ici.
 * Durée par point, « Démarrer la séance » et dossier complet ou incomplet n'existent pas encore (non montrés).
 */
type Point = { id: string; titre: string; qui: string; options: number; recommandee: string; avecDecision: boolean; rendue: boolean }
/** Numéro d'ordre parmi les points encore à traiter : un point déjà tranché n'a pas de numéro. */
const numero = (i: number): number => points.value.slice(0, i + 1).filter((p) => !p.rendue).length
const props = defineProps<{ ids: readonly string[]; retrait: boolean; occupe: boolean }>()
const emit = defineEmits<{ retirer: [id: string] }>()
const { t } = useI18n()
const tSeance = (cle: string, p: Record<string, string>): string => t(cle, p)
const api = useApiObjets()
const points = ref<Point[]>([])
const charger = async (): Promise<void> => {
  const lus: Point[] = []
  for (const id of props.ids) {
    try {
      const fiche = await api.lireFiche({ id })
      const o = fiche.objet
      const noms = fiche.noms
      const a = (o['arbitrage'] ?? null) as ArbitrageBrut | null
      const listes = a === null ? null : optionsDeLArbitrage(a)
      lus.push({
        id, titre: String(o['titre'] ?? id), qui: nomDecideur(o['decideur'], noms),
        options: listes === null ? 0 : listes.principales.length + listes.autres.length, recommandee: listes?.principales.find((x) => x.recommandee)?.phrase ?? '',
        avecDecision: a !== null, rendue: o['statut'] === 'acceptee' || o['statut'] === 'rejetee',
      })
    } catch {
      lus.push({ id, titre: id, qui: '', options: 0, recommandee: '', avecDecision: false, rendue: false })
    }
  }
  points.value = lus
}
onMounted(charger)
watch(() => props.ids.join(','), charger)
</script>

<template>
  <ol
    v-if="points.length > 0"
    class="points"
    data-testid="points-seance"
  >
    <li
      v-for="(p, i) in points"
      :key="p.id"
      class="point"
      :class="{ rendue: p.rendue }"
    >
      <span class="rang">{{ p.rendue ? t('geste_decision.seance.fait_symbole') : numero(i) }}</span>
      <div class="corps">
        <p class="titre">
          <b>{{ p.titre }}</b> <IdLink :id="p.id" />
        </p>
        <p class="detail">
          <template v-if="p.rendue">
            {{ t('geste_decision.seance.deja_tranche') }}
          </template>
          <template v-else-if="p.qui">
            {{ t('geste_decision.seance.tranche', { qui: p.qui }) }}
          </template>
          <template v-if="p.avecDecision && !p.rendue">
            · {{ t('geste_decision.seance.options', { n: p.options }, p.options) }}<template v-if="p.recommandee">
              , {{ t('geste_decision.seance.recommandee', { option: p.recommandee }) }}
            </template>
          </template>
        </p>
      </div>
      <NuxtLink
        v-if="!p.rendue"
        :to="lienFiche(p.id)"
        class="bouton ambre"
      >
        {{ t('geste_decision.seance.rendre') }}
      </NuxtLink>
      <button
        v-if="retrait && !p.rendue"
        type="button"
        :disabled="occupe"
        :aria-label="tSeance('seance.retirer_sujet', { id: p.id })"
        @click="emit('retirer', p.id)"
      >
        {{ t('geste_decision.seance.retirer') }}
      </button>
    </li>
  </ol>
</template>

<style scoped>
.points { list-style: none; margin: 0 0 1rem; padding: 0; display: grid; gap: 0.6rem; }
.point { display: grid; grid-template-columns: 1.8rem 1fr auto auto; gap: 0.7rem; align-items: center; padding: 0.7rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.point.rendue { opacity: 0.8; }
.point:not(.rendue) { border-left: 4px solid var(--statut-attente); }
.rang { width: 1.5rem; height: 1.5rem; border-radius: 50%; background: color-mix(in srgb, var(--statut-attente) 18%, var(--surface)); text-align: center; line-height: 1.5rem; font-size: 0.8125rem; font-weight: 700; }
.titre, .detail { margin: 0; }
.detail { color: var(--texte-secondaire); font-size: 0.875rem; }
.bouton, button { font: inherit; padding: 0.3rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; text-decoration: none; }
.ambre { background: var(--statut-attente); border-color: var(--statut-attente); color: var(--couleur-sur-statut); font-weight: 600; }
button:disabled { opacity: 0.55; }
</style>
