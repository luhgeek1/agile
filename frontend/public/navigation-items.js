// Used by both the Next.js app and the standalone park.
export const navItems = [
  { to: '/app', icon: 'home', text: 'Моя копилка', short: 'Копилка', end: true },
  { to: '/app/goals', icon: 'target', text: 'Моя цель', short: 'Цель' },
  { to: '/app/activities', icon: 'tasks', text: 'Задания', short: 'Задания' },
  { to: '/game/index.html', icon: 'game', text: 'Игра', short: 'Игра', external: true },
]

const demoNoticeKey = 'kopilka:demo-notice-dismissed'

export function isDemoNoticeDismissed() {
  try {
    return globalThis.localStorage.getItem(demoNoticeKey) === '1'
  } catch {
    return false
  }
}

export function rememberDemoNoticeDismissal() {
  try {
    globalThis.localStorage.setItem(demoNoticeKey, '1')
  } catch {
    // The notice still closes for this page when storage is unavailable.
  }
}
