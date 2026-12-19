<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useSignalRevue } from '~/composables/useSignalRevue'
import { COULEUR_PRIORITE, COULEUR_TIME, lienNotation, type CarteTimeApi } from '~/utils/notation'

/** Panneaux à droite de la carte TIME (maquette 02) : priorité de refonte, non placées, à revoir, écarts proposé / décidé. Listes rendues par le serveur. */
defineProps<{ carte: CarteTimeApi }>()
const { t, n } = useI18n()
const { texteSignal } = useSignalRevue()
const manque = (m: CarteTimeApi['nonPlacees'][number]['manques'][number]): string => t('notation.carte.manque_axe', {
  axe: t(`notation.axe.${m.axe}`),
  detail: m.proposee === null ? t('notation.carte.manque_aucune') : t('notation.carte.manque_proposee', { note: m.proposee }),
})
// Maquette 02 (audit M3) : un axe dont l'assistant propose la note a sa propre ligne, « Adéquation 4 proposée par l'assistant, à retenir ».
type NonPlacee = CarteTimeApi['nonPlacees'][number]
const sansAssistant = (p: NonPlacee) => p.manques.filter((m) => m.assistant === null)
const parAssistant = (p: NonPlacee) => p.manques.flatMap((m) => (m.assistant === null ? [] : [t('notation.carte.manque_assistant', { axe: t(`notation.carte.tableau.${m.axe}`), note: m.assistant })]))
</script>

<template>
  <div class="panneaux">
    <Carte
      :titre="t('notation.carte.difficulte_titre')"
      class="difficulte"
    >
      <template #action>
        <Pill
          :libelle="String(carte.enDifficulte.length)"
          :couleur="carte.enDifficulte.length > 0 ? 'ecart' : 'conforme'"
        />
      </template>
      <ul class="liste">
        <li
          v-for="p in carte.enDifficulte"
          :key="p.application"
        >
          <IdLink
            :id="p.application"
            :titre="p.titre"
            en-ligne
          />
          <span class="pastilles">
            <Pill
              v-for="m in p.motifs"
              :key="m"
              :libelle="t(`notation.carte.difficulte.${m}`)"
              :couleur="m === 'fin_support_atteinte' || m === 'eliminer' ? 'ecart' : 'attente'"
            />
          </span>
        </li>
        <li
          v-if="carte.enDifficulte.length === 0"
          class="discret"
        >
          {{ t('notation.carte.difficulte_vide') }}
        </li>
      </ul>
    </Carte>
    <Carte :titre="t('notation.carte.priorite_titre')">
      <template #action>
        <small class="sous">{{ t('notation.carte.priorite_sous') }}</small>
      </template>
      <ul class="liste">
        <li
          v-for="p in carte.priorites"
          :key="p.application"
        >
          <IdLink
            :id="p.application"
            :titre="p.titre"
            en-ligne
          />
          <span class="discret">{{ t('notation.carte.priorite_detail', { utilisateurs: p.utilisateurs === null ? t('notation.parc.sans_objet') : n(p.utilisateurs, 'entier'), adequation: p.adequation }) }}</span>
          <span class="pastilles">
            <Pill
              :libelle="t(`notation.priorite.${p.priorite}`)"
              :couleur="COULEUR_PRIORITE[p.priorite]"
            />
            <Pill
              v-if="p.propose"
              :libelle="t(`notation.time.${p.propose}`)"
              :couleur="COULEUR_TIME[p.propose]"
            />
          </span>
        </li>
        <li
          v-if="carte.priorites.length === 0"
          class="discret"
        >
          {{ t('notation.carte.priorite_vide') }}
        </li>
      </ul>
    </Carte>
    <Carte :titre="t('notation.carte.non_placees')">
      <template #action>
        <Pill
          :libelle="String(carte.compteurs.nonPlacees)"
          :couleur="carte.compteurs.nonPlacees > 0 ? 'ecart' : 'conforme'"
        />
      </template>
      <ul class="liste">
        <li
          v-for="p in carte.nonPlacees"
          :key="p.application"
        >
          <IdLink
            :id="p.application"
            :titre="p.titre"
            en-ligne
          />
          <span
            v-if="sansAssistant(p).length > 0"
            class="manque"
          >{{ t('notation.carte.manque', { axes: sansAssistant(p).map(manque).join(t('notation.explication.separateur')) }) }}</span>
          <span
            v-for="texte in parAssistant(p)"
            :key="texte"
            class="par-assistant"
          >{{ texte }}</span>
          <span
            v-if="p.decide"
            class="discret"
          >{{ t('notation.carte.decide_rappel', { time: t(`notation.time.${p.decide}`) }) }}</span>
          <NuxtLink
            :to="lienNotation(p.application)"
            class="bouton petit noter"
          >
            {{ t('notation.carte.noter') }}
          </NuxtLink>
        </li>
        <li
          v-if="carte.nonPlacees.length === 0"
          class="discret"
        >
          {{ t('notation.carte.aucun') }}
        </li>
      </ul>
    </Carte>
    <Carte :titre="t('notation.carte.a_revoir_titre')">
      <template #action>
        <Pill
          :libelle="String(carte.compteurs.aRevoir)"
          couleur="attente"
        />
      </template>
      <ul class="liste">
        <li
          v-for="p in carte.aRevoir"
          :key="p.application"
        >
          <IdLink
            :id="p.application"
            :titre="p.titre"
            en-ligne
          />
          <span class="discret">{{ texteSignal(p.motif) }}</span>
        </li>
        <li>
          <NuxtLink
            to="/notation"
            class="bouton petit"
          >
            {{ t('notation.carte.noter_parc') }}
          </NuxtLink>
        </li>
      </ul>
    </Carte>
    <Carte :titre="t('notation.carte.ecarts_titre')">
      <template #action>
        <Pill
          :libelle="String(carte.compteurs.ecarts)"
          :couleur="carte.compteurs.ecarts > 0 ? 'ecart' : 'conforme'"
        />
      </template>
      <ul class="liste">
        <li
          v-for="p in carte.ecarts"
          :key="p.application"
        >
          <IdLink
            :id="p.application"
            :titre="p.titre"
            en-ligne
          />
          <span
            v-if="p.justification"
            class="discret"
          >{{ p.justification }}</span>
          <span class="pastilles">
            <Pill
              :libelle="t('notation.carte.ecart_propose', { time: t(`notation.time.${p.propose}`) })"
              :couleur="COULEUR_TIME[p.propose]"
            />
            <Pill
              :libelle="t('notation.carte.ecart_decide', { time: t(`notation.time.${p.decide}`) })"
              :couleur="COULEUR_TIME[p.decide]"
            />
          </span>
        </li>
        <li
          v-if="carte.ecarts.length === 0"
          class="discret"
        >
          {{ t('notation.carte.aucun') }}
        </li>
      </ul>
    </Carte>
  </div>
</template>

<style scoped>
.panneaux { display: flex; flex-direction: column; gap: 1rem; min-width: 0; }
.panneaux :deep(.carte) { padding: 0.9rem 0 0.3rem; }
.panneaux :deep(.carte-entete) { padding: 0 1.1rem; justify-content: flex-start; gap: 0.6rem; flex-wrap: wrap; }
.sous { color: var(--texte-secondaire); font-size: 0.85rem; }
.liste { margin: 0; padding: 0; list-style: none; }
.liste li { display: flex; flex-direction: column; align-items: flex-start; gap: 0.25rem; padding: 0.6rem 1.1rem; border-top: 1px solid var(--bordure); }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
.manque { font-size: 0.82rem; color: var(--texte-ecart); }
.par-assistant { font-size: 0.82rem; color: var(--provenance-assistant-texte); }
.pastilles { display: flex; flex-wrap: wrap; gap: 0.4rem; }
.noter { align-self: flex-end; text-decoration: none; }
.liste .bouton { text-decoration: none; color: var(--texte); }
</style>
