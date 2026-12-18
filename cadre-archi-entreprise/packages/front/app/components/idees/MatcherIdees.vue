<script setup lang="ts">
import { useApiIdees } from '~/api/idees'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormat } from '~/composables/useFormat'
import type { CarteIdee, FicheIdee } from '~/utils/ideation'
import DialogueIncorporerIdee from '~/components/idees/DialogueIncorporerIdee.vue'
import VisuelIdee from '~/components/idees/VisuelIdee.vue'

/**
 * Matcher : une carte à la fois (visuel, titre, une ligne), « Pas pour moi » ou « J'aime ». Le serveur tire la pile et dit si la carte propose
 * « Incorporer dans les initiatives » (gouvernance) ; « J'aime » est un +1, « Pas pour moi » écarte la carte pour cette personne.
 */
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApiIdees()
const router = useRouter()
const { envoi, erreur, executer, dire } = useEnvoi()
const cartes = ref<CarteIdee[]>([])
const restantes = ref(0)
const charge = ref(false)
const tampon = ref(false)
const aIncorporer = ref<FicheIdee | null>(null)
const carte = computed(() => cartes.value[0])
/** Pendant l'envoi ou le tampon, les boutons restent focalisables (`aria-disabled`, pas `disabled`) : le clavier ne perd pas sa place ; les gestes sont ignorés. */
const occupe = computed(() => envoi.value || tampon.value)

const piocher = async (): Promise<void> => {
  try {
    const r = await api.lireCartesMatcher({ nombre: 10 })
    cartes.value = r.cartes
    restantes.value = r.restantes
  } catch (e) {
    dire(e)
  } finally {
    charge.value = true
  }
}
onMounted(piocher)

/** Annonce pour les lecteurs d'écran (région `role="status"`) : le geste fait, puis la carte suivante ; la confirmation visuelle (tampon) leur est cachée. */
const annonce = ref('')
const suivante = async (fait = ''): Promise<void> => {
  cartes.value = cartes.value.slice(1)
  restantes.value = Math.max(0, restantes.value - 1)
  emit('change')
  if (cartes.value.length === 0) await piocher()
  const prochaine = carte.value
  annonce.value = `${fait} ${prochaine === undefined ? '' : t('ideation.matcher.annonce_suivante', { titre: prochaine.titre })}`.trim()
}
const aimer = async (): Promise<void> => {
  if (occupe.value) return
  const c = carte.value
  if (c === undefined) return
  if (await executer(() => api.soutenirIdee({ id: c.id }))) {
    tampon.value = true
    setTimeout(() => {
      tampon.value = false
      void suivante(t('ideation.matcher.annonce_aime', { titre: c.titre }))
    }, 450)
  }
}
/** Confirmation visible du « Pas pour moi » (le « J'aime » a son tampon) : l'idée écartée, dite quelques secondes. */
const ecartee = ref('')
const passer = async (): Promise<void> => {
  if (occupe.value) return
  const c = carte.value
  if (c === undefined) return
  if (await executer(() => api.passerIdee({ id: c.id, passee: true }))) {
    ecartee.value = t('ideation.matcher.annonce_passee', { titre: c.titre })
    setTimeout(() => { ecartee.value = '' }, 3000)
    await suivante(t('ideation.matcher.annonce_passee', { titre: c.titre }))
  }
}
const incorporer = async (): Promise<void> => {
  if (occupe.value) return
  const c = carte.value
  if (c === undefined) return
  try {
    aIncorporer.value = await api.lireFicheIdee({ id: c.id })
  } catch (e) {
    dire(e)
  }
}
const incorpore = async (initiative: string): Promise<void> => {
  aIncorporer.value = null
  await router.push(`/fiches/${initiative}`)
}
</script>

<template>
  <div class="matcher">
    <p
      class="visuel-cache"
      role="status"
    >
      {{ annonce }}
    </p>
    <p
      v-if="ecartee"
      class="ecartee"
      aria-hidden="true"
      data-testid="idee-ecartee"
    >
      {{ ecartee }}
    </p>
    <Chargement v-if="!charge" />
    <EtatVide
      v-else-if="carte === undefined"
      :titre="t('ideation.matcher.vide_titre')"
      :texte="t('ideation.matcher.vide_texte')"
    />
    <template v-else>
      <article
        class="carte-idee"
        :aria-label="t('ideation.matcher.etiquette')"
      >
        <VisuelIdee
          :id="carte.id"
          :visuel="carte.visuel"
          :titre="carte.titre"
          :alternative="t('ideation.matcher.visuel', { titre: carte.titre })"
          grand
        />
        <div class="corps">
          <h2>{{ carte.titre }}</h2>
          <p>{{ carte.ligne }}</p>
          <p
            v-if="carte.expiration"
            class="expire"
          >
            {{ t('ideation.expire_le', { date: date(carte.expiration, 'long') }) }}
          </p>
          <NuxtLink
            :to="`/idees/${carte.id}`"
            class="lien"
          >
            {{ t('ideation.matcher.ouvrir') }}
          </NuxtLink>
        </div>
        <span
          v-if="tampon"
          class="tampon"
          aria-hidden="true"
        >{{ t('ideation.matcher.tampon') }}</span>
      </article>
      <MessageErreur :message="erreur" />
      <div class="actions">
        <button
          type="button"
          class="bouton"
          :aria-disabled="occupe"
          @click="passer"
        >
          {{ t('ideation.matcher.pas_pour_moi') }}
        </button>
        <button
          v-if="carte.incorporer"
          type="button"
          class="bouton"
          :aria-disabled="occupe"
          @click="incorporer"
        >
          {{ t('ideation.matcher.incorporer') }}
        </button>
        <button
          type="button"
          class="bouton principal"
          :aria-disabled="occupe"
          @click="aimer"
        >
          {{ t('ideation.matcher.aime') }}
        </button>
      </div>
      <p class="reste">
        {{ t('ideation.matcher.restantes', { n: restantes }) }}
      </p>
    </template>
    <DialogueIncorporerIdee
      v-if="aIncorporer"
      :fiche="aIncorporer"
      @ferme="aIncorporer = null"
      @incorpore="incorpore"
    />
  </div>
</template>

<style scoped>
.actions button[aria-disabled='true'] { opacity: 0.55; cursor: not-allowed; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.matcher { display: grid; justify-items: center; gap: 1rem; padding: 1rem 0; }
.carte-idee { position: relative; width: min(28rem, 100%); overflow: hidden; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre); }
.expire { margin: 0; color: var(--texte-secondaire); font-size: 0.85rem; font-weight: 600; }
.corps { display: grid; gap: 0.5rem; padding: 1rem 1.25rem 1.25rem; }
@media (max-width: 56.25rem) { .corps { grid-template-columns: minmax(0, 1fr); } }
h2 { margin: 0; font-size: 1.2rem; }
p { margin: 0; color: var(--texte-secondaire); }
.lien { color: var(--couleur-accent); font-size: 0.88rem; }
.actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.75rem; }
.reste { font-size: 0.85rem; }
.ecartee { margin: 0 0 0.5rem; padding: 0.4rem 0.75rem; border-radius: var(--rayon-petit); background: var(--surface-douce); color: var(--texte-secondaire); font-size: 0.9rem; }
.tampon {
  position: absolute; top: 1.5rem; right: 1.5rem; padding: 0.2rem 0.75rem; font-weight: 800; font-size: 1.6rem; letter-spacing: 0.1em; transform: rotate(-12deg);
  color: var(--statut-conforme); border: 3px solid var(--statut-conforme); border-radius: var(--rayon-petit); background: var(--surface);
}
</style>
