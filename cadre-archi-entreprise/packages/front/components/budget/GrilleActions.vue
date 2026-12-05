<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import IdLink from '~/components/socle/IdLink.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { PrioriteGrille, RefusArbitrageApi, ResultatArbitrageApi } from '~/utils/grille'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * Barre d'actions de la sélection (édition seulement) : « Démarrer en », « Priorité », « Remettre à placer », « Désélectionner ». Une seule
 * commande (`arbitrerInitiatives`) applique le geste à toute la sélection ; le serveur rend le détail (appliquées, refusées) et chaque refus
 * est listé avec son motif. Rien n'est décidé ici.
 */
const props = defineProps<{ exercice: string; selection: readonly string[]; demarrages: readonly string[] }>()
const emit = defineEmits<{ fait: []; effacer: [] }>()
const { t, te } = useI18n()
const api = useApi()
const { envoi, erreur, executer, traduire } = useEnvoi()
const demarrage = ref(props.demarrages[0] ?? '')
const priorite = ref<PrioriteGrille>('p1')
const refusees = ref<readonly RefusArbitrageApi[]>([])
const appliquees = ref(0)
const PRIORITES: readonly PrioriteGrille[] = ['p1', 'p2', 'p3']

const appliquer = async (geste: { priorite?: PrioriteGrille; demarrage?: string | null }): Promise<void> => {
  refusees.value = []
  appliquees.value = 0
  const ok = await executer(async () => {
    const r = await api.ecrire<ResultatArbitrageApi>('commandes/arbitrerInitiatives', 'POST', { exercice: props.exercice, initiatives: [...props.selection], ...geste })
    appliquees.value = r.appliquees.length
    refusees.value = r.refusees
  })
  if (ok) emit('fait')
}
const motif = (r: RefusArbitrageApi): string => traduire({ data: { erreur: { code: r.code, chemin: r.champ } } })
const libelleTrimestre = (q: string): string => t('budget.grille.trimestre', { n: partiesTrimestre(q).trimestre, annee: partiesTrimestre(q).annee })
</script>

<template>
  <section
    class="actions"
    role="region"
    :aria-label="t('budget.grille.actions.etiquette')"
    data-testid="grille-actions"
  >
    <div class="barre">
      <strong>{{ t('budget.grille.actions.selection', { n: selection.length }, selection.length) }}</strong>
      <span class="geste">
        <label>{{ t('budget.grille.actions.demarrer_en') }}
          <select
            v-model="demarrage"
            class="selecteur"
            data-testid="action-trimestre"
          >
            <option
              v-for="q in demarrages"
              :key="q"
              :value="q"
            >{{ libelleTrimestre(q) }}</option>
          </select>
        </label>
        <button
          type="button"
          :disabled="envoi || demarrage === ''"
          data-testid="action-demarrer"
          @click="appliquer({ demarrage })"
        >{{ t('budget.grille.actions.appliquer') }}</button>
      </span>
      <span class="geste">
        <label>{{ t('budget.grille.actions.priorite') }}
          <select
            v-model="priorite"
            class="selecteur"
            data-testid="action-priorite"
          >
            <option
              v-for="p in PRIORITES"
              :key="p"
              :value="p"
            >{{ t(`priorisation.court.${p}`) }}</option>
          </select>
        </label>
        <button
          type="button"
          class="secondaire"
          :disabled="envoi"
          data-testid="action-prioriser"
          @click="appliquer({ priorite })"
        >{{ t('budget.grille.actions.appliquer') }}</button>
      </span>
      <button
        type="button"
        class="secondaire"
        :disabled="envoi"
        data-testid="action-a-placer"
        @click="appliquer({ demarrage: null })"
      >
        {{ t('budget.grille.actions.a_placer') }}
      </button>
      <button
        type="button"
        class="lien"
        data-testid="action-effacer"
        @click="emit('effacer')"
      >
        {{ t('budget.grille.actions.deselectionner') }}
      </button>
    </div>
    <MessageErreur :message="erreur" />
    <p
      v-if="appliquees > 0 || refusees.length > 0"
      class="resultat"
      role="status"
      data-testid="action-resultat"
    >
      {{ t('budget.grille.actions.appliquees', { n: appliquees }, appliquees) }}
    </p>
    <ul
      v-if="refusees.length > 0"
      class="refus"
      data-testid="action-refus"
    >
      <li
        v-for="r in refusees"
        :key="r.initiative"
      >
        <IdLink :id="r.initiative" />
        <span>{{ te(`budget.grille.refus.${r.code}`) ? t(`budget.grille.refus.${r.code}`) : motif(r) }}</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.actions { display: grid; gap: 0.5rem; padding: 0.6rem 1rem; background: var(--grille-selection); border: 1px solid var(--bordure-forte); border-radius: var(--rayon); }
.barre { display: flex; align-items: center; flex-wrap: wrap; gap: 0.6rem 1.25rem; }
.geste { display: inline-flex; align-items: center; gap: 0.4rem; }
label { display: inline-flex; align-items: center; gap: 0.4rem; }
button { font: inherit; padding: 0.3rem 0.9rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button.secondaire { background: var(--surface); color: var(--couleur-accent); }
button.lien { border: 0; background: none; color: var(--couleur-accent); text-decoration: underline; padding: 0.3rem 0; }
button:disabled { opacity: 0.6; cursor: not-allowed; }
.resultat { margin: 0; }
.refus { margin: 0; padding-left: 1.25rem; display: grid; gap: 0.15rem; }
</style>
