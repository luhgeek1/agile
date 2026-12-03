import {
  isDemoNoticeDismissed,
  navItems,
  rememberDemoNoticeDismissal,
} from '../navigation-items.js'

for (const nav of document.querySelectorAll('.desktop-nav, .mobile-nav')) {
  const mobile = nav.classList.contains('mobile-nav')
  // The navigation model contains only the application's own fixed routes and labels.
  nav.innerHTML = navItems
    .map(({ to, icon, text, short }) => {
      const active = to === '/game/index.html'
      return `<a href="${to}" ${active ? 'class="active" aria-current="page"' : ''}>
      ${active ? '<span class="nav-active-fill" aria-hidden="true"></span>' : ''}
      ${mobile ? `<svg width="23" height="23" aria-hidden="true"><use href="/brand/navigation.svg#${icon}"></use></svg>` : ''}
      <span>${mobile ? short : text}</span>
    </a>`
    })
    .join('')
}

const notice = document.querySelector('.demo-strip')
notice.hidden = isDemoNoticeDismissed()
notice.querySelector('button').addEventListener('click', () => {
  notice.hidden = true
  rememberDemoNoticeDismissal()
  document.querySelector('main').focus({ preventScroll: true })
})

// A direct visit to the park can have no family session.
async function showProfile() {
  try {
    const response = await fetch('/api/state', {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) return
    const { nickname } = await response.json()
    if (typeof nickname !== 'string' || !nickname) return
    const avatar = document.querySelector('.avatar')
    avatar.textContent = nickname.slice(0, 1).toLocaleUpperCase('ru-RU')
    avatar.setAttribute('aria-label', `Демо-профиль ${nickname}`)
  } catch {
    // Keep the generic profile icon when the API is unavailable.
  }
}
void showProfile()
