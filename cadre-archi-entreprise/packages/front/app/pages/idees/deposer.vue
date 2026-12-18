<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiIdees } from '~/api/idees'
import IdeesProchesDepot from '~/components/idees/IdeesProchesDepot.vue'
import TexteSurligne from '~/components/idees/TexteSurligne.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import ZoneDepot from '~/components/socle/ZoneDepot.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { base64 } from '~/utils/base64'
import type { EnjeuIdee } from '~/utils/ideation'

/**
 * Page de dépôt d'une idée (remplace l'ancienne fenêtre) : le formulaire à gauche, « Votre idée est proche de… » à droite. Tout est facultatif sauf le titre.
 * Quand des idées proches existent, le dépôt attend que la personne choisisse : soutenir l'idée proche ou « Non, mon idée est différente → continuer ».
 */
const { t } = useI18n()
const api = useApiIdees()
const router = useRouter()
const { envoi, erreur, executer, dire } = useEnvoi()
definirEcran({ titre: t('ideation.depot.titre'), fil: [{ libelle: t('ideation.titre'), to: '/idees' }] })
const titre = ref('')
const corps = ref('')
const enjeux = ref<string[]>([])
const gainTexte = ref('')
const gainMontant = ref('')
const visuel = ref<File | null>(null)
const refus = ref('')
const disponibles = ref<EnjeuIdee[]>([])
const proches = ref(0)
const mots = ref<readonly string[]>([])
const continuer = ref(false)
onMounted(async () => {
  try {
    disponibles.value = await api.lireEnjeuxIdees()
  } catch (e) {
    dire(e)
  }
})
const pret = computed(() => titre.value.trim().length >= 3 && (proches.value === 0 || continuer.value))
const basculer = (id: string): void => {
  enjeux.value = enjeux.value.includes(id) ? enjeux.value.filter((e) => e !== id) : enjeux.value.length >= 5 ? enjeux.value : [...enjeux.value, id]
}
const choisir = (fichiers: File[]): void => {
  refus.value = ''
  visuel.value = fichiers[0] ?? null
}
const montant = (): number | null => (gainMontant.value.trim() === '' ? null : Number(gainMontant.value.trim().replace(',', '.')))
const deposer = async (): Promise<void> => {
  let resultat: { id: string } | undefined
  const gain = gainTexte.value.trim() === '' ? null : gainTexte.value.trim()
  const ok = await executer(async () => {
    const f = visuel.value
    const contenu = f === null ? undefined : { nom: f.name, contenuBase64: base64(new Uint8Array(await f.arrayBuffer())) }
    resultat = await api.deposerIdee({
      titre: titre.value.trim(), corps: corps.value, enjeux: enjeux.value,
      ...(gain === null && montant() === null ? {} : { gains: { texte: gain, montantAnnuel: montant() } }),
      ...(contenu === undefined ? {} : { visuel: contenu }),
    })
  })
  if (ok && resultat !== undefined) await router.push(`/idees/${resultat.id}`)
}
</script>

<template>
  <form
    class="page"
    @submit.prevent="deposer"
  >
    <Carte :titre="t('ideation.depot.titre')">
      <p class="sous">
        {{ t('ideation.depot.sous_titre') }}
      </p>
      <div class="champs">
        <label>{{ t('ideation.depot.titre_idee') }}
          <input
            v-model="titre"
            maxlength="200"
            required
          >
        </label>
        <p
          v-if="mots.length > 0"
          class="reperes"
        >
          {{ t('rapprochement.depot.reperes') }} <TexteSurligne
            :texte="mots.join(', ')"
            :mots="mots"
          />
        </p>
        <label>{{ t('ideation.depot.description') }}
          <textarea
            v-model="corps"
            rows="5"
            maxlength="5000"
          />
        </label>
        <fieldset v-if="disponibles.length > 0">
          <legend>{{ t('ideation.depot.enjeux') }}</legend>
          <div class="pastilles">
            <button
              v-for="e in disponibles"
              :key="e.id"
              type="button"
              class="pastille"
              :class="{ choisie: enjeux.includes(e.id) }"
              :aria-pressed="enjeux.includes(e.id)"
              :disabled="!enjeux.includes(e.id) && enjeux.length >= 5"
              @click="basculer(e.id)"
            >
              {{ e.titre }}
            </button>
          </div>
        </fieldset>
        <div class="deux">
          <label>{{ t('ideation.depot.gains_texte') }}
            <input
              v-model="gainTexte"
              maxlength="300"
            >
          </label>
          <label>{{ t('ideation.depot.gains_montant') }}
            <input
              v-model="gainMontant"
              inputmode="numeric"
            >
          </label>
        </div>
        <div>
          <p class="etiquette">
            {{ t('ideation.depot.visuel') }}
          </p>
          <ZoneDepot
            :acceptees="['png', 'jpg']"
            :occupe="envoi"
            @fichiers="choisir"
            @refus="(noms) => (refus = t('ideation.depot.visuel_refuse', { noms: noms.join(', ') }))"
          />
          <p
            v-if="visuel"
            class="note"
          >
            {{ t('ideation.depot.visuel_choisi', { nom: visuel.name }) }}
          </p>
          <p
            v-if="refus"
            class="note"
            role="alert"
          >
            {{ refus }}
          </p>
        </div>
      </div>
      <MessageErreur :message="erreur" />
      <div class="pied">
        <NuxtLink
          to="/idees"
          class="bouton"
        >
          {{ t('ideation.depot.annuler') }}
        </NuxtLink>
        <button
          type="submit"
          class="bouton principal"
          :disabled="envoi || !pret"
        >
          {{ t('ideation.depot.valider') }}
        </button>
      </div>
      <p
        v-if="proches > 0 && !continuer"
        class="note"
      >
        {{ t('rapprochement.depot.choisir_avant') }}
      </p>
      <p
        v-else-if="titre.trim().length < 3"
        class="note"
        data-testid="depot-raison-titre"
      >
        {{ t('ideation.depot.raison_titre') }}
      </p>
    </Carte>
    <div class="droite">
      <IdeesProchesDepot
        :titre="titre"
        :enjeux="enjeux"
        @change="(e) => { proches = e.proches; mots = e.mots; if (e.proches === 0) continuer = false }"
        @continuer="continuer = true"
        @soutenue="continuer = true"
      />
    </div>
  </form>
</template>

<style scoped>
.page { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 1rem; align-items: start; }
.droite { display: grid; gap: 0.6rem; }
@media (max-width: 56.25rem) { .droite { grid-template-columns: minmax(0, 1fr); } }
.sous { margin: 0 0 1rem; color: var(--texte-secondaire); font-size: 0.88rem; }
.champs { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .champs { grid-template-columns: minmax(0, 1fr); } }
.deux { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
label { display: grid; gap: 0.3rem; font-weight: 600; font-size: 0.88rem; }
@media (max-width: 56.25rem) { label { grid-template-columns: minmax(0, 1fr); } }
fieldset { display: grid; gap: 0.3rem; margin: 0; padding: 0.5rem 0.75rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
@media (max-width: 56.25rem) { fieldset { grid-template-columns: minmax(0, 1fr); } }
legend { font-weight: 600; font-size: 0.88rem; padding: 0 0.3rem; }
input, textarea { font: inherit; font-weight: 400; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.pastilles { display: flex; flex-wrap: wrap; gap: 0.4rem; }
.pastille { font: inherit; font-size: 0.82rem; padding: 0.15rem 0.7rem; border: 1px solid var(--bordure-controle); border-radius: 999px; background: var(--surface); color: var(--texte); cursor: pointer; }
.pastille.choisie { background: var(--surface-douce); border-color: var(--couleur-accent); color: var(--couleur-accent); font-weight: 600; }
.pastille:disabled { opacity: 0.5; cursor: default; }
.etiquette { margin: 0 0 0.3rem; font-weight: 600; font-size: 0.88rem; }
.note { margin: 0.5rem 0 0; padding: 0.6rem 0.8rem; color: var(--texte); font-size: 0.95rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--couleur-accent) 6%, var(--surface)); }
.reperes { margin: -0.5rem 0 0; font-size: 0.82rem; color: var(--texte-secondaire); }
.pied { display: flex; gap: 0.6rem; margin-top: 1rem; }
@media (max-width: 60rem) { .page { grid-template-columns: 1fr; } }
</style>
