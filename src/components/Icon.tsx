import type { ReactNode } from 'react'

const paths = {
  copy: <><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h8" /></>,
  download: <><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></>,
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  expand: <path d="M9 4H4v5M15 4h5v5M20 15v5h-5M4 15v5h5" />,
  shrink: <path d="M4 9h5V4M20 9h-5V4M15 20v-5h5M9 20v-5H4" />,
  reset: <><path d="M3.5 12a8.5 8.5 0 1 0 2.8-6.3" /><path d="M3 3.5V9h5.5" /></>,
  check: <path d="m5 12 4.5 4.5L19 7" />,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.7 9.3a2.4 2.4 0 1 1 3.6 2.1c-.9.5-1.3 1-1.3 2.1M12 16.8h.01" /></>,
  open: <path d="M3 18V6a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z" />,
  print: <><path d="M7 8V3h10v5M7 17H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-3" /><path d="M7 14h10v7H7Z" /></>,
  code: <path d="m8 7-5 5 5 5M16 7l5 5-5 5" />,
  chevron: <path d="m7 10 5 5 5-5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  pencil: <path d="m4 20 1-4.5L16.5 4 20 7.500 8.500 19 4 20Z" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5M14 11v5" />,
  file: <><path d="M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" /><path d="M14 3v5h5" /></>,
  close: <path d="M6 6l12 12M18 6 6 18" />,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof paths

export default function Icon({ name }: { name: IconName }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}
