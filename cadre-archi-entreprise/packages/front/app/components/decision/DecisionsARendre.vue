<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiInstances } from '~/api/instances'
import { useApiObjets } from '~/api/objets'
import Pill from '~/components/socle/Pill.vue'
import IdLink from '~/components/socle/IdLink.vue'
import { titreLisible } from '~/utils/dates'
import { lienFiche } from '~/utils/ids'
import { nomDecideur } from '~/utils/geste-decision'

/**
 * Le geste de décision dans le Flash (UX-E29-F04, PNG `proposition` § 3) : « Mes décisions à rendre » (vue du décideur) ou « À faire trancher » (vue de l'architecte), en tête, en ambre.
 * Les décisions en attente viennent de `GET /decisions-en-attente` (existant) ; le titre, qui tranche et la séance de la fiche. Rien n'est calculé ici. Le bloc est omis pour les autres profils.
 */
type Ligne = { id: string; type: string; titre: string; qui: string; seance: string | undefined; seanceTitre: string | undefined; jours: number }
const MAX = 5
const { t } = useI18n()
const instances = useApiInstances()
const objets = useApiObjets()
const { etat: session } = useSession()
const lignes = ref<Ligne[]>([])
const erreur = ref(false)
/** Faux tant que la liste n'est pas lue : ni « 0 » ni « aucune décision » ne s'affichent avant. */
const lue = ref(false)
const vue = computed<'decideur' | 'architecte' | null>(() => (session.value.roles.includes('decideur') ? 'decideur' : session.value.roles.includes('architecte') ? 'architecte' : null))
onMounted(async () => {
  if (vue.value === null) return
  try {
    const groupes = await instances.lireDecisionsEnAttente({ groupe: 'enjeu' })
    const toutes = groupes.flatMap((g) => g.adrs)
    const attente = toutes.filter((a, i) => toutes.findIndex((b) => b.adr === a.adr) === i).sort((a, b) => b.attenteJours - a.attenteJours).slice(0, MAX)
    const lus: Ligne[] = []
    for (const a of attente) {
      const fiche = await objets.lireFiche({ id: a.adr })
      const o = fiche.objet
      const noms = fiche.noms
      const liens = Array.isArray(o['liens']) ? (o['liens'] as { type?: string; cible?: string }[]) : []
      const d = o['decideur']
      const seance = liens.find((l) => l.type === 'inscrit_a')?.cible
      let seanceTitre: string | undefined
      if (seance !== undefined) {
        try { seanceTitre = titreLisible(String((await objets.lireFiche({ id: seance })).objet['titre'] ?? seance)) } catch { seanceTitre = undefined }
      }
      lus.push({
        id: a.adr, type: String(o['typeDecision'] ?? ''), titre: String(o['titre'] ?? a.adr), jours: a.attenteJours, seance, seanceTitre,
        qui: nomDecideur(d, noms),
      })
    }
    lignes.value = lus
  } catch {
    erreur.value = true
  } finally {
    lue.value = true
  }
})
</script>

<template>
  <section
    v-if="vue !== null"
    class="decisions"
    data-testid="decisions-a-rendre"
  >
    <header>
      <h2>{{ vue === 'decideur' ? t('geste_decision.flash.titre_rendre') : t('geste_decision.flash.titre_trancher') }}</h2>
      <Pill
        v-if="lue && !erreur"
        couleur="attente"
        :libelle="String(lignes.length)"
      />
      <span class="aide">{{ vue === 'decideur' ? t('geste_decision.flash.vue_decideur') : t('geste_decision.flash.vue_architecte') }}</span>
    </header>
    <p
      v-if="erreur"
      class="aide"
    >
      {{ t('geste_decision.flash.erreur') }}
    </p>
    <div
      v-else-if="!lue"
      class="squelette"
      role="status"
    >
      <span class="sr-seul">{{ t('geste_decision.flash.chargement') }}</span>
      <span
        v-for="i in 3"
        :key="i"
        class="ligne-squelette"
        aria-hidden="true"
      />
    </div>
    <p
      v-else-if="lignes.length === 0"
      class="aide"
    >
      {{ t('geste_decision.flash.vide') }}
    </p>
    <ul v-else>
      <li
        v-for="l in lignes"
        :key="l.id"
      >
        <div class="texte">
          <b>{{ l.titre }}</b> <IdLink :id="l.id" />
          <span class="aide">
            <template v-if="l.type">{{ t(`code.type_decision.${l.type}`) }} · </template><template v-if="vue === 'architecte' && l.qui">{{ t('geste_decision.flash.tranche', { qui: l.qui }) }} · </template>{{ l.seance ? (l.seanceTitre ?? l.seance) : t('geste_decision.flash.sans_seance') }} · {{ t('geste_decision.flash.attente', { n: l.jours }, l.jours) }}
          </span>
        </div>
        <NuxtLink
          :to="lienFiche(l.id)"
          class="bouton"
          :class="{ ambre: vue === 'decideur' && l.seance }"
        >
          {{ vue === 'decideur' ? (l.seance ? t('geste_decision.flash.rendre') : t('geste_decision.flash.inscrire')) : (l.seance ? t('geste_decision.flash.ouvrir') : t('geste_decision.flash.inscrire')) }}
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.decisions { padding: 0.8rem 1rem; border: 1px solid var(--statut-attente); border-radius: var(--rayon); background: color-mix(in srgb, var(--statut-attente) 7%, var(--surface)); }
header { display: flex; gap: 0.7rem; align-items: baseline; margin-bottom: 0.5rem; }
h2 { margin: 0; font-size: 1rem; }
.aide { color: var(--texte-secondaire); font-size: 0.875rem; }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.4rem; }
@media (max-width: 56.25rem) { ul { grid-template-columns: minmax(0, 1fr); } }
li { display: flex; justify-content: space-between; gap: 1rem; align-items: center; padding: 0.45rem 0.7rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.texte { display: block; }
.texte .aide { display: block; }
.bouton { padding: 0.25rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); text-decoration: none; color: var(--texte); white-space: nowrap; }
.bouton.ambre { background: var(--statut-attente); border-color: var(--statut-attente); color: var(--couleur-sur-statut); font-weight: 600; }
.squelette { display: grid; gap: 0.5rem; }
.ligne-squelette { height: 2.1rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 14%, var(--surface)); animation: pulse 1.2s ease-in-out infinite; }
.sr-seul { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@keyframes pulse { 50% { opacity: 0.45; } }
@media (prefers-reduced-motion: reduce) { .ligne-squelette { animation: none; } }
</style>
