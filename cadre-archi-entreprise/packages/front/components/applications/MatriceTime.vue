<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { lienFiche } from '~/utils/ids'
import { COULEUR_QUADRANT, positionDansQuadrant, QUADRANTS, type MatriceApi, type PointTime } from '~/utils/time'
import type { CodeTime } from '~/utils/capacites'

/**
 * Matrice TIME 2x2 (spec, Écrans › 10 ; maquette 10) : adéquation fonctionnelle en vertical, santé technique en horizontal.
 * Chaque application est dans le quadrant de son classement enregistré ; un changement de classement passe par un ADR,
 * donc la matrice est en lecture seule. Les applications sans classement sont listées sous le 2x2.
 */
const { t } = useI18n()
const api = useApi()
const matrice = ref<MatriceApi | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')

const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    matrice.value = await api.lire<MatriceApi>('matrice-time')
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)

/** Position posée par le CSSOM (jamais d'attribut `style` : CSP). */
const placer = (el: unknown, quadrant: CodeTime, point: PointTime, rang: number): void => {
  if (!(el instanceof HTMLElement)) return
  const { x, y } = positionDansQuadrant(quadrant, point, rang)
  el.style.setProperty('--x', `${String(x)}%`)
  el.style.setProperty('--y', `${String(y)}%`)
  el.dataset['cote'] = x > 50 ? 'gauche' : 'droite'
}
const description = (p: PointTime): string => (p.ecart ? `${p.titre} : ${t('matrice_time.ecart')}` : p.titre)
</script>

<template>
  <Carte :titre="t('matrice_time.titre')">
    <template #action>
      <span class="axes">{{ t('matrice_time.axes') }}</span>
    </template>
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur' || !matrice"
      @reessayer="charger"
    />
    <EtatVide
      v-else-if="matrice.total === 0"
      :titre="t('matrice_time.vide_titre')"
      :texte="t('matrice_time.vide_texte')"
    />
    <template v-else>
      <div class="cadre">
        <span class="axe axe--vertical">{{ t('matrice_time.axe_adequation') }}</span>
        <div class="grille">
          <section
            v-for="q in QUADRANTS"
            :key="q"
            class="quadrant"
            :class="`quadrant--${COULEUR_QUADRANT[q]}`"
            :data-quadrant="q"
            :aria-label="t(`matrice_time.quadrant.${q}.titre`)"
          >
            <h3 class="quadrant-titre">
              {{ t(`matrice_time.quadrant.${q}.titre`) }}
            </h3>
            <p class="quadrant-texte">
              {{ t(`matrice_time.quadrant.${q}.description`) }}
            </p>
            <ul class="points">
              <li
                v-for="(p, rang) in matrice.quadrants[q]"
                :key="p.id"
                :ref="(el) => placer(el, q, p, rang)"
                class="point"
              >
                <NuxtLink
                  :to="lienFiche(p.id)"
                  class="point-lien"
                  :class="{ 'point-lien--ecart': p.ecart }"
                  :title="description(p)"
                  :aria-label="description(p)"
                >
                  <span
                    class="point-marque"
                    aria-hidden="true"
                  />
                  <span class="point-titre">{{ p.titre }}</span>
                </NuxtLink>
              </li>
            </ul>
          </section>
        </div>
        <span class="axe axe--horizontal">{{ t('matrice_time.axe_sante') }}</span>
      </div>
      <div
        v-if="matrice.nonClassees.length > 0"
        class="non-classees"
      >
        <h3 class="non-classees-titre">
          {{ t('matrice_time.non_classees') }}
        </h3>
        <ul class="non-classees-liste">
          <li
            v-for="p in matrice.nonClassees"
            :key="p.id"
          >
            <NuxtLink
              :to="lienFiche(p.id)"
              class="non-classee"
            >
              {{ p.titre }}
            </NuxtLink>
          </li>
        </ul>
      </div>
      <p
        v-if="matrice.quadrants.migrate.concat(matrice.quadrants.invest, matrice.quadrants.eliminate, matrice.quadrants.tolerate).some((p) => p.ecart)"
        class="legende-ecart"
      >
        {{ t('matrice_time.legende_ecart') }}
      </p>
    </template>
  </Carte>
</template>

<style scoped>
.axes { color: var(--texte-secondaire); font-size: 0.875rem; }
.cadre { display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-rows: auto auto; gap: 0.5rem 0.4rem; }
.axe { color: var(--texte-secondaire); font-size: 0.8125rem; }
.axe--vertical { writing-mode: vertical-rl; transform: rotate(180deg); text-align: center; }
.axe--horizontal { grid-column: 2; text-align: center; }
.grille { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; }
.quadrant {
  --quadrant-couleur: var(--statut-brouillon);
  position: relative; min-height: 13rem; padding: 0.75rem 1rem; border-radius: var(--rayon-petit);
  background: color-mix(in srgb, var(--quadrant-couleur) 14%, var(--surface));
}
.quadrant--attente { --quadrant-couleur: var(--statut-attente); }
.quadrant--conforme { --quadrant-couleur: var(--statut-conforme); }
.quadrant--ecart { --quadrant-couleur: var(--statut-ecart); }
.quadrant--brouillon { --quadrant-couleur: var(--statut-brouillon); }
.quadrant-titre { margin: 0; font-size: 1rem; font-weight: 700; color: var(--texte); }
.quadrant-texte { margin: 0.1rem 0 0; font-size: 0.875rem; color: var(--texte-secondaire); }
.points { list-style: none; margin: 0; padding: 0; position: absolute; inset: 3.5rem 0.5rem 0.5rem; }
.point { position: absolute; left: var(--x, 50%); top: var(--y, 50%); transform: translate(-0.4rem, -50%); max-width: 45%; }
/* Dans la moitié droite du quadrant, l'étiquette passe à gauche du repère pour rester dans le cadre. */
.point[data-cote='gauche'] { transform: translate(calc(-100% + 0.4rem), -50%); }
.point[data-cote='gauche'] .point-lien { flex-direction: row-reverse; }
.point-lien { display: inline-flex; align-items: center; gap: 0.3rem; color: var(--texte); text-decoration: none; font-size: 0.875rem; }
.point-lien:hover .point-titre { text-decoration: underline; }
.point-marque { flex: none; width: 0.8rem; height: 0.8rem; border-radius: 50%; border: 2px solid var(--couleur-accent); background: var(--surface); }
.point-lien--ecart .point-marque { border-color: var(--statut-attente); background: var(--statut-attente); }
.point-titre { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.non-classees { margin-top: 1rem; }
.non-classees-titre { margin: 0 0 0.4rem; font-size: 0.8125rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--texte-secondaire); }
.non-classees-liste { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.4rem; }
.non-classee { display: inline-block; padding: 0.15rem 0.6rem; border: 1px dashed var(--bordure); border-radius: 999px; color: var(--texte-secondaire); text-decoration: none; font-size: 0.875rem; }
.legende-ecart { margin: 0.75rem 0 0; color: var(--texte-secondaire); font-size: 0.8125rem; }
</style>
