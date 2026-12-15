<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiInstances } from '~/api/instances'
import type { PointSeanceApi, SeanceGesteApi } from '~/api/instances.types'
import { pourcentDossier } from '~/composables/useDossierDecision'
import Pill from '~/components/socle/Pill.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import type { Ligne } from '~/utils/tableau'

/**
 * Le jour du comité, on ouvre d'abord la séance (PNG « seance-portes-b ») : un bloc par type de décision (Design Authority, Gate A, Gate B), toujours sur le même modèle
 * (dossier de décision, avancement, action), puis une place pour les autres points. L'avancement est celui du dossier servi par `lireSeanceGeste` (pièces présentes sur attendues).
 * SIMULÉ (maquette) : le type d'une décision se lit sur son titre (« Porte B · … », « Porte A · … », « Design Authority … ») ; le serveur le portera (LLD après validation).
 */
const props = defineProps<{ revue: string; cle: string; retrait: boolean; occupe: boolean }>()
const emit = defineEmits<{ retirer: [id: string]; change: [] }>()
const { t } = useI18n()
const api = useApiInstances()
const seance = ref<SeanceGesteApi | null>(null)
const charger = async (): Promise<void> => {
  try {
    const lue = await api.lireSeanceGeste({ id: props.revue })
    seance.value = Array.isArray(lue.points) ? lue : null
  } catch {
    seance.value = null
  }
}
onMounted(charger)
watch(() => props.cle, charger)

type Type = 'gate_b' | 'gate_a' | 'design_authority' | 'autres'
const typeDe = (p: PointSeanceApi): Type => (/porte\s*b/i.test(p.titre) ? 'gate_b' : /porte\s*a/i.test(p.titre) ? 'gate_a' : /design authority|avis d'architecture/i.test(p.titre) ? 'design_authority' : 'autres')
const ORDRE: readonly Type[] = ['design_authority', 'gate_a', 'gate_b', 'autres']
const rendue = (p: PointSeanceApi): boolean => p.statut === 'acceptee' || p.statut === 'rejetee' || p.statut === 'ajournee'
const pourcent = (p: PointSeanceApi): number => (rendue(p) ? 100 : pourcentDossier(p.dossier.presents, p.dossier.attendus))
const demarrer = async (): Promise<void> => {
  try {
    await api.demarrerSeance({ revue: props.revue })
    emit('change')
  } catch {
    seance.value = null
  }
}
const blocs = computed(() => ORDRE.map((type) => ({ type, points: (seance.value?.points ?? []).filter((p) => typeDe(p) === type) })).filter((b) => b.points.length > 0 || b.type !== 'autres'))
const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'decision', libelle: t('seance.blocs.col_decision') },
  { cle: 'dossier', libelle: t('seance.blocs.col_dossier') },
  { cle: 'avancement', libelle: t('seance.blocs.col_avancement') },
  { cle: 'action', libelle: t('seance.blocs.col_action') },
])
const pt = (l: Ligne): PointSeanceApi => (l as unknown as { p: PointSeanceApi }).p
const pretes = (l: readonly PointSeanceApi[]): number => l.filter((p) => p.dossier.complet || rendue(p)).length
</script>

<template>
  <div
    v-if="seance !== null"
    class="blocs"
    data-testid="blocs-decisions-seance"
  >
    <section
      v-for="b in blocs"
      :key="b.type"
      class="bloc"
      :data-type="b.type"
    >
      <header>
        <h3>{{ t(`seance.blocs.${b.type}`) }}</h3>
        <Pill
          v-if="b.points.length > 0"
          :libelle="t('seance.blocs.pretes', { n: pretes(b.points), total: b.points.length })"
          :couleur="pretes(b.points) === b.points.length ? 'conforme' : 'attente'"
        />
      </header>
      <p
        v-if="b.points.length === 0"
        class="note"
      >
        {{ t('seance.blocs.aucune') }}
      </p>
      <Tableau
        v-else
        :colonnes="colonnes"
        :lignes="b.points.map((p) => ({ id: p.decision, p }))"
        cle-ligne="id"
        lisible
        :classe-ligne="() => 'point-bloc'"
      >
        <template #cell-decision="{ ligne }">
          <strong>{{ pt(ligne).decision }}</strong> {{ pt(ligne).titre }}
        </template>
        <template #cell-dossier="{ ligne }">
          <Pill
            :libelle="rendue(pt(ligne)) ? t('seance.blocs.rendue') : pt(ligne).dossier.complet ? t('seance.blocs.complet') : t('seance.blocs.en_cours')"
            :couleur="rendue(pt(ligne)) || pt(ligne).dossier.complet ? 'conforme' : 'attente'"
          />
        </template>
        <template #cell-avancement="{ ligne }">
          <span class="avance">
            <progress
              :class="{ fini: pourcent(pt(ligne)) === 100 }"
              :value="pourcent(pt(ligne))"
              max="100"
              :aria-label="t('revue.dossier_decision.avancement', { n: pourcent(pt(ligne)) })"
            />
            {{ pourcent(pt(ligne)) }} %
          </span>
        </template>
        <template #cell-action="{ ligne }">
          <span class="actions">
            <button
              v-if="retrait && !rendue(pt(ligne))"
              type="button"
              class="bouton"
              :disabled="occupe"
              :aria-label="t('seance.retirer_sujet', { id: pt(ligne).decision })"
              @click="emit('retirer', pt(ligne).decision)"
            >
              {{ t('geste_decision.seance.retirer') }}
            </button>
            <NuxtLink
              class="bouton"
              :class="{ plein: pt(ligne).dossier.complet && !rendue(pt(ligne)) }"
              :to="`/fiches/${pt(ligne).decision}`"
            >
              {{ rendue(pt(ligne)) ? t('seance.blocs.voir') : pt(ligne).dossier.complet ? t('seance.blocs.rendre') : t('seance.blocs.ouvrir') }}
            </NuxtLink>
          </span>
        </template>
      </Tableau>
    </section>
    <p class="note resume">
      {{ t('geste_decision.seance.avancement', { rendus: String(seance.avancement.rendus), total: String(seance.avancement.total) }) }}
      <button
        v-if="seance.peutDemarrer"
        type="button"
        class="bouton plein"
        :disabled="occupe"
        @click="demarrer"
      >
        {{ t('geste_decision.seance.demarrer') }}
      </button>
    </p>
    <p class="note">
      {{ t('seance.blocs.aide') }}
    </p>
  </div>
</template>

<style scoped>
.blocs { display: grid; gap: 0.75rem; }
.bloc { border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 0.75rem 1rem; background: var(--surface); }
header { display: flex; align-items: center; gap: 0.6rem; margin-bottom: 0.4rem; }
h3 { margin: 0; font-size: 1.05rem; }
.avance { white-space: nowrap; }
.actions { display: flex; flex-wrap: wrap; gap: 0.4rem; }
progress { width: 8rem; height: 0.5rem; accent-color: var(--couleur-accent); vertical-align: middle; }
progress.fini { accent-color: var(--statut-conforme); }
.resume { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
button.bouton { font: inherit; cursor: pointer; margin-right: 0.4rem; }
.note { color: var(--texte-secondaire); font-size: 0.875rem; margin: 0; }
.bouton { padding: 0.3rem 0.8rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); text-decoration: none; white-space: nowrap; }
.bouton.plein { background: var(--couleur-accent); color: var(--surface); }
</style>
