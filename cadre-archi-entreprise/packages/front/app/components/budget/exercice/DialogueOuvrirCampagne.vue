<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Chargement from '~/components/socle/Chargement.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import InterrupteurChoix from '~/components/socle/InterrupteurChoix.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { DEBUTS, estTypeOuverture, parametresOuverture, periodeDuChoix, requeteApercu, TYPES_OUVERTURE, type ApercuOuvertureApi, type TypeOuverture } from '~/utils/exercice-campagnes'

/**
 * « Ouvrir une campagne » (F16, RG-VEX-06) : type et période, portefeuilles cochés (pré-cochés par le serveur : ceux de la dernière campagne de même durée), calcul de
 * la base et conflit rendus par `previsualiserOuvertureCampagne` (`GET .../apercu-ouverture`), puis la commande `ouvrirCampagne`. Le front ne calcule rien.
 */
const props = defineProps<{
  exercice: string
  titre: string
  empreinte: string | undefined
  portefeuilles: readonly string[]
  libelle: (code: string) => string
  initial: { type: TypeOuverture; debut: number }
}>()
const emit = defineEmits<{ ferme: []; ouverte: [campagne: string] }>()
const { t } = useI18n()
const api = useApiBudget()
const { formaterK } = useFormatBudget()
const { envoi, erreur, executer, dire } = useEnvoi()

const type = ref<TypeOuverture>(props.initial.type)
const debut = ref(props.initial.debut)
/** Portefeuilles cochés ; `null` : ceux que le serveur propose (à l'ouverture et à chaque changement de type). */
const choisis = ref<string[] | null>(null)
const apercu = ref<ApercuOuvertureApi | undefined>(undefined)
const chargement = ref(false)
let chargeePour = ''

const types = computed(() => TYPES_OUVERTURE.map((cle) => ({ cle, libelle: t(`budget.exercice_campagnes.dialogue.types.${cle}`) })))
const periodes = computed(() => DEBUTS[type.value].map((d) => ({ cle: String(d), libelle: t(`budget.periode_campagne.${periodeDuChoix(type.value, d)}`) })))
const choisirType = (v: string): void => {
  if (!estTypeOuverture(v)) return
  const nouveau = v
  type.value = nouveau
  if (!DEBUTS[nouveau].includes(debut.value)) debut.value = DEBUTS[nouveau][0] ?? 1
  choisis.value = null
}
const annuelle = computed(() => type.value === 'annuelle')
const requete = computed(() => requeteApercu(type.value, debut.value, annuelle.value ? null : choisis.value))

const charger = async (url: string): Promise<void> => {
  if (url === chargeePour) return
  chargeePour = url
  chargement.value = true
  erreur.value = ''
  try {
    const a = await api.lireApercuOuverture({ exercice: props.exercice, requete: url })
    if (url !== chargeePour) return
    apercu.value = a
    if (choisis.value === null && !annuelle.value) {
      chargeePour = requeteApercu(type.value, debut.value, a.portefeuilles)
      choisis.value = [...a.portefeuilles]
    }
  } catch (e) {
    dire(e)
  } finally {
    chargement.value = false
  }
}
watch(requete, (url) => void charger(url), { immediate: true })

const basculer = (code: string, coche: boolean): void => {
  const courant = choisis.value ?? []
  choisis.value = coche ? props.portefeuilles.filter((p) => p === code || courant.includes(p)) : courant.filter((p) => p !== code)
}
const conflit = computed(() => {
  const c = apercu.value?.conflit
  return c == null ? null : t(`budget.exercice_campagnes.dialogue.conflit.${c.code}`, { portefeuille: c.portefeuille === null ? '' : props.libelle(c.portefeuille), campagne: c.campagne ?? '' })
})
const peutOuvrir = computed(() => apercu.value !== undefined && apercu.value.conflit === null && !chargement.value && props.empreinte !== undefined)
const confirmer = async (): Promise<void> => {
  const empreinte = props.empreinte
  if (!peutOuvrir.value || empreinte === undefined) return
  const p = parametresOuverture(type.value, debut.value)
  let campagne = ''
  const ok = await executer(async () => {
    const r = await api.ouvrirCampagne({
      exercice: props.exercice, empreinte, ...p, ...(annuelle.value ? {} : { portefeuilles: choisis.value ?? [] }),
    })
    campagne = r.campagne
  })
  if (ok) emit('ouverte', campagne)
}
</script>

<template>
  <Dialogue
    :titre="t('budget.exercice_campagnes.dialogue.titre')"
    data-testid="dialogue-ouvrir-campagne"
    @ferme="emit('ferme')"
  >
    <div class="lignes">
      <span class="k">{{ t('budget.exercice_campagnes.dialogue.exercice') }}</span>
      <b>{{ titre }}</b>
      <span class="k">{{ t('budget.exercice_campagnes.dialogue.type') }}</span>
      <InterrupteurChoix
        :model-value="type"
        :options="types"
        :etiquette="t('budget.exercice_campagnes.dialogue.type')"
        @update:model-value="choisirType"
      />
      <span class="k">{{ t('budget.exercice_campagnes.dialogue.periode') }}</span>
      <InterrupteurChoix
        :model-value="String(debut)"
        :options="periodes"
        :etiquette="t('budget.exercice_campagnes.dialogue.periode')"
        @update:model-value="(v: string) => { debut = Number(v) }"
      />
    </div>
    <p
      v-if="annuelle"
      class="tous"
      data-testid="tous-portefeuilles"
    >
      <span class="k">{{ t('budget.exercice_campagnes.dialogue.portefeuilles') }}</span>
      {{ t('budget.exercice_campagnes.dialogue.tous') }}
    </p>
    <fieldset
      v-else
      class="choix"
    >
      <legend class="k">
        {{ t('budget.exercice_campagnes.dialogue.portefeuilles') }}
      </legend>
      <label
        v-for="p in portefeuilles"
        :key="p"
      >
        <input
          type="checkbox"
          :data-portefeuille="p"
          :checked="(choisis ?? []).includes(p)"
          @change="basculer(p, ($event.target as HTMLInputElement).checked)"
        >
        {{ libelle(p) }}
      </label>
    </fieldset>
    <Chargement v-if="chargement && apercu === undefined" />
    <dl
      v-else-if="apercu"
      class="calc"
      data-testid="calcul-base"
    >
      <template v-if="annuelle">
        <dt>{{ t('budget.exercice_campagnes.dialogue.calcul.disponible') }}</dt>
        <dd>{{ apercu.disponible === null ? t('budget.exercice_campagnes.frise.sans_base') : formaterK(apercu.disponible) }}</dd>
        <dt class="eg">
          {{ t('budget.exercice_campagnes.dialogue.calcul.base_projection') }}
        </dt>
        <dd class="eg">
          {{ apercu.disponible === null ? t('budget.exercice_campagnes.frise.sans_base') : formaterK(apercu.disponible) }}
        </dd>
      </template>
      <template v-else>
        <dt>{{ t('budget.exercice_campagnes.dialogue.calcul.enveloppes') }}</dt>
        <dd>{{ apercu.enveloppes === null ? t('budget.exercice_campagnes.frise.sans_base') : formaterK(apercu.enveloppes) }}</dd>
        <dt>{{ t('budget.exercice_campagnes.dialogue.calcul.passe') }}</dt>
        <dd>{{ formaterK(apercu.passe) }}</dd>
        <dt>{{ t('budget.exercice_campagnes.dialogue.calcul.prorata', { mois: apercu.mois, restants: apercu.moisRestants }) }}</dt>
        <dd>{{ t('budget.exercice_campagnes.dialogue.calcul.prorata_valeur', { mois: apercu.mois, restants: apercu.moisRestants }) }}</dd>
        <dt class="eg">
          {{ t('budget.exercice_campagnes.dialogue.calcul.base') }}
        </dt>
        <dd class="eg">
          {{ apercu.base === null ? t('budget.exercice_campagnes.frise.sans_base') : formaterK(apercu.base) }}
        </dd>
      </template>
    </dl>
    <p
      v-if="conflit"
      class="conflit"
      role="alert"
      data-testid="conflit-ouverture"
    >
      {{ conflit }}
    </p>
    <p
      v-else
      class="m"
    >
      {{ annuelle ? t('budget.exercice_campagnes.dialogue.note_annuelle') : t('budget.exercice_campagnes.dialogue.note') }}
    </p>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('budget.exercice_campagnes.dialogue.annuler') }}
      </button>
      <button
        type="button"
        class="bouton principal"
        :disabled="envoi || !peutOuvrir"
        data-testid="confirmer-ouverture"
        @click="confirmer"
      >
        {{ t('budget.exercice_campagnes.dialogue.confirmer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.lignes { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0.6rem 1rem; align-items: center; margin-bottom: 1rem; }
@media (max-width: 480px) { .lignes { grid-template-columns: minmax(0, 1fr); gap: 0.3rem; } }
.k { color: var(--texte-secondaire); font-size: 0.85rem; }
.choix { border: 0; padding: 0; margin: 0 0 1rem; display: flex; flex-wrap: wrap; gap: 0.4rem 1rem; }
.choix legend { margin-bottom: 0.4rem; }
.calc { display: grid; grid-template-columns: 1fr auto; gap: 0.35rem 1rem; margin: 0 0 0.75rem; font-size: 0.88rem; padding: 0.75rem; background: var(--surface-douce); border-radius: var(--rayon-petit); }
.calc dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; }
.eg { border-top: 1px solid var(--bordure); padding-top: 0.35rem; font-weight: 700; }
.m { color: var(--texte-secondaire); font-size: 0.85rem; }
.tous { margin: 0 0 1rem; display: flex; gap: 1rem; align-items: baseline; }
.conflit { color: var(--texte-ecart); font-weight: 600; font-size: 0.88rem; }
</style>
