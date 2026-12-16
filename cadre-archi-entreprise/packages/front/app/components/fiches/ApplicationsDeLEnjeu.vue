<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import Carte from '~/components/socle/Carte.vue'
import IdLink from '~/components/socle/IdLink.vue'
import type { FicheVue } from '~/utils/fiches/types'

/**
 * Applications d'un enjeu (C5), en lecture seule : celles qui servent une capacité visée par l'enjeu. Rien n'est posé ici : le lien se pose sur la
 * capacité. Les capacités visées viennent de la fiche ; les applications, de la fiche de chaque capacité (ses liens entrants « sert »).
 */
const props = defineProps<{ fiche: FicheVue }>()
const { t } = useI18n()
const api = useApiObjets()
type AppServie = { id: string; titre: string; via: { id: string; titre: string }[] }
const applications = ref<readonly AppServie[]>([])
const charger = async (): Promise<void> => {
  const capacites = props.fiche.sections.find((s) => s.cle === 'sortant_vise_capacite')?.lignes ?? []
  const lus = await Promise.all(capacites.map(async (c) => {
    try {
      const f = await api.lireFiche({ id: c.id })
      return { capacite: c, apps: f.entrants.filter((e) => e.lien.type === 'sert' && e.source.type === 'application').map((e) => e.source) }
    } catch { return { capacite: c, apps: [] } }
  }))
  const parApp = new Map<string, AppServie>()
  for (const { capacite, apps } of lus) {
    for (const a of apps) {
      const deja = parApp.get(a.id) ?? { id: a.id, titre: a.titre, via: [] }
      deja.via.push({ id: capacite.id, titre: capacite.titre ?? capacite.id })
      parApp.set(a.id, deja)
    }
  }
  applications.value = [...parApp.values()]
}
onMounted(() => { void charger() })
watch(() => [props.fiche.id, props.fiche.empreinte], () => { void charger() })
</script>

<template>
  <Carte
    :titre="t('fiche.enjeu_applications.titre')"
    data-testid="applications-enjeu"
  >
    <table
      v-if="applications.length > 0"
      v-cartes
      class="tableau"
    >
      <thead>
        <tr>
          <th scope="col">
            {{ t('fiche.enjeu_applications.application') }}
          </th>
          <th scope="col">
            {{ t('fiche.touche_app.via') }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="a in applications"
          :key="a.id"
        >
          <td><IdLink :id="a.id" /> {{ a.titre }}</td>
          <td>
            <span
              v-for="(c, i) in a.via"
              :key="c.id"
            ><template v-if="i > 0">, </template><IdLink :id="c.id" /> {{ c.titre }}</span>
          </td>
        </tr>
      </tbody>
    </table>
    <p
      v-else
      class="vide"
    >
      {{ t('fiche.enjeu_applications.vide') }}
    </p>
    <p class="vide">
      {{ t('fiche.enjeu_applications.lecture') }}
    </p>
  </Carte>
</template>

<style scoped>
.tableau { width: 100%; border-collapse: collapse; }
th { text-align: left; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.03em; color: var(--texte-secondaire); padding: 0.3rem 0.5rem; border-bottom: 1px solid var(--bordure); }
td { padding: 0.45rem 0.5rem; border-bottom: 1px solid var(--bordure); }
.vide { margin: 0.5rem 0 0; color: var(--texte-secondaire); }
</style>
