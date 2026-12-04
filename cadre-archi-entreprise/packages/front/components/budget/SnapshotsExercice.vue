<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ComparaisonSnapshot from '~/components/budget/ComparaisonSnapshot.vue'
import DialogueActer from '~/components/budget/DialogueActer.vue'
import DialogueRestauration from '~/components/budget/DialogueRestauration.vue'
import Auteur from '~/components/socle/Auteur.vue'
import Carte from '~/components/socle/Carte.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import Pill from '~/components/socle/Pill.vue'
import { useFormatSnapshot } from '~/composables/useFormatSnapshot'
import type { ComparaisonSnapshotApi, ListeSnapshotsApi, ResultatRestaurationApi, ResumeSnapshotApi } from '~/utils/budget'

/**
 * Onglet « Snapshots » de la page Budget (maquette 32) : la liste du plus récent au plus ancien (nom, pastilles de travail / auto /
 * officiel / acté, auteur, date, nombre d'initiatives, âge) avec Comparer, Restaurer et Acter en décision, puis le panneau de
 * comparaison à la version courante. Ce que chaque snapshot permet (`restaurable`, `actable`) est annoncé par le serveur ; en mode
 * lecture, Restaurer et Acter sont grisés (masque d'affichage : le serveur reste l'autorité).
 */
const props = defineProps<{ liste: ListeSnapshotsApi; annee: number; libelle: (code: string) => string; edition: boolean }>()
const emit = defineEmits<{ change: [message: string]; echec: [message: string] }>()
const { t } = useI18n()
const api = useApi()
const { nom, quand, age } = useFormatSnapshot()

const choisi = ref<string>('')
const comparaison = ref<ComparaisonSnapshotApi | undefined>(undefined)
const etatComparaison = ref<'repos' | 'chargement' | 'erreur'>('repos')
const restaurer = ref<ResumeSnapshotApi | undefined>(undefined)
const acter = ref<ResumeSnapshotApi | undefined>(undefined)

const comparer = async (id: string): Promise<void> => {
  choisi.value = id
  etatComparaison.value = 'chargement'
  try {
    const lu = await api.lire<ComparaisonSnapshotApi>(`budget/snapshots/${encodeURIComponent(id)}/comparaison`)
    // Réponse périmée (un autre snapshot a été choisi entre-temps) : ignorée.
    if (choisi.value !== id) return
    comparaison.value = lu
    etatComparaison.value = 'repos'
  } catch {
    if (choisi.value === id) etatComparaison.value = 'erreur'
  }
}
// Par défaut, le dernier snapshot est comparé (maquette 32) ; une liste relue (nouveau snapshot, restauration) relit la comparaison choisie.
const initialiser = (): void => {
  const cible = props.liste.snapshots.some((s) => s.id === choisi.value) ? choisi.value : (props.liste.snapshots[0]?.id ?? '')
  if (cible !== '') void comparer(cible)
  else comparaison.value = undefined
}
onMounted(initialiser)
watch(() => props.liste, initialiser)

const restauree = (r: ResultatRestaurationApi): void => {
  const nomRestaure = restaurer.value === undefined ? '' : nom(restaurer.value)
  restaurer.value = undefined
  emit('change', t('budget.restauration.faite', { nom: nomRestaure, enveloppes: r.enveloppes, initiatives: r.initiatives }))
}
const restaurationPartielle = (auto: string, echec: string): void => {
  restaurer.value = undefined
  emit('echec', t('budget.restauration.partielle', { auto, echec }))
}
const actee = (d: { id: string }): void => {
  emit('change', t('budget.acter.faite', { id: d.id }))
}
const grise = (s: ResumeSnapshotApi, droit: boolean): boolean => !props.edition || !droit || s.officiel
</script>

<template>
  <div class="snapshots">
    <Carte :titre="t('budget.snapshot.titre')">
      <template #action>
        <small class="aide">{{ t('budget.snapshot.ordre') }}</small>
      </template>
      <EtatVide
        v-if="liste.snapshots.length === 0"
        :titre="t('budget.snapshot.vide_titre')"
        :texte="t('budget.snapshot.vide_texte')"
      />
      <ul
        v-else
        class="liste"
      >
        <li
          v-for="s in liste.snapshots"
          :key="s.id"
          class="snap"
          :class="{ choisi: s.id === choisi }"
          :data-snapshot="s.id"
        >
          <div>
            <span class="nom">{{ nom(s) }}</span>
            <Pill
              v-if="s.nature === 'manuel' && !s.acte"
              :libelle="t('budget.snapshot.pastille.travail')"
              couleur="brouillon"
              data-testid="pastille-travail"
            />
            <Pill
              v-if="s.officiel"
              :libelle="t('budget.snapshot.pastille.officiel')"
              couleur="accent"
              data-testid="pastille-officiel"
            />
            <Pill
              v-if="s.nature !== 'manuel'"
              :libelle="t('budget.snapshot.pastille.auto')"
              couleur="brouillon"
              data-testid="pastille-auto"
            />
            <Pill
              v-if="s.acte"
              :libelle="t('budget.snapshot.pastille.acte', { decision: s.acte.decision })"
              couleur="conforme"
              data-testid="pastille-acte"
            />
            <p class="meta">
              <template v-if="s.officiel">
                {{ quand(s) }} · {{ t('budget.snapshot.officiel_aide') }}
              </template>
              <template v-else>
                <Auteur :nom="s.auteur" /> · {{ quand(s) }}<template v-if="s.nbInitiatives > 0">
                  · {{ t('budget.snapshot.initiatives', { n: s.nbInitiatives }, s.nbInitiatives) }}
                </template> · {{ age(s.ageJours) }}
              </template>
            </p>
          </div>
          <div class="gestes">
            <button
              type="button"
              class="bouton petit"
              data-geste="comparer"
              @click="comparer(s.id)"
            >
              {{ t('budget.snapshot.comparer') }}
            </button>
            <button
              v-if="s.restaurable || !s.officiel"
              type="button"
              class="bouton petit"
              data-geste="restaurer"
              :disabled="grise(s, s.restaurable)"
              :title="edition ? undefined : t('budget.snapshot.lecture')"
              @click="restaurer = s"
            >
              {{ t('budget.snapshot.restaurer') }}
            </button>
            <button
              v-if="s.actable"
              type="button"
              class="bouton petit"
              data-geste="acter"
              :disabled="grise(s, s.actable)"
              :title="edition ? undefined : t('budget.snapshot.lecture')"
              @click="acter = s"
            >
              {{ t('budget.snapshot.acter') }}
            </button>
          </div>
        </li>
      </ul>
      <p class="note">
        {{ t('budget.snapshot.note_purge') }}
      </p>
    </Carte>
    <div class="comparaison">
      <Chargement v-if="etatComparaison === 'chargement' && comparaison === undefined" />
      <Erreur
        v-else-if="etatComparaison === 'erreur'"
        :texte="t('budget.compare.erreur')"
        @reessayer="comparer(choisi)"
      />
      <ComparaisonSnapshot
        v-else-if="comparaison"
        :comparaison="comparaison"
        :annee="annee"
        :libelle="libelle"
      />
    </div>
    <DialogueRestauration
      v-if="restaurer"
      :snapshot="restaurer"
      @fait="restauree"
      @partielle="restaurationPartielle"
      @ferme="restaurer = undefined"
    />
    <DialogueActer
      v-if="acter"
      :snapshot="acter"
      :annee="annee"
      @fait="actee"
      @ferme="acter = undefined"
    />
  </div>
</template>

<style scoped>
.snapshots { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 32rem), 1fr)); gap: 1.1rem; align-items: start; }
.aide { color: var(--texte-secondaire); }
.liste { list-style: none; margin: 0 -1.5rem; padding: 0; }
.snap { display: grid; grid-template-columns: 1fr auto; gap: 0.3rem 1rem; align-items: center; padding: 0.9rem 1.5rem; border-top: 1px solid var(--bordure); }
.snap.choisi { background: var(--surface-douce); }
.nom { font-weight: 700; margin-right: 0.4rem; }
.meta { margin: 0.25rem 0 0; color: var(--texte-secondaire); font-size: 0.82rem; }
.gestes { display: flex; flex-wrap: wrap; gap: 0.45rem; justify-content: flex-end; }
.note { margin: 0.9rem 0 0; padding-top: 0.9rem; border-top: 1px solid var(--bordure); color: var(--texte-secondaire); font-size: 0.82rem; }
</style>
