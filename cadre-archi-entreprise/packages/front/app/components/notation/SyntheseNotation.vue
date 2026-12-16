<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PropositionsSynthese from '~/components/notation/PropositionsSynthese.vue'
import { useFormat } from '~/composables/useFormat'
import { useSignalRevue } from '~/composables/useSignalRevue'
import type { SyntheseAdequationApi } from '~/api/adequation.types'
import type { Volet } from '~/composables/useAdequationBrouillon'
import { COULEUR_PRIORITE, type AxeNotation, type SyntheseNotationApi } from '~/utils/notation'
import { nomAffiche } from '~/utils/personnes'

/**
 * Synthèse de l'adéquation dans l'onglet Synthèse de la fiche application (UX-E19, maquette 01) : trois cartes de même hauteur, Poids et état, Adéquation fonctionnelle, Adéquation technique,
 * chacune des deux dernières avec son bouton « Noter » vers le bon onglet. Lecture seule : note, avis, mise à jour et poids viennent de la synthèse d'adéquation du serveur ; la liste des critères et les propositions de l'assistant, de la lecture de la notation.
 */
const props = defineProps<{ id: string; version?: string | null; criticite?: string | null }>()
const emit = defineEmits<{ noter: [volet: Volet] }>()
const { t, n } = useI18n()
const { date } = useFormat()
const { texteSignal } = useSignalRevue()
const api = useApiNotation()
const lue = ref<SyntheseNotationApi | null>(null)
const syn = ref<SyntheseAdequationApi | null>(null)
const erreur = ref(false)
const charger = async (): Promise<void> => {
  try {
    const [notation, adequation] = await Promise.all([api.lireSyntheseNotation({ id: props.id }), api.lireSyntheseAdequation({ id: props.id })])
    lue.value = notation
    syn.value = adequation
    erreur.value = false
  } catch {
    erreur.value = true
  }
}
onMounted(charger)
watch(() => [props.id, props.version], () => void charger())

const cartes = computed(() => (['fonctionnelle', 'technique'] as const).map((volet) => {
  const axe: AxeNotation | undefined = lue.value?.notation[volet === 'technique' ? 'sante' : 'adequation']
  const serveur = syn.value?.[volet]
  const criteres = axe?.proposition.comptes.map((c) => t(`notation.critere.${c.critere}`)).join(', ') ?? ''
  const note = serveur?.note ?? null
  const segments = [1, 2, 3, 4, 5].map((i) => i <= (note ?? 0))
  const total = 3
  return { volet, note, mode: serveur?.mode ?? null, avis: serveur?.avis ?? null, revue: serveur?.revue ?? null, criteres, segments, comptes: axe?.proposition.comptes.length ?? 0, total }
}))
</script>

<template>
  <Erreur
    v-if="erreur"
    @reessayer="charger"
  />
  <div
    v-else-if="lue && syn"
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
          <b v-if="syn.poids.utilisateurs !== null">{{ n(syn.poids.utilisateurs, 'entier') }}</b>
          <span
            v-else
            class="discret"
          >{{ t('notation.synthese.utilisateurs_inconnus') }}</span>
        </dd>
        <dt>{{ t('adequation.synthese.priorite') }}</dt>
        <dd>
          <Pill
            v-if="syn.poids.prioriteRefonte"
            :libelle="t(`notation.priorite.${syn.poids.prioriteRefonte}`)"
            :couleur="COULEUR_PRIORITE[syn.poids.prioriteRefonte as keyof typeof COULEUR_PRIORITE]"
          />
          <Pill
            v-else
            :libelle="t('adequation.synthese.priorite_aucune')"
            couleur="brouillon"
          />
        </dd>
      </dl>
      <p
        v-for="s in syn.fonctionnelle.revue.aRevoir || syn.technique.revue.aRevoir ? syn.poids.signaux : []"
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
        <span class="valeur">{{ c.note ?? t('adequation.symbole.tiret') }}<small>{{ t('adequation.symbole.sur_cinq') }}</small></span>
        <Pill
          v-if="c.note !== null"
          :libelle="t(`adequation.synthese.${c.mode ?? 'proposee'}`)"
          :couleur="c.mode === 'forcee' ? 'attente' : c.mode === 'manuelle' ? 'conforme' : 'brouillon'"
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
        :title="c.avis.texte"
        tabindex="0"
      >
        <b>{{ t('adequation.synthese.avis') }}</b>
        <span class="texte">{{ c.avis.texte }}</span>
      </blockquote>
      <p
        class="pied discret"
      >
        {{ c.revue?.revueLe ? `${c.avis ? t('adequation.synthese.maj', { le: date(c.revue.revueLe), par: nomAffiche(syn.noms, c.avis.par) }) : t('adequation.synthese.maj_sans_auteur', { le: date(c.revue.revueLe) })} · ${t('adequation.synthese.prochaine', { le: date(c.revue.prochaineRevue ?? c.revue.revueLe) })}` : t('adequation.synthese.jamais_mise_a_jour') }}
      </p>
    </Carte>
  </div>
  <!-- Squelette : la place du bloc est réservée avant l'arrivée des données, pour que « Caractéristiques » et le reste ne descendent pas d'un coup (CLS). -->
  <div
    v-else
    class="synthese-notation squelette"
    aria-hidden="true"
    data-testid="synthese-notation-squelette"
  />
</template>

<style scoped>
.synthese-notation { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; align-items: stretch; }
.squelette { min-height: 14rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface-douce); }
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
@media (max-width: 56.25rem) { .avis { grid-template-columns: minmax(0, 1fr); } }
.avis b { font-size: 0.7rem; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.avis .texte { display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.avis:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.pied { margin-top: auto; padding-top: 0.7rem; border-top: 1px solid var(--bordure); }
@media (max-width: 68.75rem) { .synthese-notation { grid-template-columns: minmax(0, 1fr); } .squelette { min-height: 38rem; } }
</style>
