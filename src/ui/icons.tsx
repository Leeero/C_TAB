import type { FC, ReactNode } from 'react'

/**
 * 自研线性图标集（24 网格 / 1.6 描边），替代 @ant-design/icons。
 * 只保留实际用到的形状；名字是语义化的，iconUtils 负责把历史数据里的
 * antd 图标名映射过来，因此已有数据不需要迁移。
 */
export type IconName =
  | 'apps' | 'api' | 'audio' | 'badge' | 'bag' | 'bank' | 'bolt' | 'book'
  | 'box' | 'calendar' | 'camera' | 'car' | 'cart' | 'check' | 'chevron-down'
  | 'chevron-right' | 'clock' | 'cloud' | 'cloud-down' | 'cloud-up' | 'code'
  | 'coffee' | 'comment' | 'compass' | 'copy' | 'database' | 'desktop'
  | 'dollar' | 'download' | 'edit' | 'external' | 'file' | 'flame' | 'flask'
  | 'focus' | 'folder' | 'form' | 'gear' | 'gift' | 'globe' | 'grid'
  | 'headset' | 'heart' | 'highlight' | 'history' | 'home' | 'image' | 'info'
  | 'laptop' | 'layers' | 'ledger' | 'link' | 'mail' | 'map' | 'medicine'
  | 'message' | 'monitor' | 'moon' | 'more' | 'palette' | 'picture' | 'pin'
  | 'play' | 'plus' | 'read' | 'rocket' | 'save' | 'search' | 'shield'
  | 'smile' | 'star' | 'sun' | 'tag' | 'team' | 'tool' | 'trash' | 'trophy'
  | 'undo' | 'upload' | 'user' | 'user-plus' | 'video' | 'warn' | 'x'

const PATHS: Record<IconName, ReactNode> = {
  apps: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.8" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" />
    </>
  ),
  api: (
    <>
      <path d="M12 3.5l7 4v9l-7 4-7-4v-9l7-4z" />
      <path d="M9 9.5v5M15 9.5v5M9 12h6" />
    </>
  ),
  audio: (
    <>
      <rect x="9" y="3.5" width="6" height="11" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3M9 21h6" />
    </>
  ),
  badge: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="2.2" />
      <circle cx="9" cy="11" r="2.1" />
      <path d="M5.8 16.4c.5-1.5 1.7-2.3 3.2-2.3s2.7.8 3.2 2.3M14.5 10h3.2M14.5 13.5h3.2" />
    </>
  ),
  bag: (
    <>
      <path d="M5.5 8h13l-1 11.5h-11L5.5 8z" />
      <path d="M9 8V6.5a3 3 0 016 0V8" />
    </>
  ),
  bank: (
    <>
      <path d="M3.5 9.5L12 4l8.5 5.5" />
      <path d="M5.5 9.5v8M9.5 9.5v8M14.5 9.5v8M18.5 9.5v8M3.5 20h17" />
    </>
  ),
  bolt: <path d="M13 3.5L5.5 13.5H11l-1 7 8-10.5h-5.6l.6-6.5z" />,
  book: (
    <>
      <path d="M5 5.5A2.5 2.5 0 017.5 3H12v17H7.5A2.5 2.5 0 005 22V5.5z" />
      <path d="M19 5.5A2.5 2.5 0 0016.5 3H12v17h4.5A2.5 2.5 0 0119 22V5.5z" />
    </>
  ),
  box: (
    <>
      <path d="M12 3l8 4.2v9.6L12 21l-8-4.2V7.2L12 3z" />
      <path d="M4 7.2l8 4.3 8-4.3M12 11.5V21" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
      <path d="M4 10h16M8.5 3.5V7M15.5 3.5V7" />
    </>
  ),
  camera: (
    <>
      <path d="M3.5 8.5A2 2 0 015.5 6.5h2l1.4-2h6.2l1.4 2h2a2 2 0 012 2v8a2 2 0 01-2 2h-13a2 2 0 01-2-2v-8z" />
      <circle cx="12" cy="12.5" r="3.2" />
    </>
  ),
  car: (
    <>
      <path d="M4 15.5l1.4-5.2A2.5 2.5 0 017.8 8.5h8.4a2.5 2.5 0 012.4 1.8L20 15.5" />
      <path d="M4 15.5h16v3.5h-2.5v-2h-11v2H4v-3.5z" />
      <circle cx="8" cy="12" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="16" cy="12" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  cart: (
    <>
      <path d="M3.5 5h2.2l2.3 9.5h9.2l2.3-7H7" />
      <circle cx="9.5" cy="18" r="1.4" />
      <circle cx="16.5" cy="18" r="1.4" />
    </>
  ),
  check: <path d="M4.5 12.5l5 5L20 6.5" />,
  'chevron-down': <path d="M6.5 9.5l5.5 5.5 5.5-5.5" />,
  'chevron-right': <path d="M9.5 6.5l5.5 5.5-5.5 5.5" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.8v4.6l3.1 1.8" />
    </>
  ),
  cloud: <path d="M7.5 18.5h9.8a3.7 3.7 0 00.4-7.4 5.4 5.4 0 00-10.5 1.1 3.2 3.2 0 00.3 6.3z" />,
  'cloud-down': (
    <>
      <path d="M7.5 15.5h9.8a3.7 3.7 0 00.4-7.4 5.4 5.4 0 00-10.5 1.1 3.2 3.2 0 00.3 6.3z" />
      <path d="M12 12v5M9.8 14.8L12 17l2.2-2.2" />
    </>
  ),
  'cloud-up': (
    <>
      <path d="M7.5 15.5h9.8a3.7 3.7 0 00.4-7.4 5.4 5.4 0 00-10.5 1.1 3.2 3.2 0 00.3 6.3z" />
      <path d="M12 17v-5M9.8 14.2L12 12l2.2 2.2" />
    </>
  ),
  code: <path d="M9 8l-4 4 4 4M15 8l4 4-4 4" />,
  coffee: (
    <>
      <path d="M4.5 9h11v5.5a4 4 0 01-4 4h-3a4 4 0 01-4-4V9z" />
      <path d="M15.5 10.5h1.8a2.4 2.4 0 010 4.8h-1.8M4 21h12" />
    </>
  ),
  comment: (
    <>
      <path d="M4.5 6.5a2 2 0 012-2h11a2 2 0 012 2v8a2 2 0 01-2 2H9l-4.5 3.5v-13z" />
      <path d="M8 9h8M8 12.2h5" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M15 9l-2 4.5L8.5 15.5 10.5 11 15 9z" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M15 9V6.5A1.5 1.5 0 0013.5 5h-8A1.5 1.5 0 004 6.5v8A1.5 1.5 0 005.5 16H9" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="6.5" rx="7.5" ry="3" />
      <path d="M4.5 6.5v11c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-11" />
      <path d="M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3" />
    </>
  ),
  desktop: (
    <>
      <rect x="3.5" y="4.5" width="17" height="11.5" rx="1.8" />
      <path d="M9 20h6M12 16v4" />
    </>
  ),
  dollar: (
    <>
      <path d="M12 3.5v17" />
      <path d="M15.8 8.2c0-1.7-1.7-2.7-3.8-2.7s-3.8 1-3.8 2.8c0 4 7.6 2.1 7.6 6.1 0 1.8-1.7 2.8-3.8 2.8s-3.8-1-3.8-2.7" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v11M7 11l5 5 5-5M4.5 20h15" />
    </>
  ),
  edit: (
    <>
      <path d="M4.5 19.5h4L20 8l-4-4L4.5 15.5v4z" />
      <path d="M14.5 5.5l4 4" />
    </>
  ),
  external: (
    <>
      <path d="M14 4.5h5.5V10M19.5 4.5L12 12" />
      <path d="M18 14v4.5a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 014 18.5v-11A1.5 1.5 0 015.5 6H10" />
    </>
  ),
  file: (
    <>
      <path d="M7 3.5h6.5L18 8v12.5H7V3.5z" />
      <path d="M13.5 3.5V8H18" />
    </>
  ),
  flame: (
    <path d="M12 3.5c3 3 5 5.2 5 8.5a5 5 0 01-10 0c0-1.6.7-2.9 1.7-4 .3 1 .9 1.7 1.8 2 .4-2.2.6-4.3 1.5-6.5z" />
  ),
  flask: (
    <>
      <path d="M9.5 3.5h5M10 3.5v5.2L5.6 17a2.4 2.4 0 002.1 3.5h8.6a2.4 2.4 0 002.1-3.5L14 8.7V3.5" />
      <path d="M7.6 14.5h8.8" />
    </>
  ),
  focus: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M4.5 9V6.5a2 2 0 012-2H9M20 9V6.5a2 2 0 00-2-2h-2.5M4.5 15v2.5a2 2 0 002 2H9M20 15v2.5a2 2 0 01-2 2h-2.5" />
    </>
  ),
  folder: (
    <path d="M4 7.5A1.5 1.5 0 015.5 6h3.6l2 2h7.4A1.5 1.5 0 0120 9.5v8A1.5 1.5 0 0118.5 19h-13A1.5 1.5 0 014 17.5v-10z" />
  ),
  form: (
    <>
      <rect x="4.5" y="4" width="15" height="16" rx="2" />
      <path d="M8 9h8M8 12.5h8M8 16h4.5" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3.1" />
      <path d="M12 3.5v2.2M12 18.3v2.2M20.5 12h-2.2M5.7 12H3.5M18 6l-1.6 1.6M7.6 16.4L6 18M18 18l-1.6-1.6M7.6 7.6L6 6" />
    </>
  ),
  gift: (
    <>
      <rect x="4" y="9" width="16" height="4" rx="1" />
      <path d="M5.5 13v7.5h13V13M12 9v11.5" />
      <path d="M12 9C10.5 5 9 4 7.7 4.6 6.4 5.2 6.6 7.2 8 8.2c.9.6 2.2.8 4 .8zM12 9c1.5-4 3-5 4.3-4.4 1.3.6 1.1 2.6-.3 3.6-.9.6-2.2.8-4 .8z" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M4 12h16" />
      <path d="M12 4c2.2 2.2 3.3 5 3.3 8s-1.1 5.8-3.3 8c-2.2-2.2-3.3-5-3.3-8S9.8 6.2 12 4z" />
    </>
  ),
  grid: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.6" />
      <rect x="13" y="4" width="7" height="7" rx="1.6" />
      <rect x="4" y="13" width="7" height="7" rx="1.6" />
      <rect x="13" y="13" width="7" height="7" rx="1.6" />
    </>
  ),
  headset: (
    <>
      <path d="M4.5 14v-2a7.5 7.5 0 0115 0v2" />
      <rect x="3" y="13.5" width="3.8" height="6" rx="1.6" />
      <rect x="17.2" y="13.5" width="3.8" height="6" rx="1.6" />
      <path d="M19 19.5c0 1.2-1.6 2-3.5 2" />
    </>
  ),
  heart: (
    <path d="M12 20s-7.5-4.3-7.5-9.2A4.3 4.3 0 0112 7.6a4.3 4.3 0 017.5 3.2C19.5 15.7 12 20 12 20z" />
  ),
  highlight: (
    <>
      <path d="M6 16.5l-1.5 4 4-1.5L19 8.5 15.5 5 6 16.5z" />
      <path d="M14 6.5l3.5 3.5" />
    </>
  ),
  history: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.8v4.6l3.1 1.8" />
    </>
  ),
  home: (
    <path d="M4 11l8-7 8 7v9a1 1 0 01-1 1h-5v-6H10v6H5a1 1 0 01-1-1v-9z" />
  ),
  image: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.5" />
      <path d="M4.5 16.5l4.5-3.6 3.5 2.6 2.6-1.8 4.4 3.3" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5" />
      <circle cx="12" cy="8" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  laptop: (
    <>
      <rect x="5" y="5.5" width="14" height="9.5" rx="1.6" />
      <path d="M3 18.5h18" />
    </>
  ),
  layers: (
    <>
      <path d="M12 3.5l8.5 4.6-8.5 4.6-8.5-4.6L12 3.5z" />
      <path d="M3.5 13l8.5 4.6 8.5-4.6" />
    </>
  ),
  ledger: (
    <>
      <rect x="4.5" y="4" width="15" height="16" rx="2" />
      <path d="M8 4v16M11 9h5M11 12.5h5M11 16h3" />
    </>
  ),
  link: (
    <>
      <path d="M10.2 13.8a4.2 4.2 0 006 0l2.2-2.2a4.2 4.2 0 00-6-6l-1.2 1.2" />
      <path d="M13.8 10.2a4.2 4.2 0 00-6 0l-2.2 2.2a4.2 4.2 0 006 6l1.2-1.2" />
    </>
  ),
  mail: (
    <>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
      <path d="M4 7l8 6 8-6" />
    </>
  ),
  map: (
    <>
      <path d="M3.5 7l5-2.5 7 2.5 5-2.5v12.5l-5 2.5-7-2.5-5 2.5V7z" />
      <path d="M8.5 4.5v12.5M15.5 7v12.5" />
    </>
  ),
  medicine: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.4" />
      <path d="M12 8.5v7M8.5 12h7" />
    </>
  ),
  message: (
    <>
      <path d="M4.5 6.5a2 2 0 012-2h11a2 2 0 012 2v7a2 2 0 01-2 2H9l-4.5 3.5v-12.5z" />
    </>
  ),
  monitor: (
    <>
      <rect x="3.5" y="4.5" width="17" height="11" rx="1.8" />
      <path d="M9 19.5h6M12 15.5v4" />
    </>
  ),
  moon: <path d="M20 13.2A8 8 0 1110.8 4a6.4 6.4 0 009.2 9.2z" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3.5a8.5 8.5 0 000 17c1.2 0 1.8-.9 1.8-1.9 0-1.4-1-1.7-1-2.8 0-.9.7-1.6 1.7-1.6h1.4a4.6 4.6 0 004.6-4.7c0-3.3-3.7-6-8.5-6z" />
      <circle cx="8.5" cy="10" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="8" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="7.5" cy="14" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  picture: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.5" />
      <path d="M4.5 16.5l4.5-3.6 3.5 2.6 2.6-1.8 4.4 3.3" />
    </>
  ),
  pin: (
    <>
      <path d="M9 4h6l-1 6 4 3.6H6L10 10 9 4z" />
      <path d="M12 13.6V20" />
    </>
  ),
  play: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M10.2 8.8l5.3 3.2-5.3 3.2V8.8z" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  read: (
    <>
      <path d="M4 6.5c0-1.1.9-2 2-2h5v15H6a2 2 0 00-2 2v-15z" />
      <path d="M20 6.5c0-1.1-.9-2-2-2h-5v15h5a2 2 0 012 2v-15z" />
    </>
  ),
  rocket: (
    <>
      <path d="M13 4c3.5 1 6 3.5 7 7-3 3-6 4.5-9 5l-2-2c.5-3 2-6 4-10z" />
      <circle cx="14.5" cy="9.5" r="1.5" />
      <path d="M8 15l-3 1 1-3M9 18c-.6 1.2-1.8 2-3.5 2.2.2-1.7 1-2.9 2.2-3.5" />
    </>
  ),
  save: (
    <>
      <path d="M5 4.5h10.5L19.5 9v10.5H5V4.5z" />
      <path d="M8.5 4.5V10h7V4.5M8.5 19.5v-5.5h7v5.5" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M16.5 16.5L21 21" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.5l7 2.8v6c0 4.2-2.9 7.2-7 8.2-4.1-1-7-4-7-8.2v-6l7-2.8z" />
      <path d="M9.2 12l2 2 3.6-3.8" />
    </>
  ),
  smile: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.5 14.2c.9 1.4 2.1 2.1 3.5 2.1s2.6-.7 3.5-2.1" />
      <circle cx="9.3" cy="10" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="14.7" cy="10" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  star: (
    <path d="M12 4.2l2.35 4.9 5.4.72-3.95 3.7.99 5.3L12 16.2l-4.79 2.62.99-5.3-3.95-3.7 5.4-.72L12 4.2z" />
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" />
    </>
  ),
  tag: (
    <>
      <path d="M4 4.5h6.8L20 13.7 13.7 20 4.5 10.8V4.5z" />
      <circle cx="8.2" cy="8.2" r="1.3" />
    </>
  ),
  team: (
    <>
      <circle cx="9.5" cy="9" r="3" />
      <path d="M4 19.5c0-2.8 2.5-4.6 5.5-4.6s5.5 1.8 5.5 4.6" />
      <path d="M15.5 6.4a3 3 0 010 5.6M17 15.2c1.9.6 3 2 3 4.3" />
    </>
  ),
  tool: <path d="M14.8 6.3a3.6 3.6 0 10-5 3.3l-5.3 5.3 2.6 2.6 5.3-5.3a3.6 3.6 0 002.4-5.9z" />,
  trash: (
    <>
      <path d="M4.5 7h15M9.5 7V4.8h5V7" />
      <path d="M6.5 7l.9 11.6A1.4 1.4 0 008.8 20h6.4a1.4 1.4 0 001.4-1.4L17.5 7" />
      <path d="M10.5 11v5M13.5 11v5" />
    </>
  ),
  trophy: (
    <>
      <path d="M7 4.5h10v4a5 5 0 01-10 0v-4z" />
      <path d="M7 6H4.5v1.5A3.5 3.5 0 007.6 11M17 6h2.5v1.5A3.5 3.5 0 0116.4 11M12 13.5V17M8.5 20h7" />
    </>
  ),
  undo: (
    <>
      <path d="M9 7l-5 5 5 5" />
      <path d="M4 12h9.5a5.5 5.5 0 015.5 5.5" />
    </>
  ),
  upload: (
    <>
      <path d="M12 20V9M7 13l5-5 5 5M4.5 4h15" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.6" />
      <path d="M5 20c0-3.6 3.1-5.6 7-5.6s7 2 7 5.6" />
    </>
  ),
  'user-plus': (
    <>
      <circle cx="10" cy="8.5" r="3.6" />
      <path d="M3.5 20c0-3.6 2.9-5.6 6.5-5.6s6.5 2 6.5 5.6" />
      <path d="M18 9v6M15 12h6" />
    </>
  ),
  video: (
    <>
      <rect x="3.5" y="6" width="12.5" height="12" rx="2" />
      <path d="M16 11l4.5-2.8v7.6L16 13v-2z" />
    </>
  ),
  warn: (
    <>
      <path d="M12 4l8.5 15.5h-17L12 4z" />
      <path d="M12 10v4.2" />
      <circle cx="12" cy="17.2" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  x: <path d="M6 6l12 12M18 6L6 18" />,
}

export interface IconProps {
  name: IconName
  size?: number
  className?: string
  strokeWidth?: number
}

const Icon: FC<IconProps> = ({ name, size = 16, className, strokeWidth = 1.6 }) => (
  <svg
    className={className}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    {PATHS[name]}
  </svg>
)

export default Icon
