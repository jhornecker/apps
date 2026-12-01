<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'
import type { AdherenceApi, MatriceAdherencesApi } from '~/utils/adherences'

/**
 * Panneau latéral d'une paire d'initiatives : les deux initiatives, les signaux détaillés, le score, la proposition de l'assistant (un
 * brouillon qui ne crée rien) et les actions : créer la dépendance, proposer un arbitrage, marquer doublon, marquer voisinage, générer la
 * note. Les effets sont ceux de `qualifierAdherence` ; le serveur contrôle les rôles, le front ne fait que masquer.
 */
const props = defineProps<{ matrice: MatriceAdherencesApi; a: string; b: string; adherence: AdherenceApi | undefined }>()
const emit = defineEmits<{ ferme: []; change: [] }>()
const { t, te } = useI18n()
const api = useApi()
const { aRole } = useSession()

const titre = (id: string): string => props.matrice.initiatives.find((i) => i.id === id)?.titre ?? id
const peutQualifier = computed(() => aRole('architecte') || aRole('porteur'))
const peutNote = computed(() => aRole('architecte'))
const petite = computed(() => (props.a <= props.b ? props.a : props.b))
const occupe = ref(false)
const erreur = ref('')
const info = ref<string[]>([])
const options = ref<readonly { code: string; initiative: string; vers: string | null }[]>([])
const proposition = ref<{ qualification: string; justification: string } | null>(null)
const raisonProposition = ref('')
const formulaireDependance = ref(false)
const sens = ref<'a_depend_de_b' | 'b_depend_de_a'>('a_depend_de_b')
const nature = ref('fin_debut')
const criticite = ref('bloquante')
const justification = ref('')

watch(() => [props.a, props.b], () => {
  erreur.value = ''
  info.value = []
  options.value = []
  proposition.value = null
  raisonProposition.value = ''
  formulaireDependance.value = false
})

const messageErreur = (e: unknown): string => {
  const err = lireErreurApi(e)
  return te(`erreur.${err.code}`) ? t(`erreur.${err.code}`, { champ: err.chemin ?? '' }) : t('erreur.generique')
}

type ResultatQualification = {
  decision: { id: string } | null
  inscrite: boolean
  dependance: { cycle: readonly string[] | null } | null
  options: readonly { code: string; initiative: string; vers: string | null }[]
}

const qualifier = async (qualification: string, extra: Record<string, unknown> = {}): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  info.value = []
  options.value = []
  try {
    const r = await api.ecrire<ResultatQualification>('commandes/qualifierAdherence', 'POST', { a: props.a, b: props.b, qualification, ...extra })
    info.value = [t('adherences.qualification_faite', { qualification: t(`adherences.qualification.${qualification}`) })]
    if (r.dependance?.cycle) info.value.push(t('adherences.qualification_cycle', { chemin: r.dependance.cycle.join(' → ') }))
    if (r.decision) info.value.push(t('adherences.qualification_conflit', { id: r.decision.id }), t(r.inscrite ? 'adherences.qualification_conflit_inscrit' : 'adherences.qualification_conflit_non_inscrit'))
    options.value = r.options
    formulaireDependance.value = false
    emit('change')
  } catch (e) {
    erreur.value = messageErreur(e)
  } finally {
    occupe.value = false
  }
}

const creerDependance = (): Promise<void> =>
  qualifier('dependance', { sens: sens.value, nature: nature.value, criticite: criticite.value, ...(justification.value.trim() === '' ? {} : { justification: justification.value.trim() }) })

const demanderProposition = async (): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  try {
    const r = await api.ecrire<{ proposition: { qualification: string; justification: string } | null; raison: string | null }>('commandes/proposerQualificationAdherence', 'POST', { a: props.a, b: props.b })
    proposition.value = r.proposition
    if (r.proposition === null) raisonProposition.value = r.raison === 'indisponible' ? t('adherences.proposition_indisponible') : t('adherences.proposition_inactive')
    else raisonProposition.value = ''
  } catch (e) {
    erreur.value = messageErreur(e)
  } finally {
    occupe.value = false
  }
}

const appliquerProposition = (): void => {
  const q = proposition.value?.qualification
  if (q === undefined) return
  if (q === 'dependance') formulaireDependance.value = true
  else void qualifier(q)
}

const noteFaite = ref('')
const genererNote = async (): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  noteFaite.value = ''
  try {
    const r = await api.ecrire<{ version: number; piece: { nom: string } }>('commandes/genererNoteArbitrage', 'POST', { a: props.a, b: props.b })
    noteFaite.value = t('adherences.note_faite', { version: r.version, initiative: petite.value, nom: r.piece.nom })
  } catch (e) {
    erreur.value = messageErreur(e)
  } finally {
    occupe.value = false
  }
}
</script>

<template>
  <Carte :titre="t('adherences.panneau_titre', { a, b })">
    <template #action>
      <button
        type="button"
        class="lien"
        :aria-label="t('adherences.panneau_fermer')"
        @click="emit('ferme')"
      >
        {{ t('adherences.croix') }}
      </button>
    </template>
    <p class="initiatives">
      <IdLink
        :id="a"
        :titre="titre(a)"
      /><br>
      <IdLink
        :id="b"
        :titre="titre(b)"
      />
    </p>
    <template v-if="adherence">
      <p class="score">
        {{ t('adherences.panneau_score', { score: adherence.score, seuil: matrice.seuil }) }}
        <Pill
          :libelle="t(`adherences.etat.${adherence.etat}`)"
          :couleur="adherence.etat === 'qualifiee' ? 'conforme' : 'attente'"
        />
        <Pill
          v-if="adherence.entrePortefeuilles"
          :libelle="t('adherences.panneau_entre_portefeuilles')"
          couleur="brouillon"
        />
      </p>
      <p v-if="adherence.qualification">
        {{ t('adherences.panneau_qualification') }} : <strong>{{ t(`adherences.qualification.${adherence.qualification}`) }}</strong>
        <span
          v-if="adherence.qualifiee"
          class="discret"
        > · {{ t('adherences.panneau_qualifie_par', { par: adherence.qualifiee.qualifiePar, date: adherence.qualifiee.date }) }}</span>
      </p>
      <p v-if="adherence.qualifiee?.decision">
        {{ t('adherences.panneau_decision') }} : <IdLink :id="adherence.qualifiee.decision" />
      </p>
      <h3>{{ t('adherences.panneau_signaux') }}</h3>
      <ul
        v-if="adherence.signaux.length > 0"
        class="signaux"
      >
        <li
          v-for="s in adherence.signaux"
          :key="s.code"
        >
          <strong>{{ t(`adherences.signal.${s.code}`) }}</strong> <span class="discret">({{ t('adherences.poids', { n: s.poids }) }})</span>
          <span class="elements"> {{ s.elements.join(', ') }}</span>
        </li>
      </ul>
      <p
        v-else
        class="discret"
      >
        {{ t('adherences.panneau_aucun_signal') }}
      </p>
      <p
        v-if="adherence.lotA && adherence.lotB && (adherence.lotA !== adherence.a || adherence.lotB !== adherence.b)"
        class="discret"
      >
        {{ t('adherences.panneau_lots', { a: adherence.lotA, b: adherence.lotB }) }}
      </p>
    </template>
    <p
      v-else
      class="discret"
    >
      {{ t('adherences.panneau_aucun_signal') }}
    </p>

    <h3>{{ t('adherences.actions') }}</h3>
    <p
      v-if="!peutQualifier"
      class="discret"
    >
      {{ t('adherences.lecture_seule') }}
    </p>
    <template v-else>
      <div class="actions">
        <button
          type="button"
          :disabled="occupe"
          @click="formulaireDependance = !formulaireDependance"
        >
          {{ t('adherences.action_dependance') }}
        </button>
        <button
          type="button"
          :disabled="occupe"
          @click="qualifier('conflit')"
        >
          {{ t('adherences.action_conflit') }}
        </button>
        <button
          type="button"
          :disabled="occupe"
          @click="qualifier('doublon')"
        >
          {{ t('adherences.action_doublon') }}
        </button>
        <button
          type="button"
          :disabled="occupe"
          @click="qualifier('voisinage')"
        >
          {{ t('adherences.action_voisinage') }}
        </button>
        <button
          type="button"
          :disabled="occupe"
          @click="demanderProposition"
        >
          {{ t('adherences.action_proposition') }}
        </button>
        <button
          v-if="peutNote"
          type="button"
          class="principale"
          :disabled="occupe"
          @click="genererNote"
        >
          {{ t('adherences.action_note') }}
        </button>
      </div>
      <form
        v-if="formulaireDependance"
        class="dependance"
        @submit.prevent="creerDependance"
      >
        <label>{{ t('adherences.dependance_sens') }}
          <select v-model="sens">
            <option value="a_depend_de_b">{{ t('adherences.dependance_sens_a', { a, b }) }}</option>
            <option value="b_depend_de_a">{{ t('adherences.dependance_sens_b', { a, b }) }}</option>
          </select></label>
        <label>{{ t('adherences.dependance_nature') }}
          <select v-model="nature">
            <option
              v-for="n in ['fin_debut', 'debut_debut']"
              :key="n"
              :value="n"
            >{{ t(`lots.nature.${n}`) }}</option>
          </select></label>
        <label>{{ t('adherences.dependance_criticite') }}
          <select v-model="criticite">
            <option
              v-for="c in ['bloquante', 'souhaitable']"
              :key="c"
              :value="c"
            >{{ t(`lots.criticite.${c}`) }}</option>
          </select></label>
        <label>{{ t('adherences.dependance_justification') }}
          <input
            v-model="justification"
            type="text"
            maxlength="1000"
          ></label>
        <div class="actions">
          <button
            type="submit"
            class="principale"
            :disabled="occupe"
          >
            {{ occupe ? t('adherences.occupe') : t('adherences.dependance_valider') }}
          </button>
          <button
            type="button"
            @click="formulaireDependance = false"
          >
            {{ t('adherences.annuler') }}
          </button>
        </div>
      </form>
    </template>

    <p
      v-if="raisonProposition"
      role="status"
      class="discret"
    >
      {{ raisonProposition }}
    </p>
    <section
      v-if="proposition"
      class="proposition"
    >
      <h3>{{ t('adherences.proposition_titre') }}</h3>
      <p>
        <strong>{{ t(`adherences.qualification.${proposition.qualification}`) }}</strong>
      </p>
      <p>{{ proposition.justification }}</p>
      <button
        v-if="peutQualifier"
        type="button"
        :disabled="occupe"
        @click="appliquerProposition"
      >
        {{ t('adherences.proposition_appliquer') }}
      </button>
    </section>

    <p
      v-for="m in info"
      :key="m"
      role="status"
    >
      {{ m }}
    </p>
    <template v-if="options.length > 0">
      <p>{{ t('adherences.qualification_doublon') }}</p>
      <ul>
        <li
          v-for="o in options"
          :key="o.code + o.initiative"
        >
          {{ t(`adherences.option_${o.code}`, { initiative: o.initiative, vers: o.vers ?? '' }) }}
        </li>
      </ul>
    </template>
    <p
      v-if="noteFaite"
      role="status"
    >
      {{ noteFaite }}
    </p>
    <p
      v-if="erreur"
      role="alert"
      class="erreur"
    >
      {{ erreur }}
    </p>
  </Carte>
</template>

<style scoped>
h3 { font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--texte-secondaire); margin: 1rem 0 0.4rem; }
.initiatives { line-height: 1.7; margin: 0 0 0.5rem; }
.score { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; font-weight: 600; }
.discret { color: var(--texte-secondaire); font-size: 0.875rem; }
.signaux { margin: 0; padding-left: 1.1rem; display: grid; gap: 0.3rem; }
.elements { font-family: var(--police-mono); font-size: 0.8rem; color: var(--texte-secondaire); }
.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.actions button, .proposition button { padding: 0.4rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
.actions button.principale { background: var(--couleur-accent); color: var(--couleur-sur-accent); border-color: var(--couleur-accent); }
.actions button:disabled, .proposition button:disabled { opacity: 0.6; cursor: default; }
.dependance { display: grid; gap: 0.6rem; margin-top: 0.75rem; }
.dependance label { display: grid; gap: 0.2rem; font-size: 0.85rem; }
.dependance select, .dependance input { padding: 0.3rem 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.proposition { background: var(--surface-douce); border-radius: var(--rayon); padding: 0.6rem 0.9rem; margin-top: 0.75rem; }
.lien { text-decoration: none; background: none; border: 0; cursor: pointer; font-size: 1.2rem; color: var(--texte-secondaire); }
.erreur { color: var(--statut-ecart); }
</style>
