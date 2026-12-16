<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useApiObjets } from '~/api/objets'
import { useApiParametrage } from '~/api/parametrage'
import { useI18n } from 'vue-i18n'
import PastilleOrigine from '~/components/socle/PastilleOrigine.vue'
import { lireErreurApi } from '~/utils/actions'
import type { ResumeApi } from '~/utils/fiches/types'
import MessageErreur from '~/components/socle/MessageErreur.vue'

/**
 * Initiatives en cartes, une colonne par portefeuille et une colonne « Non affectées » : glisser une carte dans une colonne la rattache
 * (commande `rattacherInitiative`, le serveur revalide les rôles). Le menu « Déplacer vers » de chaque carte donne le même geste au clavier.
 */
type Carte = ResumeApi & { extrait: Record<string, string | number | null> }
const NON_AFFECTEES = ''
const { t, te } = useI18n()
const api = useApiObjets()
const apiParametrage = useApiParametrage()
const { parametrage, charger: chargerParametrage } = useParametrage()
const { aRole } = useSession()
const cartes = ref<Carte[]>([])
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const erreur = ref('')
const annonce = ref('')
const glissee = ref<string | null>(null)
const survol = ref<string | null>(null)
const peutDeplacer = computed(() => aRole('architecte', 'porteur'))

const portefeuilleDe = (c: Carte): string => String(c.extrait['portefeuille'] ?? NON_AFFECTEES)
const colonnes = computed(() => {
  const connus = parametrage.value.portefeuilles.map((p) => ({ code: p.code, libelle: p.libelle }))
  const codes = new Set(connus.map((c) => c.code))
  // Un code absent du paramétrage reste visible (alerte « inconnu »), dans sa propre colonne.
  const inconnus = [...new Set(cartes.value.map(portefeuilleDe))].filter((c) => c !== NON_AFFECTEES && !codes.has(c)).map((c) => ({ code: c, libelle: c }))
  return [{ code: NON_AFFECTEES, libelle: t('portefeuilles.vue.non_affectees') }, ...connus, ...inconnus]
})
const deLaColonne = (code: string): Carte[] => cartes.value.filter((c) => portefeuilleDe(c) === code)

const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    cartes.value = await api.listerObjets<Carte>({ type: 'initiative' })
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(() => {
  void chargerParametrage()
  void charger()
})

/** Mise à jour immédiate, annulée si le serveur refuse. */
const deplacer = async (id: string, code: string): Promise<void> => {
  const carte = cartes.value.find((c) => c.id === id)
  if (!carte || portefeuilleDe(carte) === code) return
  const avant = carte.extrait['portefeuille'] ?? null
  erreur.value = ''
  carte.extrait['portefeuille'] = code === NON_AFFECTEES ? null : code
  try {
    await apiParametrage.rattacherInitiative({ id, portefeuille: code === NON_AFFECTEES ? null : code })
    annonce.value = t('portefeuilles.vue.deplacee', { id, portefeuille: colonnes.value.find((c) => c.code === code)?.libelle ?? code })
  } catch (e) {
    carte.extrait['portefeuille'] = avant
    const cle = `erreur.${lireErreurApi(e).code}`
    erreur.value = te(cle) ? t(cle, { champ: 'portefeuille' }) : t('erreur.generique')
  }
}
const debutGlisse = (e: DragEvent, id: string): void => {
  glissee.value = id
  e.dataTransfer?.setData('text/plain', id)
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
}
const finGlisse = (): void => {
  glissee.value = null
  survol.value = null
}
const lacher = (e: DragEvent, code: string): void => {
  e.preventDefault()
  const id = e.dataTransfer?.getData('text/plain') || glissee.value
  finGlisse()
  if (id) void deplacer(id, code)
}
const surChoix = (id: string, e: Event): void => {
  void deplacer(id, (e.target as HTMLSelectElement).value)
}
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur'"
    @reessayer="charger"
  />
  <div v-else>
    <p class="aide">
      {{ peutDeplacer ? t('portefeuilles.vue.aide') : t('portefeuilles.vue.lecture_seule') }}
    </p>
    <MessageErreur
      :message="erreur"
    />
    <p
      role="status"
      class="visuel-cache"
    >
      {{ annonce }}
    </p>
    <div class="colonnes">
      <section
        v-for="col in colonnes"
        :key="col.code"
        class="colonne"
        :class="{ 'colonne--survol': survol === col.code, 'colonne--libre': col.code === NON_AFFECTEES }"
        :aria-label="col.libelle"
        @dragover.prevent="peutDeplacer && (survol = col.code)"
        @dragleave="survol === col.code && (survol = null)"
        @drop="peutDeplacer && lacher($event, col.code)"
      >
        <header class="colonne-tete">
          <h3>{{ col.libelle }}</h3>
          <span class="compte">{{ deLaColonne(col.code).length }}</span>
        </header>
        <p
          v-if="deLaColonne(col.code).length === 0"
          class="vide"
        >
          {{ t('portefeuilles.vue.vide') }}
        </p>
        <article
          v-for="c in deLaColonne(col.code)"
          :key="c.id"
          class="carte-ini"
          :class="{ 'carte-ini--glissee': glissee === c.id }"
          :draggable="peutDeplacer"
          @dragstart="debutGlisse($event, c.id)"
          @dragend="finGlisse"
        >
          <div class="ligne">
            <IdLink :id="c.id" />
            <Pill
              type="initiative"
              :code="c.statut"
            />
          </div>
          <p class="titre">
            {{ c.titre }}
          </p>
          <div class="ligne">
            <PastilleOrigine
              v-if="c.extrait['origine']"
              :code="String(c.extrait['origine'])"
              :origines="parametrage.origines"
            />
            <span
              v-if="c.extrait['dateSouhaitee']"
              class="date"
            >{{ c.extrait['dateSouhaitee'] }}</span>
          </div>
          <label
            v-if="peutDeplacer"
            class="deplacer"
          >
            <span class="visuel-cache">{{ t('portefeuilles.vue.deplacer', { id: c.id }) }}</span>
            <select
              class="selecteur"
              :value="col.code"
              @change="surChoix(c.id, $event)"
            >
              <option
                v-for="o in colonnes"
                :key="o.code"
                :value="o.code"
              >
                {{ o.libelle }}
              </option>
            </select>
          </label>
        </article>
      </section>
    </div>
  </div>
</template>

<style scoped>
.aide { margin: 0 0 1rem; color: var(--texte-secondaire); }
.colonnes { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(16rem, 1fr); gap: 1rem; overflow-x: auto; padding-bottom: 0.5rem; align-items: start; }
.colonne { display: grid; gap: 0.7rem; align-content: start; min-height: 12rem; padding: 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface-douce); transition: border-color var(--duree-effet) ease, background-color var(--duree-effet) ease; }
@media (max-width: 56.25rem) { .colonne { grid-template-columns: minmax(0, 1fr); } }
.colonne--libre { border-style: dashed; }
.colonne--survol { border-color: var(--couleur-accent); background: color-mix(in srgb, var(--couleur-accent) 8%, var(--surface-douce)); }
.colonne-tete { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
.colonne-tete h3 { margin: 0; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.compte { min-width: 1.5rem; padding: 0 0.45rem; text-align: center; border-radius: 999px; border: 1px solid var(--bordure-controle); background: var(--surface); font-size: 0.8125rem; font-weight: 600; }
.vide { margin: 0; padding: 1rem 0; text-align: center; font-size: 0.875rem; color: var(--texte-secondaire); }
.carte-ini { display: grid; gap: 0.5rem; padding: 0.75rem 0.85rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
@media (max-width: 56.25rem) { .carte-ini { grid-template-columns: minmax(0, 1fr); } }
.carte-ini[draggable='true'] { cursor: grab; }
.carte-ini[draggable='true']:hover { border-color: var(--couleur-accent); }
.carte-ini--glissee { opacity: 0.45; }
.ligne { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; }
.titre { margin: 0; font-weight: 600; }
.date { font-size: 0.8125rem; color: var(--texte-secondaire); }
.deplacer .selecteur { width: 100%; font-size: 0.8125rem; padding: 0.25rem 0.5rem; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
