/* C_TAB 视觉稿共用脚本：主题参数 + 极简交互（仅为演示状态切换） */

const params = new URLSearchParams(location.search)
const theme = params.get('theme') === 'dark' ? 'dark' : 'light'
document.documentElement.dataset.theme = theme
if (params.get('density')) document.documentElement.dataset.density = params.get('density')

/* 用 URL 参数展开覆盖层，避免为每一屏复制一份页面结构 */
const overlay = params.get('overlay')
if (overlay) {
  const layer = document.getElementById(`ov-${overlay}`)
  if (layer) layer.hidden = false
}

/* 线性图标 sprite：1.6px 描边、24 网格，与正文 13/14px 比例配套 */
const SPRITE = `
<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true">
  <symbol id="i-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></symbol>
  <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
  <symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></symbol>
  <symbol id="i-more" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/></symbol>
  <symbol id="i-check" viewBox="0 0 24 24"><path d="M4.5 12.5l5 5L20 6.5"/></symbol>
  <symbol id="i-settings" viewBox="0 0 24 24"><path d="M4 8h9M17 8h3M4 16h5M13 16h7"/><circle cx="15" cy="8" r="2.2"/><circle cx="11" cy="16" r="2.2"/></symbol>
  <symbol id="i-grid" viewBox="0 0 24 24"><rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/></symbol>
  <symbol id="i-layers" viewBox="0 0 24 24"><path d="M12 3.5l8.5 4.6-8.5 4.6-8.5-4.6L12 3.5z"/><path d="M3.5 13l8.5 4.6 8.5-4.6"/></symbol>
  <symbol id="i-star" viewBox="0 0 24 24"><path d="M12 4.2l2.35 4.9 5.4.72-3.95 3.7.99 5.3L12 16.2l-4.79 2.62.99-5.3-3.95-3.7 5.4-.72L12 4.2z"/></symbol>
  <symbol id="i-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 7.8v4.6l3.1 1.8"/></symbol>
  <symbol id="i-link" viewBox="0 0 24 24"><path d="M10.2 13.8a4.2 4.2 0 006 0l2.2-2.2a4.2 4.2 0 00-6-6l-1.2 1.2"/><path d="M13.8 10.2a4.2 4.2 0 00-6 0l-2.2 2.2a4.2 4.2 0 006 6l1.2-1.2"/></symbol>
  <symbol id="i-external" viewBox="0 0 24 24"><path d="M14 4.5h5.5V10"/><path d="M19.5 4.5L12 12"/><path d="M18 14v4.5a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 014 18.5v-11A1.5 1.5 0 015.5 6H10"/></symbol>
  <symbol id="i-trash" viewBox="0 0 24 24"><path d="M4.5 7h15"/><path d="M9.5 7V4.8h5V7"/><path d="M6.5 7l.9 11.6A1.4 1.4 0 008.8 20h6.4a1.4 1.4 0 001.4-1.4L17.5 7"/><path d="M10.5 11v5M13.5 11v5"/></symbol>
  <symbol id="i-pin" viewBox="0 0 24 24"><path d="M9 4h6l-1 6 4 3.6H6L10 10 9 4z"/><path d="M12 13.6V20"/></symbol>
  <symbol id="i-folder" viewBox="0 0 24 24"><path d="M4 7.5A1.5 1.5 0 015.5 6h3.6l2 2h7.4A1.5 1.5 0 0120 9.5v8A1.5 1.5 0 0118.5 19h-13A1.5 1.5 0 014 17.5v-10z"/></symbol>
  <symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/></symbol>
  <symbol id="i-moon" viewBox="0 0 24 24"><path d="M20 13.2A8 8 0 1110.8 4a6.4 6.4 0 009.2 9.2z"/></symbol>
  <symbol id="i-monitor" viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="11.5" rx="1.8"/><path d="M9 20h6M12 16v4"/></symbol>
  <symbol id="i-undo" viewBox="0 0 24 24"><path d="M9 7l-5 5 5 5"/><path d="M4 12h9.5a5.5 5.5 0 015.5 5.5"/></symbol>
  <symbol id="i-bolt" viewBox="0 0 24 24"><path d="M13 3.5L5.5 13.5H11l-1 7 8-10.5h-5.6l.6-6.5z"/></symbol>
  <symbol id="i-edit" viewBox="0 0 24 24"><path d="M4.5 19.5h4L20 8l-4-4L4.5 15.5v4z"/><path d="M14.5 5.5l4 4"/></symbol>
  <symbol id="i-copy" viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6.5A1.5 1.5 0 0013.5 5h-8A1.5 1.5 0 004 6.5v8A1.5 1.5 0 005.5 16H9"/></symbol>
  <symbol id="i-download" viewBox="0 0 24 24"><path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M4.5 20h15"/></symbol>
  <symbol id="i-upload" viewBox="0 0 24 24"><path d="M12 20V9"/><path d="M7 13l5-5 5 5"/><path d="M4.5 4h15"/></symbol>
  <symbol id="i-image" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M4.5 16.5l4.5-3.6 3.5 2.6 2.6-1.8 4.4 3.3"/></symbol>
  <symbol id="i-bookmark" viewBox="0 0 24 24"><path d="M7 4.5h10V20l-5-3.8L7 20V4.5z"/></symbol>
  <symbol id="i-info" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="8" r="0.9" fill="currentColor" stroke="none"/></symbol>
  <symbol id="i-warn" viewBox="0 0 24 24"><path d="M12 4l8.5 15.5h-17L12 4z"/><path d="M12 10v4.2"/><circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none"/></symbol>
  <symbol id="i-focus" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M4.5 9V6.5a2 2 0 012-2H9M20 9V6.5a2 2 0 00-2-2h-2.5M4.5 15v2.5a2 2 0 002 2H9M20 15v2.5a2 2 0 01-2 2h-2.5"/></symbol>
  <symbol id="i-tag" viewBox="0 0 24 24"><path d="M4 4.5h6.8L20 13.7 13.7 20 4.5 10.8V4.5z"/><circle cx="8.2" cy="8.2" r="1.3"/></symbol>
  <symbol id="i-arrow-right" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></symbol>
  <symbol id="i-chevron-down" viewBox="0 0 24 24"><path d="M6.5 9.5l5.5 5.5 5.5-5.5"/></symbol>
  <symbol id="i-history" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 7.8v4.6l3.1 1.8"/></symbol>
  <symbol id="i-tool" viewBox="0 0 24 24"><path d="M14.8 6.3a3.6 3.6 0 10-5 3.3l-5.3 5.3 2.6 2.6 5.3-5.3a3.6 3.6 0 002.4-5.9z"/><path d="M15.5 14.5l4.2 4.2"/></symbol>
  <symbol id="i-message" viewBox="0 0 24 24"><path d="M4.5 6.5A2 2 0 016.5 4.5h11a2 2 0 012 2v8a2 2 0 01-2 2H9l-4.5 3.5v-13z"/></symbol>
</svg>`

document.body.insertAdjacentHTML('afterbegin', SPRITE)

document.addEventListener('click', event => {
  const segItem = event.target.closest('.seg__item')
  if (segItem) {
    for (const item of segItem.parentElement.children) item.setAttribute('aria-selected', 'false')
    segItem.setAttribute('aria-selected', 'true')
  }

  const card = event.target.closest('.radio-card')
  if (card) {
    for (const item of card.parentElement.querySelectorAll('.radio-card')) item.dataset.checked = 'false'
    card.dataset.checked = 'true'
  }

  const sw = event.target.closest('.switch')
  if (sw) sw.setAttribute('aria-checked', sw.getAttribute('aria-checked') === 'true' ? 'false' : 'true')

  const check = event.target.closest('.check')
  if (check) check.setAttribute('aria-checked', check.getAttribute('aria-checked') === 'true' ? 'false' : 'true')

  const nav = event.target.closest('.nav-item')
  if (nav) {
    for (const item of nav.parentElement.children) item.removeAttribute('aria-current')
    nav.setAttribute('aria-current', 'page')
  }

  const railItem = event.target.closest('.rail__item')
  if (railItem) {
    for (const item of railItem.parentElement.querySelectorAll('.rail__item')) item.removeAttribute('aria-current')
    railItem.setAttribute('aria-current', 'true')
  }

  const dot = event.target.closest('.swatchdot')
  if (dot) {
    for (const item of dot.parentElement.children) item.removeAttribute('aria-checked')
    dot.setAttribute('aria-checked', 'true')
  }
})
