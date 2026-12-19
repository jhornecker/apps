<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiEnjeux } from '~/api/enjeux'
import { useEnvoi } from '~/composables/useEnvoi'
import { lireErreurApi } from '~/utils/actions'
import { CODES_CALCUL, MODES_MESURE, UNITES_RESULTAT, type CalculApi, type CibleResultat, type ModeMesure, type UniteResultat } from '~/utils/enjeux-okr'

/**
 * Création (« + ») ou modification (petit stylo) d'un résultat clé d'un enjeu opérationnel : libellé, mode de mesure, valeurs numériques avec
 * unité (départ, actuelle, cible). La progression n'est jamais saisie : le serveur la calcule. En mode « calculé par Cadre », la valeur
 * actuelle vient d'un calcul choisi dans un catalogue fermé et n'est pas saisie. Le serveur valide chaque champ ; son refus s'affiche sous le
 * champ qu'il désigne (M1), jamais par un chemin technique.
 */
const props = defineProps<{ cible: CibleResultat }>()
const emit = defineEmits<{ ferme: []; enregistre: [] }>()
const { t } = useI18n()
const api = useApiEnjeux()
const { envoi, erreur, traduire } = useEnvoi()
/** Champ désigné par le refus du serveur (`resultat.cible` → `cible`) : le message s'affiche sous ce champ. */
const CHAMPS = ['libelle', 'depart', 'actuel', 'cible', 'unite'] as const
type ChampResultat = (typeof CHAMPS)[number]
const champFautif = ref<ChampResultat | undefined>(undefined)
const erreurDe = (champ: ChampResultat): string => (champFautif.value === champ ? erreur.value : '')
const existant = props.cible.resultat
const libelle = ref(existant?.libelle ?? '')
const mode = ref<ModeMesure>(existant?.mode ?? 'saisi')
const unite = ref<UniteResultat>(existant?.unite ?? 'pourcentage')
const nombre = (v: number | null | undefined): string => (v === null || v === undefined ? '' : String(v))
const depart = ref(nombre(existant?.depart))
const actuel = ref(nombre(existant?.mode === 'calcule' ? null : existant?.actuel))
const objectif = ref(nombre(existant?.cible))
const codeCalcul = ref<CalculApi['code']>(existant?.calcul?.code ?? 'part_applications_etiquette')
const etiquette = ref(existant?.calcul?.code === 'part_applications_etiquette' ? existant.calcul.etiquette : '')
const critiques = ref(existant?.calcul?.code === 'part_applications_hors_support' ? existant.calcul.critiques : false)
const regle = ref(existant?.calcul?.code === 'part_applications_conformes' ? existant.calcul.regle : '')
const modification = computed(() => existant !== undefined)
// Champ vide : nul ; texte non numérique : NaN, que `pret` refuse (JSON.stringify changerait NaN en null sans le dire).
const parNombre = (v: string): number | null => (v.trim() === '' ? null : Number(v.trim().replace(',', '.')))
const valide = (v: string): boolean => { const n = parNombre(v); return n === null || Number.isFinite(n) }
const calcul = computed((): CalculApi | null => {
  if (mode.value !== 'calcule') return null
  if (codeCalcul.value === 'part_applications_etiquette') return { code: 'part_applications_etiquette', etiquette: etiquette.value.trim() }
  if (codeCalcul.value === 'part_applications_hors_support') return { code: 'part_applications_hors_support', critiques: critiques.value }
  return { code: 'part_applications_conformes', regle: regle.value.trim() }
})
const calculComplet = computed(() => calcul.value === null || (calcul.value.code === 'part_applications_etiquette' ? calcul.value.etiquette !== '' : calcul.value.code === 'part_applications_conformes' ? calcul.value.regle !== '' : true))
const pret = computed(() => libelle.value.trim() !== '' && parNombre(objectif.value) !== null && [depart.value, actuel.value, objectif.value].every(valide) && calculComplet.value)
const enregistrer = async (): Promise<void> => {
  const valeurs = {
    libelle: libelle.value.trim(), mode: mode.value, unite: mode.value === 'jalon' ? 'nombre' : mode.value === 'calcule' ? 'pourcentage' : unite.value,
    depart: mode.value === 'jalon' ? null : parNombre(depart.value), actuel: mode.value === 'calcule' ? null : parNombre(actuel.value), cible: parNombre(objectif.value), calcul: calcul.value,
  }
  if (envoi.value) return
  envoi.value = true
  erreur.value = ''
  champFautif.value = undefined
  try {
    await (modification.value
      ? api.modifierResultatCle({ enjeu: props.cible.enjeu.id, resultat: existant?.id, ...valeurs })
      : api.ajouterResultatCle({ enjeu: props.cible.enjeu.id, ...valeurs }))
    emit('enregistre')
  } catch (e) {
    const champ = lireErreurApi(e).chemin?.replace(/^resultat\./, '')
    champFautif.value = CHAMPS.find((c) => c === champ)
    erreur.value = traduire(e)
  } finally {
    envoi.value = false
  }
}
</script>

<template>
  <Dialogue
    :titre="modification ? t('enjeux.resultat.titre_modification') : t('enjeux.resultat.titre_creation')"
    soumettre
    @ferme="emit('ferme')"
    @soumet="enregistrer"
  >
    <p class="sous">
      {{ t('enjeux.resultat.sous', { enjeu: `${cible.enjeu.code} · ${cible.enjeu.titre}` }) }}
    </p>
    <div class="champs">
      <label>{{ t('enjeux.resultat.libelle') }}
        <input
          v-model="libelle"
          maxlength="120"
          required
          :aria-invalid="erreurDe('libelle') !== '' || undefined"
        >
        <small
          v-if="erreurDe('libelle') !== ''"
          class="erreur-champ"
          role="alert"
        >{{ erreurDe('libelle') }}</small>
      </label>
      <label>{{ t('enjeux.resultat.mode') }}
        <select v-model="mode">
          <option
            v-for="m in MODES_MESURE"
            :key="m"
            :value="m"
          >{{ t(`enjeux.mode.${m}`) }}</option>
        </select>
      </label>
      <label v-if="mode === 'saisi'">{{ t('enjeux.resultat.unite') }}
        <select v-model="unite">
          <option
            v-for="u in UNITES_RESULTAT"
            :key="u"
            :value="u"
          >{{ t(`enjeux.resultat.unites.${u}`) }}</option>
        </select>
      </label>
      <template v-if="mode === 'calcule'">
        <label>{{ t('enjeux.resultat.calcul') }}
          <select v-model="codeCalcul">
            <option
              v-for="c in CODES_CALCUL"
              :key="c"
              :value="c"
            >{{ t(`enjeux.resultat.calculs.${c}`) }}</option>
          </select>
        </label>
        <label v-if="codeCalcul === 'part_applications_etiquette'">{{ t('enjeux.resultat.etiquette') }}
          <input
            v-model="etiquette"
            maxlength="60"
            required
          >
        </label>
        <label
          v-else-if="codeCalcul === 'part_applications_hors_support'"
          class="case"
        >
          <input
            v-model="critiques"
            type="checkbox"
          >{{ t('enjeux.resultat.critiques') }}
          <small class="aide">{{ t('enjeux.resultat.critiques_aide') }}</small>
        </label>
        <label v-else>{{ t('enjeux.resultat.regle') }}
          <input
            v-model="regle"
            maxlength="40"
            required
          >
        </label>
        <p class="note">
          {{ t('enjeux.resultat.note_calcule') }}
        </p>
      </template>
      <div class="deux">
        <label v-if="mode !== 'jalon'">{{ t('enjeux.resultat.depart') }}
          <input
            v-model="depart"
            inputmode="decimal"
            :aria-invalid="erreurDe('depart') !== '' || undefined"
          >
          <small
            v-if="erreurDe('depart') !== ''"
            class="erreur-champ"
            role="alert"
          >{{ erreurDe('depart') }}</small>
        </label>
        <label v-if="mode === 'saisi' || mode === 'jalon'">{{ mode === 'jalon' ? t('enjeux.resultat.jalon_actuel') : t('enjeux.resultat.actuel') }}
          <input
            v-model="actuel"
            inputmode="decimal"
            :aria-invalid="erreurDe('actuel') !== '' || undefined"
          >
          <small
            v-if="erreurDe('actuel') !== ''"
            class="erreur-champ"
            role="alert"
          >{{ erreurDe('actuel') }}</small>
        </label>
        <label>{{ mode === 'jalon' ? t('enjeux.resultat.jalon_cible') : t('enjeux.resultat.cible') }}
          <input
            v-model="objectif"
            inputmode="decimal"
            required
            :aria-invalid="erreurDe('cible') !== '' || undefined"
          >
          <small
            v-if="erreurDe('cible') !== ''"
            class="erreur-champ"
            role="alert"
          >{{ erreurDe('cible') }}</small>
        </label>
      </div>
    </div>
    <MessageErreur :message="champFautif === undefined ? erreur : ''" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('enjeux.resultat.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi || !pret"
      >
        {{ modification ? t('enjeux.resultat.valider_modification') : t('enjeux.resultat.valider_creation') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.sous { margin: 0 0 1rem; color: var(--texte-secondaire); font-size: 0.88rem; }
.champs { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .champs { grid-template-columns: minmax(0, 1fr); } }
.deux { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
label { display: grid; gap: 0.3rem; font-weight: 600; font-size: 0.88rem; }
@media (max-width: 56.25rem) { label { grid-template-columns: minmax(0, 1fr); } }
input, select { font: inherit; font-weight: 400; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
label.case { display: flex; align-items: center; gap: 0.5rem; font-weight: 400; }
.aide { color: var(--texte-secondaire); font-size: 0.85rem; }
.erreur-champ { font-weight: 400; font-size: 0.8rem; color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); }
.note { margin: 0; color: var(--texte-secondaire); font-size: 0.78rem; }
</style>
