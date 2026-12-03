<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { compteRendu, groupesAnnulation, OPTIONS_DEMARRAGE, type ResultatDemarrageApi } from '~/utils/demarrage'

/**
 * Barre d'action de la liste des initiatives (UX-E03-F08) : « Démarrer à T1, T2, T3, T4 ou année suivante » pour les initiatives cochées.
 * Elle appelle `definirDemarrage` (une seule commande pour toutes), dit ce qui a été fait et ce qui a été refusé, et permet d'annuler
 * (chaque initiative retrouve sa valeur d'avant). Le serveur décide et valide ; rien ne bloque sur la capacité ou une dépendance.
 */
const props = defineProps<{ ids: readonly string[] }>()
const emit = defineEmits<{ fait: []; vider: [] }>()
const { t, te } = useI18n()
const api = useApi()
const occupe = ref(false)
const message = ref('')
const erreur = ref(false)
const aAnnuler = ref<readonly { demarrage: string | null; ids: string[] }[]>([])

const libelleOption = (o: string): string => t(`code.demarrage.${o}`)
const quand = (o: string | null): string => (o === 'annee_suivante' ? t('liste.initiatives.compte_rendu.quand_annee_suivante') : t('liste.initiatives.compte_rendu.quand_trimestre', { n: String(o).slice(-1) }))
const visible = computed(() => props.ids.length > 0)

const appliquer = async (demarrage: string | null): Promise<void> => {
  if (occupe.value || props.ids.length === 0) return
  occupe.value = true
  erreur.value = false
  try {
    const r = await api.ecrire<{ resultats: ResultatDemarrageApi[] }>('commandes/definirDemarrage', 'POST', { ids: [...props.ids], demarrage })
    const c = compteRendu(r.resultats)
    const lignes = [
      c.modifiees > 0 ? (demarrage === null ? t('liste.initiatives.compte_rendu.efface', c.modifiees) : t('liste.initiatives.compte_rendu.demarrent', { n: c.modifiees, quand: quand(demarrage) }, c.modifiees)) : '',
      c.inchangees > 0 ? t('liste.initiatives.compte_rendu.inchangees', c.inchangees) : '',
      c.refusees > 0 ? t('liste.initiatives.compte_rendu.refusees', { n: c.refusees, motifs: c.motifs.map((m) => (te(`erreur.detail.${m}`) ? t(`erreur.detail.${m}`) : m)).join(' ') }, c.refusees) : '',
    ].filter((x) => x !== '')
    message.value = lignes.join(' ')
    aAnnuler.value = groupesAnnulation(r.resultats)
    emit('fait')
    emit('vider')
  } catch {
    message.value = t('liste.initiatives.compte_rendu.erreur')
    erreur.value = true
    aAnnuler.value = []
  } finally {
    occupe.value = false
  }
}

const annuler = async (): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  try {
    let n = 0
    for (const g of aAnnuler.value) {
      await api.ecrire('commandes/definirDemarrage', 'POST', { ids: g.ids, demarrage: g.demarrage })
      n += g.ids.length
    }
    message.value = t('liste.initiatives.compte_rendu.annulation', n)
    aAnnuler.value = []
    emit('fait')
  } catch {
    message.value = t('liste.initiatives.compte_rendu.erreur')
    erreur.value = true
  } finally {
    occupe.value = false
  }
}
</script>

<template>
  <div class="barre-demarrage">
    <div
      v-if="visible"
      class="actions"
      role="group"
      :aria-label="t('liste.initiatives.barre.etiquette')"
    >
      <span class="compte">{{ t('liste.initiatives.barre.compte', ids.length) }}</span>
      <span class="legende">{{ t('liste.initiatives.barre.demarrer') }}</span>
      <button
        v-for="o in OPTIONS_DEMARRAGE"
        :key="o"
        type="button"
        :disabled="occupe"
        @click="appliquer(o)"
      >
        {{ libelleOption(o) }}
      </button>
      <button
        type="button"
        class="secondaire"
        :disabled="occupe"
        @click="appliquer(null)"
      >
        {{ t('liste.initiatives.barre.effacer') }}
      </button>
      <button
        type="button"
        class="secondaire"
        :disabled="occupe"
        @click="emit('vider')"
      >
        {{ t('liste.initiatives.barre.vider') }}
      </button>
    </div>
    <p
      v-if="occupe"
      class="info"
      role="status"
    >
      {{ t('liste.initiatives.barre.occupe') }}
    </p>
    <p
      v-else-if="message"
      class="info"
      :class="{ erreur }"
      :role="erreur ? 'alert' : 'status'"
    >
      {{ message }}
      <button
        v-if="aAnnuler.length > 0"
        type="button"
        class="secondaire"
        @click="annuler"
      >
        {{ t('liste.initiatives.compte_rendu.annuler') }}
      </button>
    </p>
  </div>
</template>

<style scoped>
.barre-demarrage { display: grid; gap: 0.5rem; margin-top: 0.75rem; }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; padding: 0.5rem 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface-douce); }
.compte { font-weight: 700; }
.legende { color: var(--texte-secondaire); }
button { font: inherit; padding: 0.3rem 0.8rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button.secondaire { background: var(--surface); color: var(--texte); border-color: var(--bordure-controle); }
button:disabled { opacity: 0.6; cursor: default; }
button:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.info { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.erreur { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
</style>
