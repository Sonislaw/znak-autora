(() => {
  const header = document.querySelector('.masthead')
  if (!header) return
  const menu = header.querySelector('.menu-button')
  const project = header.querySelector('.project-toggle')
  const menuLabel = menu.getAttribute('aria-label')
  const expanded = button => button.getAttribute('aria-expanded') === 'true'
  const setProject = open => project.setAttribute('aria-expanded', String(open))

  function setMenu(open) {
    setProject(false)
    menu.setAttribute('aria-expanded', String(open))
    menu.setAttribute('aria-label', open ? menu.dataset.close : menuLabel)
  }

  function close() {
    if (expanded(menu) || expanded(project)) setMenu(false)
  }

  function dismissOutside(event) {
    if (!header.contains(event.target)) close()
    // Closing an inline submenu too early can move the tapped link on mobile.
    else if (!expanded(menu) && !project.parentElement.contains(event.target)) setProject(false)
  }

  menu.addEventListener('click', () => setMenu(!expanded(menu)))
  project.addEventListener('click', () => setProject(!expanded(project)))
  header.addEventListener('click', event => {
    if (event.target.closest('a')) close()
  })
  header.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return
    if (expanded(project)) {
      setProject(false)
      project.focus()
    } else if (expanded(menu)) {
      close()
      menu.focus()
    }
  })
  document.addEventListener('pointerdown', dismissOutside)
  document.addEventListener('focusin', dismissOutside)
  window.addEventListener('popstate', close)
  window.addEventListener('pagehide', close)
})()
