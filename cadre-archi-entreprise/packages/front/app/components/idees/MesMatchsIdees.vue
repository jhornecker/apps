<script setup lang="ts">
import { useApiIdees } from '~/api/idees'
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'
import type { MatchIdee } from '~/utils/ideation'
import VisuelIdee from '~/components/idees/VisuelIdee.vue'

/** Mes matchs : les idées soutenues, la plus proche de mes enjeux d'abord (l'affinité vient du serveur ; « — » quand rien n'est en commun). */
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiIdees()
const { envoi, erreur, executer, dire } = useEnvoi()
const matchs = ref<MatchIdee[]>([])
const charge = ref(false)
const charger = async (): Promise<void> => {
  try {
    matchs.value = (await api.lireMatchsIdees()).matchs
  } catch (e) {
    dire(e)
  } finally {
    charge.value = true
  }
}
onMounted(charger)
const retirer = async (m: MatchIdee): Promise<void> => {
  if (await executer(() => api.soutenirIdee({ id: m.id }))) {
    await charger()
    emit('change')
  }
}
</script>

<template>
  <div>
    <Chargement v-if="!charge" />
    <EtatVide
      v-else-if="matchs.length === 0"
      :titre="t('ideation.matchs.vide_titre')"
      :texte="t('ideation.matchs.vide_texte')"
    />
    <ul
      v-else
      class="matchs"
    >
      <li
        v-for="m in matchs"
        :key="m.id"
        class="match"
      >
        <VisuelIdee
          :id="m.id"
          :visuel="m.visuel"
          :titre="m.titre"
          :alternative="t('ideation.matcher.visuel', { titre: m.titre })"
        />
        <div class="texte">
          <NuxtLink
            :to="`/idees/${m.id}`"
            class="titre"
          >
            {{ m.titre }}
          </NuxtLink>
          <p>{{ m.ligne }}</p>
        </div>
        <Infobulle :titre="t('ideation.matchs.affinite_aide')">
          <Pill
            :libelle="m.affinite === null ? t('ideation.matchs.sans_affinite') : t('ideation.matchs.affinite', { n: m.affinite })"
            :couleur="m.affinite === null ? 'brouillon' : 'conforme'"
          />
        </Infobulle>
        <span class="votes">{{ t('ideation.matchs.votes', { n: m.votes }) }}</span>
        <button
          type="button"
          class="bouton petit"
          :disabled="envoi"
          :aria-label="t('ideation.matchs.retirer_aria', { titre: m.titre })"
          @click="retirer(m)"
        >
          {{ t('ideation.matchs.retirer') }}
        </button>
      </li>
    </ul>
    <MessageErreur :message="erreur" />
  </div>
</template>

<style scoped>
.matchs { display: grid; gap: 0.75rem; margin: 0; padding: 0; list-style: none; }
@media (max-width: 56.25rem) { .matchs { grid-template-columns: minmax(0, 1fr); } }
.match { display: flex; align-items: center; gap: 1rem; padding: 0.75rem 1rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); }
.texte { flex: 1; min-width: 0; }
.titre { font-weight: 600; color: var(--texte); text-decoration: none; }
.titre:hover { color: var(--couleur-accent); }
p { margin: 0.15rem 0 0; color: var(--texte-secondaire); font-size: 0.88rem; }
.votes { color: var(--texte-secondaire); font-size: 0.85rem; white-space: nowrap; }
</style>
