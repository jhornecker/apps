<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import TableauParc from '~/components/notation/TableauParc.vue'
import type { NotationParcApi } from '~/utils/notation'

/**
 * « Noter le parc » (UX-E10-F09, maquette 06, vue parc) : compteurs, tableau trié par le serveur, saisie directe ; import et export
 * xlsx, assistant : désactivés avec leur raison jusqu'au lot qui les livre.
 */
const { t } = useI18n()
const api = useApi()
definirEcran({ titre: t('notation.parc.titre'), fil: [{ libelle: t('navigation.applications'), to: '/applications' }, { libelle: t('notation.parc.titre') }] })
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const parc = ref<NotationParcApi | null>(null)
const tri = ref<{ cle: string; sens: 'asc' | 'desc' } | null>(null)
let numero = 0
const charger = async (): Promise<void> => {
  numero += 1
  const moi = numero
  const q = tri.value === null ? '' : `?tri=${encodeURIComponent(tri.value.cle)}&sens=${tri.value.sens}`
  try {
    const lu = await api.lire<NotationParcApi>(`notation/parc${q}`)
    if (moi !== numero) return
    parc.value = lu
    etat.value = 'pret'
  } catch {
    if (moi === numero) etat.value = 'erreur'
  }
}
onMounted(charger)
const trier = (suivant: { cle: string; sens: 'asc' | 'desc' }): void => {
  tri.value = suivant
  void charger()
}
const compteurs = computed(() => {
  const c = parc.value?.compteurs
  if (!c) return []
  return [
    { cle: 'applications', valeur: c.applications, ton: 'accent' },
    { cle: 'placees', valeur: c.placees, ton: 'ok' },
    { cle: 'sans_note', valeur: c.sansNoteNiTime, ton: 'ko' },
    { cle: 'a_revoir', valeur: c.aRevoir, ton: 'att' },
    { cle: 'propositions', valeur: c.propositions, ton: 'ia' },
  ]
})
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !parc"
    @reessayer="charger"
  />
  <div
    v-else
    class="parc"
  >
    <ul class="kpis">
      <li
        v-for="k in compteurs"
        :key="k.cle"
        :class="k.ton"
      >
        <b>{{ k.valeur }}</b> {{ t(`notation.parc.compteur.${k.cle}`) }}
      </li>
    </ul>
    <Carte :titre="t('notation.parc.tableau')">
      <template #action>
        <span class="gestes">
          <BoutonGeste
            :geste="parc.gestes.exporter"
            :libelle="t('notation.parc.exporter')"
          />
          <BoutonGeste
            :geste="parc.gestes.importer"
            :libelle="t('notation.parc.importer')"
          />
          <BoutonGeste
            :geste="parc.gestes.assistant"
            :libelle="t('notation.parc.assistant')"
          />
        </span>
      </template>
      <p class="aide">
        {{ t('notation.parc.aide') }}
      </p>
      <EtatVide
        v-if="parc.lignes.length === 0"
        :titre="t('notation.parc.vide')"
      />
      <div
        v-else
        class="defile"
      >
        <TableauParc
          :parc="parc"
          @trier="trier"
          @change="charger"
        />
      </div>
    </Carte>
  </div>
</template>

<style scoped>
.parc { display: grid; gap: 1rem; }
.kpis { display: flex; flex-wrap: wrap; gap: 0.6rem; margin: 0; padding: 0; list-style: none; }
.kpis li { padding: 0.5rem 0.9rem; font-size: 0.86rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); }
.kpis b { font-size: 1.15rem; margin-right: 0.25rem; }
.kpis .accent { outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
.kpis .ok { color: color-mix(in srgb, var(--statut-conforme) 55%, var(--texte)); background: color-mix(in srgb, var(--statut-conforme) 10%, var(--surface)); }
.kpis .ko { color: color-mix(in srgb, var(--statut-ecart) 55%, var(--texte)); background: color-mix(in srgb, var(--statut-ecart) 8%, var(--surface)); }
.kpis .att { color: color-mix(in srgb, var(--statut-attente) 55%, var(--texte)); background: color-mix(in srgb, var(--statut-attente) 10%, var(--surface)); }
.kpis .ia { color: var(--provenance-assistant-texte); background: var(--provenance-assistant-fond); }
.gestes { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); font-size: 0.85rem; }
.defile { max-width: 100%; overflow-x: auto; }
</style>
