/**
 * Seul script du hub, servi à `/hub.js` (CSP `default-src 'self'` : rien en ligne). À l'envoi d'un formulaire, bloque
 * tous ses boutons (pas de double création d'application Entra) et montre un petit rond sur le bouton cliqué.
 * Sans JavaScript, le hub fonctionne pareil, sans cette protection.
 */
export const SCRIPT = `(function () {
  document.addEventListener('submit', function (ev) {
    var form = ev.target
    if (!(form instanceof HTMLFormElement)) return
    if (form.dataset.envoi === 'oui') { ev.preventDefault(); return }
    form.dataset.envoi = 'oui'
    var bouton = ev.submitter
    // Un bouton désactivé n'est plus envoyé : sa valeur (act=creer…) passe par un champ caché.
    if (bouton && bouton.name) {
      var cache = document.createElement('input')
      cache.type = 'hidden'; cache.name = bouton.name; cache.value = bouton.value
      form.appendChild(cache)
    }
    var boutons = Array.prototype.slice.call(form.querySelectorAll('button, input[type=submit]'))
    if (form.id) boutons = boutons.concat(Array.prototype.slice.call(document.querySelectorAll('[form="' + form.id + '"]')))
    setTimeout(function () {
      boutons.forEach(function (b) { b.disabled = true })
      if (bouton) { bouton.classList.add('en-cours'); bouton.setAttribute('aria-busy', 'true') }
    }, 0)
  })
  // Retour arrière du navigateur : la page revient du cache, boutons à réactiver.
  window.addEventListener('pageshow', function (ev) {
    if (!ev.persisted) return
    document.querySelectorAll('form[data-envoi]').forEach(function (f) { delete f.dataset.envoi })
    document.querySelectorAll('button:disabled').forEach(function (b) { b.disabled = false; b.classList.remove('en-cours'); b.removeAttribute('aria-busy') })
  })
})()
`
