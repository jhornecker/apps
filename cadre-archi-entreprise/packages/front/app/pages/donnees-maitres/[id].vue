<script setup lang="ts">
import { computed, ref, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import EditeurCirculation from '~/components/donnees-maitres/EditeurCirculation.vue'
import PastilleMaitre from '~/components/donnees-maitres/PastilleMaitre.vue'
import { applicationsDe, comptesRoles, etatSelon, maitresDe, trouverDonnee, type Maitre } from '~/utils/donnees-maitres-simule'

/** Fiche d'une donnée maître (UX-E23-F02, PNG 02 et 02b) : description, domaine, systèmes maîtres, graphe de circulation. Données SIMULÉES. */
const { t } = useI18n()
const route = useRoute()
const donnee = computed(() => trouverDonnee(String(route.params['id'])))
watchEffect(() => {
  definirEcran({
    titre: donnee.value?.nom ?? t('donnees_maitres.titre'),
    fil: [{ libelle: t('donnees_maitres.titre'), to: '/donnees-maitres' }],
  })
})
/** Les maîtres suivent les cases cochées dans l'éditeur, avant même l'enregistrement. */
const maitres = ref<Maitre[]>([])
watch(donnee, (d) => { maitres.value = d === undefined ? [] : maitresDe(d) }, { immediate: true })
const etat = computed(() => etatSelon(maitres.value.length))
const comptes = computed(() => (donnee.value === undefined ? { cree: 0, modifie: 0, lit: 0 } : comptesRoles(donnee.value)))
const phrase = computed(() => (etat.value === 'plusieurs' ? t('donnees_maitres.maitre.phrase_plusieurs', { n: maitres.value.length }) : t(`donnees_maitres.maitre.phrase_${etat.value}`)))
const nbApplications = computed(() => (donnee.value === undefined ? 0 : applicationsDe(donnee.value)))
</script>

<template>
  <div
    v-if="donnee"
    class="fiche"
  >
    <div class="titre">
      <Pill
        couleur="nuance"
        :libelle="t('donnees_maitres.agregat')"
      />
      <span class="resume">{{ t('donnees_maitres.fiche.resume', { applications: t('donnees_maitres.applications', { n: nbApplications }, nbApplications), ...comptes }) }}</span>
    </div>
    <Carte>
      <div class="bandeau">
        <section>
          <h2>{{ t('donnees_maitres.fiche.description') }}</h2>
          <p>{{ donnee.description }}</p>
        </section>
        <section>
          <h2>{{ t('donnees_maitres.fiche.domaine') }}</h2>
          <Pill
            couleur="brouillon"
            :libelle="donnee.domaine"
          />
        </section>
        <section>
          <h2>{{ t('donnees_maitres.fiche.maitres') }}</h2>
          <ul class="maitres">
            <li
              v-for="m in maitres"
              :key="m.cle"
            >
              <i :class="['point', etat]" />
              <NuxtLink
                v-if="m.application"
                :to="`/fiches/${m.application}`"
                class="nom"
              >{{ m.nom }}</NuxtLink>
              <span
                v-else
                class="nom"
              >{{ m.nom }}</span>
              <span
                v-if="m.application"
                class="id"
              >{{ m.application }}</span>
            </li>
          </ul>
          <PastilleMaitre
            :etat="etat"
            :nombre="maitres.length"
          />
          <span class="phrase">{{ phrase }}</span>
        </section>
      </div>
    </Carte>
    <p
      v-if="etat === 'plusieurs'"
      class="alerte"
      role="note"
    >
      {{ t('donnees_maitres.fiche.alerte_plusieurs', { n: maitres.length, nom: donnee.nom }) }}
    </p>
    <EditeurCirculation
      :key="donnee.id"
      :donnee="donnee"
      @maitres="maitres = $event"
    />
    <p class="simulee">
      {{ t('donnees_maitres.simulee') }}
    </p>
  </div>
  <Carte v-else>
    <p>{{ t('donnees_maitres.fiche.introuvable') }}</p>
    <NuxtLink to="/donnees-maitres">
      {{ t('donnees_maitres.fiche.retour') }}
    </NuxtLink>
  </Carte>
</template>

<style scoped>
.fiche { display: grid; gap: 1rem; }
.titre { display: flex; gap: 0.75rem; align-items: center; flex-wrap: wrap; }
.resume { color: var(--texte-secondaire); font-size: 0.9375rem; }
.bandeau { display: grid; grid-template-columns: 1.4fr 0.7fr 1fr; gap: 1.5rem; }
.bandeau h2 { margin: 0 0 0.4rem; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--texte-secondaire); }
.bandeau p { margin: 0; }
.maitres { list-style: none; margin: 0 0 0.4rem; padding: 0; display: grid; gap: 0.3rem; }
.maitres li { display: flex; align-items: center; gap: 0.4rem; }
.maitres .nom { font-weight: 700; color: var(--texte); text-decoration: none; }
.maitres .nom:hover { text-decoration: underline; }
.maitres .id { font-family: var(--police-mono); font-size: 0.8125rem; padding: 0.05rem 0.4rem; border-radius: var(--rayon-petit); background: var(--surface-douce); border: 1px solid var(--bordure); }
.phrase { display: block; margin-top: 0.3rem; font-size: 0.875rem; color: var(--texte-secondaire); }
.point { display: inline-block; flex: none; width: 0.7rem; height: 0.7rem; border-radius: 3px; vertical-align: -1px; background: var(--statut-brouillon); }
.point.unique { background: var(--statut-conforme); }
.point.plusieurs { background: var(--statut-attente); }
.alerte { margin: 0; padding: 0.5rem 0.75rem; border: 1px solid var(--statut-attente); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); }
.simulee { margin: 0; font-size: 0.875rem; color: var(--texte-secondaire); font-style: italic; }
@media (max-width: 760px) { .bandeau { grid-template-columns: 1fr; } }
</style>
