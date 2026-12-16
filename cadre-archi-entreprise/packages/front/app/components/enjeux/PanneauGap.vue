<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiEnjeux } from '~/api/enjeux'
import { useEnvoi } from '~/composables/useEnvoi'
import { etatDepuisValeur, valeurActuelle, valeurCibleFormatee, type OrigineGap } from '~/utils/enjeux-okr'

/**
 * Création d'un gap depuis un résultat clé (tiroir modal) : l'enjeu opérationnel, l'état actuel (valeur mesurée), l'état cible (cible de l'OKR) et
 * l'échéance (31 décembre de l'horizon de l'enjeu, modifiable) sont repris ; le libellé, la description et la priorité se saisissent à la main.
 * Le gap est créé par la vraie commande `creerGap` (échéance facultative portée par le gap), rattaché à l'enjeu.
 */
const props = defineProps<{ origine: OrigineGap }>()
const emit = defineEmits<{ ferme: []; cree: [] }>()
const { t } = useI18n()
const api = useApiEnjeux()
const { envoi, erreur, executer } = useEnvoi()
const PRIORITES = ['basse', 'moyenne', 'haute'] as const
const titre = ref('')
const description = ref('')
const priorite = ref<(typeof PRIORITES)[number] | ''>('')
const resultat = props.origine.resultat
const saisiActuel = ref('')
const saisiCible = ref('')
const etatActuel = computed(() => (resultat === undefined ? saisiActuel.value.trim() : etatDepuisValeur(resultat.libelle, valeurActuelle(resultat) ?? t('enjeux.a_mesurer'))))
const etatCible = computed(() => (resultat === undefined ? saisiCible.value.trim() : etatDepuisValeur(resultat.libelle, valeurCibleFormatee(resultat) ?? t('enjeux.a_mesurer'))))
const echeance = ref(resultat?.echeance ?? (props.origine.horizon === null ? '' : `${String(props.origine.horizon)}-12-31`))
const pret = computed(() => titre.value.trim() !== '' && priorite.value !== '' && etatActuel.value !== '' && etatCible.value !== '')
const creer = async (): Promise<void> => {
  const prioriteChoisie = priorite.value
  if (prioriteChoisie === '') return
  const corps = description.value.trim()
  const ok = await executer(() => api.creerGap({
    titre: titre.value.trim(), priorite: prioriteChoisie, etatActuel: etatActuel.value, etatCible: etatCible.value, enjeu: props.origine.enjeu.id, ...(echeance.value === '' ? {} : { echeance: echeance.value }), ...(corps === '' ? {} : { corps }),
  }))
  if (ok) emit('cree')
}
</script>

<template>
  <Dialogue
    :titre="t('enjeux.gap.titre')"
    variante="tiroir"
    voile
    croix
    soumettre
    @ferme="emit('ferme')"
    @soumet="creer"
  >
    <div class="panneau">
      <h2 class="titre">
        {{ t('enjeux.gap.titre') }}
      </h2>
      <p class="contexte">
        {{ resultat === undefined ? t('enjeux.gap.contexte_enjeu', { enjeu: `${origine.enjeu.code} · ${origine.enjeu.titre}` }) : t('enjeux.gap.contexte', { resultat: resultat.libelle, enjeu: `${origine.enjeu.code} · ${origine.enjeu.titre}` }) }}
      </p>
      <div class="champ">
        <span class="etiquette">{{ t('enjeux.gap.enjeu') }}<i>{{ t('enjeux.gap.repris_okr') }}</i></span>
        <output class="repris">{{ origine.enjeu.code }} · {{ origine.enjeu.titre }}</output>
      </div>
      <div
        v-if="resultat === undefined"
        class="deux"
      >
        <label class="champ">
          <span class="etiquette">{{ t('enjeux.gap.actuel') }}</span>
          <input
            v-model="saisiActuel"
            maxlength="300"
            required
            :placeholder="t('enjeux.gap.actuel_exemple')"
          >
        </label>
        <label class="champ">
          <span class="etiquette">{{ t('enjeux.gap.cible') }}</span>
          <input
            v-model="saisiCible"
            maxlength="300"
            required
            :placeholder="t('enjeux.gap.cible_exemple')"
          >
        </label>
      </div>
      <div
        v-else
        class="deux"
      >
        <div class="champ">
          <span class="etiquette">{{ t('enjeux.gap.actuel') }}<i>{{ t('enjeux.gap.mesure_actuelle') }}</i></span>
          <output class="repris">{{ etatActuel }}</output>
        </div>
        <div class="champ">
          <span class="etiquette">{{ t('enjeux.gap.cible') }}<i>{{ t('enjeux.gap.cible_okr') }}</i></span>
          <output class="repris">{{ etatCible }}</output>
        </div>
      </div>
      <label class="champ">
        <span class="etiquette">{{ t('enjeux.gap.echeance') }}<i>{{ t('enjeux.gap.horizon') }}</i></span>
        <input
          v-model="echeance"
          type="date"
          min="1900-01-01"
          max="9999-12-31"
        >
        <small class="note">{{ t('enjeux.gap.echeance_note') }}</small>
      </label>
      <label class="champ">
        <span class="etiquette">{{ t('enjeux.gap.libelle') }}</span>
        <input
          v-model="titre"
          maxlength="200"
          required
          :placeholder="t('enjeux.gap.libelle_exemple')"
        >
      </label>
      <label class="champ">
        <span class="etiquette">{{ t('enjeux.gap.description') }}</span>
        <textarea
          v-model="description"
          rows="4"
          :placeholder="t('enjeux.gap.description_exemple')"
        />
      </label>
      <fieldset class="champ priorites">
        <legend class="etiquette">
          {{ t('enjeux.gap.priorite') }}
        </legend>
        <label
          v-for="p in PRIORITES"
          :key="p"
          class="priorite"
          :class="{ choisie: priorite === p }"
        >
          <input
            v-model="priorite"
            type="radio"
            name="priorite-gap"
            :value="p"
          >{{ t(`enjeux.gap.priorites.${p}`) }}
        </label>
      </fieldset>
      <MessageErreur :message="erreur" />
      <div class="actions">
        <button
          type="button"
          class="bouton"
          @click="emit('ferme')"
        >
          {{ t('enjeux.gap.annuler') }}
        </button>
        <button
          type="submit"
          class="bouton principal"
          :disabled="envoi || !pret"
        >
          {{ t('enjeux.gap.valider') }}
        </button>
      </div>
    </div>
  </Dialogue>
</template>

<style scoped>
.panneau { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .panneau { grid-template-columns: minmax(0, 1fr); } }
.titre { margin: 0; font-size: 1.2rem; }
.contexte { margin: 0; padding: 0.7rem 0.9rem; border-radius: var(--rayon-petit); background: var(--surface-douce); color: var(--texte-secondaire); font-size: 0.85rem; }
.champ { display: grid; gap: 0.25rem; border: 0; padding: 0; margin: 0; min-width: 0; }
@media (max-width: 56.25rem) { .champ { grid-template-columns: minmax(0, 1fr); } }
.etiquette { display: flex; justify-content: space-between; gap: 0.5rem; font-size: 0.8rem; font-weight: 600; }
.etiquette i { font-style: normal; font-weight: 400; font-size: 0.72rem; color: var(--couleur-accent); }
.repris { display: block; padding: 0.5rem 0.7rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface-douce); }
.note { color: var(--texte-secondaire); font-size: 0.75rem; }
.deux { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.8rem; }
input[type='text'], input:not([type]), textarea { font: inherit; padding: 0.5rem 0.7rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
textarea { resize: vertical; }
.priorites { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.priorites legend { width: 100%; display: block; margin: 0 0 0.35rem; padding: 0; }
.actions { display: flex; justify-content: flex-end; gap: 0.75rem; padding-top: 0.5rem; }
.priorite { display: inline-flex; align-items: center; padding: 0.25rem 0.9rem; border: 1px solid var(--bordure); border-radius: 999px; font-size: 0.85rem; cursor: pointer; }
.priorite input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.priorite.choisie { border-color: var(--couleur-accent); background: var(--surface-douce); color: var(--couleur-accent); font-weight: 600; }
.priorite:focus-within { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
</style>
