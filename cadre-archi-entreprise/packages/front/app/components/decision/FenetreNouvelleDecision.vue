<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiInstances } from '~/api/instances'
import { useApiObjets } from '~/api/objets'
import { useApiRevues } from '~/api/revues'
import ChoixPersonne from '~/components/socle/ChoixPersonne.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import PiedDialogue from '~/components/socle/PiedDialogue.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { lienFiche } from '~/utils/ids'
import { decoderPersonne } from '~/utils/personnes'

/**
 * « Nouvelle décision à rendre » (UX-E29-F01, PNG `formulaire-decision`) : trois choses à écrire (la décision, qui décide, les options en une phrase chacune), Cadre déduit le
 * reste. À la création : brouillon d'arbitrage, lecture de chaque phrase par le serveur (`comprendreOptionDecision`, effet structuré revalidé par le code, jamais écrit par
 * le modèle), options enregistrées (`definirOptionsDecision`), puis soumission. « Proposer avec l'assistant » se fait sur la fiche, une fois les initiatives liées.
 */
type Ligne = { cle: number; phrase: string }
const emit = defineEmits<{ ferme: [] }>()
const { t } = useI18n()
const api = useApiObjets()
const apiInstances = useApiInstances()
const apiRevues = useApiRevues()
const { erreur, executer, envoi } = useEnvoi({ generique: 'geste_decision.creer.erreur' })

const question = ref('')
const decideur = ref('')
let compteur = 0
const lignes = ref<Ligne[]>([{ cle: compteur++, phrase: '' }, { cle: compteur++, phrase: '' }])
const recommandee = ref<number | null>(null)
const facultatif = ref(false)
const echeance = ref('')
const document = ref('')

const remplies = computed(() => lignes.value.filter((l) => l.phrase.trim() !== ''))
const valide = computed(() => question.value.trim() !== '' && decideur.value !== '' && remplies.value.length >= 2)
const ajouter = (): void => { lignes.value = [...lignes.value, { cle: compteur++, phrase: '' }] }
const retirer = (cle: number): void => { lignes.value = lignes.value.filter((l) => l.cle !== cle) }

const corps = (): string => [
  question.value.trim(),
  ...(echeance.value === '' ? [] : ['', `Date limite : ${echeance.value}`]),
  ...(document.value.trim() === '' ? [] : ['', `Document : ${document.value.trim()}`]),
].join('\n')

const creer = async (): Promise<void> => {
  if (!valide.value) return
  let id = ''
  const ok = await executer(async () => {
    const r = (await api.executerCommande<{ id?: string; decision?: { id?: string } }>('redigerBrouillonDecision', {
      typeDecision: 'arbitrage', titre: question.value.trim(), decideur: decoderPersonne(decideur.value), corps: corps(),
    }))
    id = r.id ?? r.decision?.id ?? ''
    if (id === '') return
    const options = []
    for (const l of remplies.value) {
      const c = await apiInstances.comprendreOptionDecision({ id, phrase: l.phrase.trim() })
      options.push({ titre: c.titre, resume: c.titre === l.phrase.trim() ? '' : l.phrase.trim().slice(0, 300), recommandee: l.cle === recommandee.value, effet: c.effet, accepte: c.accepte, origine: c.origine })
    }
    await apiRevues.definirOptionsDecision({ decision: id, options })
    await api.executerCommande('soumettreDecision', { id })
  })
  if (ok && id !== '') {
    emit('ferme')
    await navigateTo(lienFiche(id))
  } else if (ok) emit('ferme')
}
</script>

<template>
  <Dialogue
    :titre="t('geste_decision.creer.titre')"
    variante="simple"
    largeur="large"
    soumettre
    @ferme="emit('ferme')"
    @soumet="creer"
  >
    <p class="aide">
      {{ t('geste_decision.creer.intro') }}
    </p>
    <label class="champ">
      <b>{{ t('geste_decision.creer.decision') }}</b>
      <textarea
        v-model="question"
        rows="2"
        :placeholder="t('geste_decision.creer.decision_ph')"
        data-testid="nouvelle-question"
      />
    </label>
    <div class="champ">
      <label for="nouvelle-decideur"><b>{{ t('geste_decision.creer.qui') }}</b></label>
      <ChoixPersonne
        id="nouvelle-decideur"
        v-model="decideur"
      />
    </div>
    <div class="champ">
      <b>{{ t('geste_decision.creer.options') }}</b> <span class="aide">· {{ t('geste_decision.creer.options_aide') }}</span>
      <div
        v-for="(l, i) in lignes"
        :key="l.cle"
        class="option"
      >
        <span class="num">{{ i + 1 }}</span>
        <div class="saisie">
          <input
            v-model="l.phrase"
            type="text"
            :aria-label="`${t('geste_decision.creer.option_ph')} ${i + 1}`"
            :placeholder="t('geste_decision.creer.option_ph')"
            :data-testid="`option-${i + 1}`"
          >
        </div>
        <button
          type="button"
          class="reco"
          :class="{ on: recommandee === l.cle }"
          :aria-pressed="recommandee === l.cle"
          @click="recommandee = recommandee === l.cle ? null : l.cle"
        >
          {{ recommandee === l.cle ? t('geste_decision.creer.recommandee') : t('geste_decision.creer.recommander') }}
        </button>
        <button
          v-if="lignes.length > 2"
          type="button"
          class="petit"
          :aria-label="t('geste_decision.creer.retirer_option', { n: i + 1 })"
          @click="retirer(l.cle)"
        >
          {{ t('geste_decision.symbole.croix') }}
        </button>
      </div>
      <div class="barre">
        <button
          type="button"
          class="lien"
          @click="ajouter"
        >
          {{ t('geste_decision.creer.ajouter') }}
        </button>
      </div>
    </div>
    <button
      type="button"
      class="lien"
      :aria-expanded="facultatif"
      @click="facultatif = !facultatif"
    >
      {{ facultatif ? t('geste_decision.creer.facultatif_ouvert') : t('geste_decision.creer.facultatif') }}
    </button>
    <div
      v-if="facultatif"
      class="champ facultatif"
    >
      <label>{{ t('geste_decision.creer.echeance') }} <input
        v-model="echeance"
        type="date"
        min="1900-01-01"
        max="9999-12-31"
      ></label>
      <label>{{ t('geste_decision.creer.document') }} <input
        v-model="document"
        type="url"
      ></label>
    </div>
    <MessageErreur :message="erreur" />
    <template #pied>
      <PiedDialogue
        :valider="t('geste_decision.creer.creer')"
        :envoi="envoi || !valide"
        @annule="emit('ferme')"
      />
    </template>
  </Dialogue>
</template>

<style scoped>
.aide { color: var(--texte-secondaire); font-size: 0.875rem; margin: 0; }
.champ { display: grid; gap: 0.35rem; margin-top: 0.9rem; }
@media (max-width: 56.25rem) { .champ { grid-template-columns: minmax(0, 1fr); } }
textarea, input[type='text'], input[type='date'], input[type='url'] { font: inherit; width: 100%; padding: 0.45rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.option { display: grid; grid-template-columns: 1.6rem 1fr auto auto; gap: 0.6rem; align-items: start; }
.num { width: 1.4rem; height: 1.4rem; margin-top: 0.3rem; border-radius: 50%; background: color-mix(in srgb, var(--texte-secondaire) 15%, var(--surface)); text-align: center; font-size: 0.8125rem; line-height: 1.4rem; }
.barre { display: flex; gap: 0.8rem; align-items: center; flex-wrap: wrap; margin-top: 0.3rem; }
button { font: inherit; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); padding: 0.25rem 0.7rem; cursor: pointer; }
button.lien { border: 0; background: none; color: var(--texte-secondaire); text-decoration: underline; padding: 0; width: fit-content; }
button.reco { margin-top: 0.3rem; border-radius: 999px; font-size: 0.8125rem; white-space: nowrap; }
button.reco.on { border-color: var(--statut-conforme); color: var(--statut-conforme); background: color-mix(in srgb, var(--statut-conforme) 12%, var(--surface)); }
button.petit { margin-top: 0.3rem; padding: 0.1rem 0.5rem; }
button:disabled { opacity: 0.55; cursor: not-allowed; }
.facultatif { grid-template-columns: repeat(auto-fit, minmax(min(14rem, 100%), 1fr)); }
.facultatif label { display: grid; gap: 0.2rem; font-size: 0.875rem; color: var(--texte-secondaire); }
@media (max-width: 56.25rem) { .facultatif label { grid-template-columns: minmax(0, 1fr); } }
</style>
