<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiMep } from '~/api/mep'
import ChoixPersonne from '~/components/socle/ChoixPersonne.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { DECISIONS_COMITE, type DecisionComite, type ReleaseApi } from '~/utils/mep'
import { texteErreurMep } from '~/utils/mep-erreur'
import { decoderPersonne, encoderPersonne, libellePersonne, type NomsApi } from '~/utils/personnes'

/**
 * Bloc « Verdict » d'une version (UX-E37) : Acceptée, Acceptée sous réserve, Reportée, Rejetée. La checklist éclaire, elle ne bloque pas. Acceptée et Reportée s'enregistrent
 * d'un clic ; « sous réserve » ouvre les réserves (chacune devient une action suivie de la séance), « Rejetée » la non-conformité obligatoire. Le verdict se refait tant que la séance
 * n'est pas close : le serveur dit s'il est permis (`gestes`, `decidable`) et refuse le reste. « Modifier les réserves » place le focus sur la première réserve.
 */
const props = defineProps<{ release: ReleaseApi; seance: string; peutDecider: boolean; noms: NomsApi }>()
const emit = defineEmits<{ change: []; 'ouvrir-nc': [] }>()
const { t, te } = useI18n()
const { date } = useFormat()
const api = useApiMep()
type Ligne = { libelle: string; responsable: string; echeance: string }
const choix = ref<DecisionComite | null>(props.release.decision)
const reserves = ref<Ligne[]>((props.release.fiche?.reserves ?? []).map((r) => ({ libelle: r.libelle, responsable: encoderPersonne(r.responsable), echeance: r.echeance })))
const intitule = ref('')
const description = ref('')
const bloquante = ref(true)
const erreur = ref('')
const envoi = ref(false)
const modification = ref(false)
const permis = computed(() => props.peutDecider && props.release.decidable)

const envoyer = async (): Promise<void> => {
  if (envoi.value || choix.value === null) return
  envoi.value = true
  erreur.value = ''
  try {
    await api.deciderRelease({
      release: props.release.id, seance: props.seance, decision: choix.value,
      ...(choix.value === 'rejetee' ? { nc: { intitule: intitule.value.trim(), description: description.value.trim(), bloquante: bloquante.value } } : {}),
      ...(choix.value === 'validee_sous_reserve' ? { reserves: reserves.value.map((r) => ({ libelle: r.libelle.trim(), responsable: decoderPersonne(r.responsable), echeance: r.echeance })) } : {}),
    })
    emit('change')
  } catch (e) {
    erreur.value = texteErreurMep(e, t, te)
  } finally {
    envoi.value = false
  }
}
const choisir = async (d: DecisionComite): Promise<void> => {
  choix.value = d
  erreur.value = ''
  if (d === 'validee_sous_reserve' && reserves.value.length === 0) reserves.value.push({ libelle: '', responsable: '', echeance: '' })
  // Les deux verdicts sans saisie complémentaire s'enregistrent d'un clic.
  if (d === 'validee' || d === 'reportee') await envoyer()
}
const formulaire = ref<HTMLFormElement | null>(null)
const modifier = async (): Promise<void> => {
  modification.value = true
  await nextTick()
  formulaire.value?.querySelector('input')?.focus()
}
const complet = computed(() => reserves.value.length > 0 && reserves.value.every((r) => r.libelle.trim() !== '' && r.responsable.trim() !== '' && r.echeance !== ''))
const saisieNc = computed(() => intitule.value.trim() !== '')
// Un verdict « sous réserve » rendu montre ses réserves en liste ; elles se rouvrent par « Modifier les réserves ».
const rendu = computed(() => props.release.decision === 'validee_sous_reserve' && choix.value === 'validee_sous_reserve' && !modification.value)
const editable = computed(() => permis.value && (choix.value === 'validee_sous_reserve' || choix.value === 'rejetee') && !rendu.value)
</script>

<template>
  <section
    class="verdict"
    :data-testid="`verdict-${release.id}`"
  >
    <h4>
      {{ t('mep.comite.verdict.titre') }}
      <span class="aide">· {{ t('mep.comite.verdict.aide') }}</span>
    </h4>
    <div class="barre">
      <span
        class="choix"
        role="group"
        :aria-label="t('mep.comite.verdict.titre')"
      >
        <button
          v-for="d in DECISIONS_COMITE"
          :key="d"
          type="button"
          class="bouton"
          :aria-pressed="choix === d"
          :disabled="!permis || envoi"
          :data-testid="`verdict-${release.id}-${d}`"
          @click="choisir(d)"
        >{{ t(`mep.comite.decision_choix.${d}`) }}</button>
      </span>
      <button
        v-if="peutDecider"
        type="button"
        class="bouton"
        :aria-label="t('mep.comite.nc_ouvrir_release', { version: release.version, initiative: release.initiative })"
        @click="emit('ouvrir-nc')"
      >
        {{ t('mep.comite.ouvrir_nc_version') }}
      </button>
    </div>
    <MessageErreur :message="erreur" />
    <section
      v-if="choix === 'validee_sous_reserve'"
      class="reserves"
    >
      <h5>{{ t('mep.comite.verdict.reserves_titre') }}</h5>
      <ul v-if="!editable">
        <li
          v-for="(r, i) in release.fiche?.reserves ?? []"
          :key="i"
        >
          {{ t('mep.comite.verdict.reserve_ligne', { libelle: r.libelle, responsable: libellePersonne(r.responsable, noms), date: date(r.echeance) }) }}
        </li>
      </ul>
      <p
        v-if="rendu && permis"
        class="boutons"
      >
        <button
          type="button"
          class="bouton"
          data-testid="modifier-reserves"
          @click="modifier"
        >
          {{ t('mep.comite.verdict.reserves_modifier') }}
        </button>
      </p>
      <form
        v-else-if="editable"
        ref="formulaire"
        data-testid="formulaire-reserves"
        @submit.prevent="envoyer"
      >
        <div
          v-for="(r, i) in reserves"
          :key="i"
          class="reserve"
        >
          <label>{{ t('mep.comite.verdict.reserve_libelle') }}
            <input
              v-model="r.libelle"
              type="text"
              maxlength="300"
              required
            >
          </label>
          <label>{{ t('mep.comite.verdict.reserve_responsable') }}
            <ChoixPersonne
              :id="`reserve-${release.id}-${i}`"
              v-model="r.responsable"
              :noms="noms"
            />
          </label>
          <label>{{ t('mep.comite.verdict.reserve_echeance') }}
            <input
              v-model="r.echeance"
              type="date"
              required
            >
          </label>
          <button
            type="button"
            class="bouton petit"
            :aria-label="t('mep.comite.verdict.reserve_retirer', { n: i + 1 })"
            @click="reserves.splice(i, 1)"
          >
            {{ t('mep.fiche.icone_manque') }}
          </button>
        </div>
        <p class="boutons">
          <button
            type="button"
            class="bouton"
            @click="reserves.push({ libelle: '', responsable: '', echeance: '' })"
          >
            {{ t('mep.comite.verdict.reserve_ajouter') }}
          </button>
          <button
            type="submit"
            class="bouton principal"
            :disabled="envoi || !complet"
          >
            {{ t('mep.comite.verdict.enregistrer') }}
          </button>
        </p>
      </form>
    </section>
    <form
      v-if="choix === 'rejetee' && editable"
      class="rejet"
      @submit.prevent="envoyer"
    >
      <label>{{ t('mep.comite.nc_intitule') }}
        <input
          v-model="intitule"
          type="text"
          maxlength="200"
          required
        >
      </label>
      <label>{{ t('mep.comite.nc_description') }}
        <textarea
          v-model="description"
          rows="2"
          maxlength="2000"
        />
      </label>
      <label>{{ t('mep.comite.nc_qualification') }}
        <select v-model="bloquante">
          <option :value="true">{{ t('mep.comite.nc_bloquante') }}</option>
          <option :value="false">{{ t('mep.comite.nc_non_bloquante') }}</option>
        </select>
      </label>
      <p class="aide">
        {{ t('mep.comite.nc_aide') }}
      </p>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi || !saisieNc"
      >
        {{ t('mep.comite.verdict.enregistrer') }}
      </button>
    </form>
    <p class="aide">
      {{ t('mep.comite.verdict.aide_rejet') }}
    </p>
  </section>
</template>

<style scoped>
.verdict { display: grid; gap: 0.6rem; }
h4, h5 { margin: 0; font-size: 0.95rem; }
.aide { color: var(--texte-secondaire); font-size: 0.8125rem; font-weight: 400; margin: 0; }
.barre { display: flex; flex-wrap: wrap; gap: 0.5rem; justify-content: space-between; }
.choix { display: inline-flex; flex-wrap: wrap; gap: 0.5rem; }
.bouton[aria-pressed='true'] { border-color: var(--couleur-accent); color: var(--couleur-accent); font-weight: 700; }
.reserves, .rejet { display: grid; gap: 0.5rem; padding: 0.75rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.reserves ul { margin: 0; padding-inline-start: 1.1rem; list-style: disc; }
.reserve { display: grid; grid-template-columns: 2fr 1.4fr 1fr auto; gap: 0.5rem; align-items: end; margin-block-end: 0.5rem; }
@media (max-width: 56.25rem) { .reserve { grid-template-columns: minmax(0, 1fr); } }
label { display: grid; gap: 0.25rem; font-size: 0.85rem; font-weight: 600; }
input, select, textarea { min-width: 0; padding: 0.4rem 0.6rem; font: inherit; font-weight: 400; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.boutons { display: flex; gap: 0.5rem; justify-content: flex-end; margin: 0; }
</style>
