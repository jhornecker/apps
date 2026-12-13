<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PropositionsSynthese from '~/components/notation/PropositionsSynthese.vue'
import { useFormat } from '~/composables/useFormat'
import { useSignalRevue } from '~/composables/useSignalRevue'
import { etatAdequation, type Volet } from '~/utils/fiches/adequation-simulee'
import { COULEUR_PRIORITE, type AxeNotation, type SyntheseNotationApi } from '~/utils/notation'

/**
 * Synthèse de l'adéquation dans l'onglet Synthèse de la fiche application (UX-E19, maquette 01) : trois cartes de même hauteur, Poids et état, Adéquation fonctionnelle, Adéquation technique,
 * chacune des deux dernières avec son bouton « Noter » vers le bon onglet. Lecture seule. SIMULÉ en maquette : l'avis général et la date de mise à jour par onglet.
 */
const props = defineProps<{ id: string; version?: string | null; criticite?: string | null }>()
const emit = defineEmits<{ noter: [volet: Volet] }>()
const { t, n } = useI18n()
const { date } = useFormat()
const { texteSignal } = useSignalRevue()
const api = useApiNotation()
const lue = ref<SyntheseNotationApi | null>(null)
const erreur = ref(false)
const charger = async (): Promise<void> => {
  try {
    lue.value = await api.lireSyntheseNotation({ id: props.id })
    erreur.value = false
  } catch {
    erreur.value = true
  }
}
onMounted(charger)
watch(() => [props.id, props.version], () => void charger())

const cartes = computed(() => (['fonctionnelle', 'technique'] as const).map((volet) => {
  const axe: AxeNotation | undefined = lue.value?.notation[volet === 'technique' ? 'sante' : 'adequation']
  const sim = etatAdequation(props.id)
  const maj = sim.maj[volet]
  const mois = lue.value?.notation.seuils.delaiRevueMois ?? 12
  const prochaine = (le: string): string => { const d = new Date(`${le}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + mois); return d.toISOString().slice(0, 10) }
  const criteres = axe?.proposition.comptes.map((c) => t(`notation.critere.${c.critere}`)).join(', ') ?? ''
  const segments = [1, 2, 3, 4, 5].map((i) => i <= (axe?.retenue ?? 0))
  const total = volet === 'technique' ? 3 : 3
  return { volet, axe, avis: sim.avis[volet], maj, prochaine: maj ? prochaine(maj.le) : null, criteres, segments, comptes: axe?.proposition.comptes.length ?? 0, total }
}))
</script>

<template>
  <Erreur
    v-if="erreur"
    @reessayer="charger"
  />
  <div
    v-else-if="lue"
    class="synthese-notation"
  >
    <Carte :titre="t('adequation.synthese.poids')">
      <dl class="poids">
        <dt>{{ t('adequation.synthese.criticite') }}</dt>
        <dd>
          <Pill
            v-if="criticite"
            :libelle="t(`code.criticite.${criticite}`)"
            couleur="brouillon"
          />
          <span v-else>{{ t('adequation.symbole.tiret') }}</span>
        </dd>
        <dt>{{ t('adequation.synthese.utilisateurs') }}</dt>
        <dd>
          <b v-if="lue.notation.nombreUtilisateurs">{{ n(lue.notation.nombreUtilisateurs.valeur, 'entier') }}</b>
          <span
            v-else
            class="discret"
          >{{ t('notation.synthese.utilisateurs_inconnus') }}</span>
        </dd>
        <dt>{{ t('adequation.synthese.priorite') }}</dt>
        <dd>
          <Pill
            v-if="lue.notation.prioriteRefonte"
            :libelle="t(`notation.priorite.${lue.notation.prioriteRefonte}`)"
            :couleur="COULEUR_PRIORITE[lue.notation.prioriteRefonte]"
          />
          <Pill
            v-else
            :libelle="t('notation.priorite.aucune')"
            couleur="brouillon"
          />
        </dd>
      </dl>
      <p
        v-for="s in lue.notation.revue.aRevoir ? lue.signaux : []"
        :key="`${s.motif}-${s.ref}`"
        class="revoir"
      >
        {{ t('notation.onglet.revue_a_revoir', { motif: texteSignal(s) }) }}
      </p>
      <p
        v-if="lue.assistant.length > 0"
        class="revoir"
      >
        {{ t('assistant.synthese.attend', lue.assistant.length) }}
      </p>
      <p class="pied discret">
        {{ t('adequation.synthese.annuelle') }} ·
        <NuxtLink to="/applications">
          {{ t('adequation.synthese.voir_time') }} {{ t('adequation.symbole.fleche') }}
        </NuxtLink>
      </p>
    </Carte>
    <Carte
      v-for="c in cartes"
      :key="c.volet"
      :titre="t(`adequation.onglet.${c.volet}`)"
    >
      <template #action>
        <button
          type="button"
          class="bouton principal petit"
          @click="emit('noter', c.volet)"
        >
          {{ t('adequation.synthese.noter') }} {{ t('adequation.symbole.fleche') }}
        </button>
      </template>
      <div class="note">
        <span class="valeur">{{ c.axe?.retenue ?? t('adequation.symbole.tiret') }}<small>{{ t('adequation.symbole.sur_cinq') }}</small></span>
        <Pill
          v-if="c.axe?.retenue != null"
          :libelle="t(c.axe.mode === 'forcee' ? 'adequation.synthese.forcee' : 'adequation.synthese.proposee')"
          :couleur="c.axe.mode === 'forcee' ? 'attente' : 'brouillon'"
        />
        <span
          v-else
          class="discret"
        >{{ t('adequation.synthese.aucune_note') }}</span>
      </div>
      <div
        class="barre"
        aria-hidden="true"
      >
        <i
          v-for="(s, i) in c.segments"
          :key="i"
          :class="{ plein: s }"
        />
      </div>
      <p class="discret">
        {{ c.volet === 'fonctionnelle' ? t('adequation.synthese.criteres', { n: c.comptes, total: c.total }) : c.criteres }}
      </p>
      <PropositionsSynthese
        :propositions="lue.assistant"
        :axe="c.volet === 'technique' ? 'sante' : 'adequation'"
      />
      <blockquote
        v-if="c.avis"
        class="avis"
        :title="c.avis"
        tabindex="0"
      >
        <b>{{ t('adequation.synthese.avis') }}</b>
        <span class="texte">{{ c.avis }}</span>
      </blockquote>
      <p
        class="pied discret"
      >
        {{ c.maj ? `${t('adequation.synthese.maj', { le: date(c.maj.le), par: c.maj.par })} · ${t('adequation.synthese.prochaine', { le: date(c.prochaine ?? c.maj.le) })}` : t('adequation.synthese.jamais_mise_a_jour') }}
      </p>
    </Carte>
  </div>
</template>

<style scoped>
.synthese-notation { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; align-items: stretch; }
.synthese-notation > :deep(.carte) { display: flex; flex-direction: column; }
.poids { display: grid; grid-template-columns: auto 1fr; gap: 0.5rem 1rem; align-items: center; margin: 0 0 0.6rem; }
.poids dt { color: var(--texte-secondaire); }
.poids dd { margin: 0; }
.note { display: flex; align-items: baseline; gap: 0.6rem; }
.valeur { font-size: 2rem; font-weight: 700; line-height: 1; }
.valeur small { font-size: 0.9rem; font-weight: 500; color: var(--texte-secondaire); }
.barre { display: flex; gap: 4px; margin: 0.6rem 0; }
.barre i { flex: 1; height: 0.4rem; border-radius: 3px; background: var(--bordure); }
.barre i.plein { background: var(--couleur-accent); }
.discret { margin: 0; color: var(--texte-secondaire); font-size: 0.85rem; }
.revoir { margin: 0 0 0.5rem; padding: 0.45rem 0.7rem; font-size: 0.84rem; color: color-mix(in srgb, var(--statut-attente) 55%, var(--texte)); background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); border-radius: var(--rayon-petit); }
.avis { margin: 0.6rem 0 0; padding: 0.1rem 0 0.1rem 0.8rem; border-left: 3px solid var(--bordure-forte); display: grid; gap: 0.15rem; }
.avis b { font-size: 0.7rem; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.avis .texte { display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.avis:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.pied { margin-top: auto; padding-top: 0.7rem; border-top: 1px solid var(--bordure); }
@media (max-width: 68.75rem) { .synthese-notation { grid-template-columns: minmax(0, 1fr); } }
</style>
