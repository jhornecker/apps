<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormat } from '~/composables/useFormat'
import type { EcranTechnologiesApi } from '~/utils/technologies'

/**
 * Accordéon « Source des dates de fin » (maquette 07), fermé par défaut, l'état de la source sur la ligne du titre : état de la synchronisation, champs lus,
 * changements du dernier passage. L'erreur du dernier passage reste au-dessus, toujours visible (un volet fermé est inerte : elle n'y serait ni vue ni lue).
 */
const props = defineProps<{ ecran: EcranTechnologiesApi }>()
const { t, d } = useI18n()
const { date } = useFormat()
const s = computed(() => props.ecran.synchronisation)
const etat = computed(() => {
  if (s.value.verrouille) return t('technologie.ecran.source.etat_verrouille')
  if (s.value.etat === 'inactif') return t('technologie.ecran.source.etat_inactif')
  const derniere = s.value.derniere
  return derniere === null
    ? t('technologie.ecran.source.etat_jamais', { n: s.value.frequenceJours })
    : t('technologie.ecran.source.etat_actif', { le: d(new Date(derniere.le), 'heure'), n: s.value.frequenceJours })
})
const valeur = (v: string | boolean | null): string => {
  if (v === null) return t('technologie.ecran.source.vide')
  if (typeof v === 'boolean') return t(`technologie.ecran.source.${v ? 'oui' : 'non'}`)
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? date(v) : v
}
</script>

<template>
  <div class="source-dates">
    <p
      v-if="s.erreur"
      class="erreur"
      role="alert"
    >
      {{ t(`technologie.synchronisation.erreur.${s.erreur}`) }}
    </p>
    <Accordeon
      :titre="t('technologie.ecran.source.titre')"
      :resume="etat"
    >
      <template #icone>
        <svg
          class="info"
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        ><circle
          cx="12"
          cy="12"
          r="9"
        /><path d="M12 11v5" /><path d="M12 8h.01" /></svg>
      </template>
      <div class="corps">
        <p class="detail">
          <span class="prov">{{ t('technologie.source.endoflife') }}</span> {{ t('technologie.ecran.source.detail') }}
        </p>
        <h3>{{ t('technologie.ecran.source.donne') }}</h3>
        <p>{{ t('technologie.ecran.source.champs') }}</p>
        <h3>{{ t('technologie.ecran.source.changements', ecran.changements.length) }}</h3>
        <ul class="def">
          <li
            v-for="c in ecran.changements"
            :key="`${c.technologie}:${c.cycle}`"
          >
            <i18n-t
              keypath="technologie.ecran.ligne"
              tag="span"
            >
              <template #version>
                <b>{{ t('technologie.ecran.version_cycle', { titre: c.titre, cycle: c.cycle }) }}</b>
              </template>
              <template #detail>
                {{ c.champs.map((ch) => t('technologie.ecran.source.changement', { champ: t(`technologie.champ.${ch.champ}`), avant: valeur(ch.avant), apres: valeur(ch.apres) })).join(t('notation.symbole.point')) }}
              </template>
            </i18n-t>
            <i18n-t
              v-if="c.aRevoir.length > 0"
              keypath="technologie.ecran.source.a_revoir"
              tag="span"
              class="ecart a-revoir"
            >
              <template #apps>
                <template
                  v-for="(a, i) in c.aRevoir"
                  :key="a.id"
                >
                  {{ i > 0 ? t('technologie.ecran.symbole.virgule') : '' }}<IdLink
                    :id="a.id"
                    :titre="a.titre"
                    en-ligne
                  />
                </template>
              </template>
            </i18n-t>
            <span
              v-else
              class="discret ecart"
            >{{ t('technologie.ecran.source.sans_effet') }}</span>
          </li>
          <li
            v-for="n in ecran.nouvellesVersions"
            :key="`n:${n.technologie}:${n.cycle}`"
          >
            {{ t('technologie.ecran.source.nouvelle', { titre: n.titre, cycle: n.cycle }) }}
          </li>
        </ul>
        <p class="discret">
          {{ t('technologie.ecran.source.rappel') }}
        </p>
      </div>
    </Accordeon>
  </div>
</template>

<style scoped>
.info { flex: none; color: var(--texte-secondaire); }
.corps { padding: 0.25rem 1rem 0.75rem; }
.detail, p { margin: 0 0 0.5rem; font-size: 0.86rem; }
h3 { margin: 0.6rem 0 0.2rem; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.03em; color: var(--texte-secondaire); }
.prov { padding: 0.05rem 0.45rem; border-radius: 99px; font-size: 0.75rem; background: var(--provenance-importe-fond); color: var(--provenance-importe-texte); }
.def { list-style: none; margin: 0 0 0.5rem; padding: 0; font-size: 0.85rem; }
.def li { padding: 0.3rem 0; border-top: 1px solid var(--bordure); }
.def li:first-child { border-top: 0; }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
.ecart { margin-left: 0.4rem; }
.a-revoir { color: color-mix(in srgb, var(--statut-attente) 60%, var(--texte)); }
.source-dates { display: grid; gap: 0.5rem; min-width: 0; }
.erreur { margin: 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
</style>
