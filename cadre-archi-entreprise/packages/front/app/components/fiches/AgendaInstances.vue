<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useApiInstances } from '~/api/instances'
import { useI18n } from 'vue-i18n'
import { libelleAgenda, type AgendaApi } from '~/utils/agenda'

/**
 * Agenda des instances (`GET /agenda`) : pour chaque instance (comité de portefeuille, comité DSI, revue d'architecture), la
 * prochaine séance et la liste des séances avec le nombre de décisions inscrites. La prochaine séance est calculée par le serveur.
 */
const { t, te } = useI18n()
const api = useApiInstances()
const { date } = useFormat()
const { parametrage, charger: chargerParametrage, libelle: libellePortefeuille } = useParametrage()
const agendas = ref<readonly AgendaApi[]>([])
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
onMounted(async () => {
  void chargerParametrage()
  try {
    agendas.value = await api.lireAgenda()
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
})
const titre = (a: AgendaApi): string => libelleAgenda(a, (c) => (te(`code.type_instance.${c}`) ? t(`code.type_instance.${c}`) : c), libellePortefeuille)
/** Instance de référence du portefeuille (paramétrage), résolue en objet : un lien vers sa fiche. */
const instanceDuPortefeuille = (a: AgendaApi): { id: string; titre: string } | null =>
  parametrage.value.portefeuilles.find((p) => p.code === a.portefeuille)?.instanceLien ?? null
const prochaine = computed(() => (a: AgendaApi) => a.seances.find((s) => s.id === a.prochaine))
</script>

<template>
  <Carte :titre="t('instances.agenda_titre')">
    <Chargement v-if="etat === 'chargement'" />
    <Erreur v-else-if="etat === 'erreur'" />
    <EtatVide
      v-else-if="agendas.length === 0"
      :titre="t('instances.agenda_vide_titre')"
      :texte="t('instances.agenda_vide_texte')"
    />
    <div
      v-else
      class="agendas"
    >
      <section
        v-for="a in agendas"
        :key="`${a.typeInstance}|${a.portefeuille ?? ''}`"
        class="agenda"
        :aria-label="titre(a)"
      >
        <h3 class="agenda-titre">
          {{ titre(a) }}
        </h3>
        <p
          v-if="instanceDuPortefeuille(a)"
          class="reference"
        >
          {{ t('instances.instance_du_portefeuille') }}
          <IdLink
            :id="instanceDuPortefeuille(a)?.id ?? ''"
            :titre="instanceDuPortefeuille(a)?.titre"
          />
        </p>
        <p
          v-if="prochaine(a)"
          class="prochaine"
        >
          {{ t('instances.prochaine') }}
          <IdLink
            :id="prochaine(a)?.id ?? ''"
            :titre="t('instances.seance_du', { date: date(prochaine(a)?.date ?? '') })"
            en-ligne
          />
        </p>
        <p
          v-else
          class="aucune"
        >
          {{ t('instances.aucune_seance') }}
        </p>
        <ul class="seances">
          <li
            v-for="s in a.seances"
            :key="s.id"
          >
            <IdLink
              :id="s.id"
              :titre="t('instances.seance_du', { date: date(s.date) })"
              en-ligne
            />
            <Pill
              type="instance"
              :code="s.statut"
            />
            <span class="decisions">{{ t('instances.decisions_inscrites', s.decisions) }}</span>
          </li>
        </ul>
      </section>
    </div>
  </Carte>
</template>

<style scoped>
.agendas {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fill, minmax(min(18rem, 100%), 1fr));
}
.agenda {
  border: 1px solid var(--bordure);
  border-radius: var(--rayon);
  padding: 0.8rem 1rem;
}
.agenda-titre {
  margin: 0 0 0.4rem;
  font-size: 1rem;
}
.reference {
  margin: 0 0 0.4rem;
  color: var(--texte-secondaire);
  font-size: 0.9rem;
}
.prochaine {
  margin: 0 0 0.6rem;
  font-weight: 600;
}
.aucune {
  margin: 0 0 0.6rem;
  color: var(--texte-secondaire);
}
.seances {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.35rem;
}
.seances li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
.decisions {
  color: var(--texte-secondaire);
  font-size: 0.85rem;
}
</style>
