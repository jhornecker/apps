<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import ExportReferentiel from '~/components/parametrage/ExportReferentiel.vue'
import LicenceContributeurs from '~/components/parametrage/LicenceContributeurs.vue'
import { THEMES } from '~/utils/themes'

/**
 * Paramétrage (lecture au MVP) : le thème se choisit ici ; les autres réglages de la spec sont des paramètres de
 * déploiement (variables d'environnement du port Configuration), présentés avec leur état.
 */
const { t } = useI18n()
const { theme } = useTheme()
const { aRole } = useSession()
const SECTIONS = ['categories', 'questions', 'gravites', 'gabarits', 'llm', 'connecteurs', 'utilisateurs'] as const
</script>

<template>
  <div class="parametrage">
    <Carte :titre="t('parametrage.themes')">
      <p class="aide">
        {{ t('parametrage.themes_aide') }}
      </p>
      <ul class="themes">
        <li
          v-for="th in THEMES"
          :key="th"
        >
          <label>
            <input
              v-model="theme"
              type="radio"
              name="theme"
              :value="th"
            >
            {{ t(`theme.${th}`) }}
          </label>
        </li>
      </ul>
    </Carte>
    <LicenceContributeurs v-if="aRole('architecte')" />
    <ExportReferentiel v-if="aRole('architecte')" />
    <ReglagesNotifications v-if="aRole('architecte')" />
    <PreferencesNotifications />
    <Carte
      v-for="s in SECTIONS"
      :key="s"
      :titre="t(`parametrage.section.${s}.titre`)"
    >
      <p class="aide">
        {{ t(`parametrage.section.${s}.texte`) }}
      </p>
      <Pill
        :libelle="t('parametrage.deploiement')"
        couleur="brouillon"
      />
    </Carte>
  </div>
</template>

<style scoped>
.parametrage { display: grid; gap: 1.25rem; max-width: 52rem; }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.themes { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 1.25rem; }
</style>
