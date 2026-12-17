<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { useApiEnjeux } from '~/api/enjeux'
import { useEnvoi } from '~/composables/useEnvoi'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import type { EnjeuOperationnelApi } from '~/utils/enjeux-okr'

/**
 * Rattache des gaps existants à un enjeu opérationnel : la liste vient de la matrice des gaps (gaps sans enjeu d'abord), chaque rattachement est
 * la vraie commande `gererLien` (lien « sert »). Un gap déjà rattaché à cet enjeu n'est pas proposé.
 */
const props = defineProps<{ enjeu: EnjeuOperationnelApi }>()
const emit = defineEmits<{ ferme: []; rattache: []; creer: [] }>()
const { t } = useI18n()
const api = useApiObjets()
const apiEnjeux = useApiEnjeux()
const { envoi, erreur, executer } = useEnvoi()
type Candidat = { id: string; titre: string; enjeu: string | null }
const candidats = ref<Candidat[]>([])
const choisis = ref<string[]>([])
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
onMounted(async () => {
  try {
    const m = await apiEnjeux.lireMatriceGaps({ requete: '' })
    const tous = m.groupes.flatMap((g) => g.gaps.map((gap) => ({ id: gap.id, titre: gap.titre, enjeu: g.enjeu === null ? null : g.enjeu.id })))
    candidats.value = tous.filter((c) => c.enjeu !== props.enjeu.id).sort((a, b) => Number(a.enjeu !== null) - Number(b.enjeu !== null) || a.id.localeCompare(b.id))
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
})
const aucun = computed(() => etat.value === 'pret' && candidats.value.length === 0)
const rattacher = async (): Promise<void> => {
  const ok = await executer(async () => {
    for (const id of choisis.value) await api.gererLien({ id, action: 'ajouter', lien: { type: 'sert', cible: props.enjeu.id } })
  })
  if (ok) emit('rattache')
}
</script>

<template>
  <Dialogue
    :titre="t('enjeux.rattacher.titre')"
    soumettre
    @ferme="emit('ferme')"
    @soumet="rattacher"
  >
    <div class="entete">
      <p class="sous">
        {{ t('enjeux.rattacher.sous', { enjeu: `${enjeu.code} · ${enjeu.titre}` }) }}
      </p>
      <BoutonPlus
        :libelle="t('enjeux.rattacher.creer')"
        @click="emit('creer')"
      />
    </div>
    <Chargement v-if="etat === 'chargement'" />
    <p
      v-else-if="etat === 'erreur'"
      role="alert"
    >
      {{ t('erreur.generique') }}
    </p>
    <p
      v-else-if="aucun"
      class="sous"
    >
      {{ t('enjeux.rattacher.aucun') }}
    </p>
    <ul
      v-else
      class="liste"
    >
      <li
        v-for="c in candidats"
        :key="c.id"
      >
        <label class="ligne">
          <input
            v-model="choisis"
            type="checkbox"
            :value="c.id"
          >
          <span class="id">{{ c.id }}</span>
          <span class="titre">{{ c.titre }}</span>
          <span class="etat">{{ c.enjeu === null ? t('enjeux.rattacher.sans_enjeu') : c.enjeu }}</span>
        </label>
      </li>
    </ul>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('enjeux.rattacher.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi || choisis.length === 0"
      >
        {{ t('enjeux.rattacher.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.entete { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; margin-bottom: 1rem; }
.sous { margin: 0; color: var(--texte-secondaire); font-size: 0.88rem; }
.liste { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.25rem; max-height: 22rem; overflow: auto; }
@media (max-width: 56.25rem) { .liste { grid-template-columns: minmax(0, 1fr); } }
.ligne { display: grid; grid-template-columns: auto auto minmax(0, 1fr) auto; align-items: center; gap: 0.6rem; padding: 0.5rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); cursor: pointer; font-size: 0.9rem; }
.ligne:hover { background: var(--surface-douce); }
.id { font-family: var(--police-mono); font-size: 0.78rem; color: var(--texte-secondaire); }
.etat { font-size: 0.78rem; color: var(--texte-secondaire); }
</style>
