import { en } from './en'

export type MessageKey = keyof typeof en
type Catalogue = Record<MessageKey, string>

/** Register translations here, for example `ar: () => import('./ar')` once one exists. */
const catalogues: Record<string, Catalogue> = { en }
const RTL_LANGUAGES = new Set(['ar', 'dv', 'fa', 'he', 'ku', 'ps', 'sd', 'ug', 'ur', 'yi'])

function chooseLanguage(preferred: readonly string[]): string {
  for (const tag of preferred) {
    const language = tag.toLowerCase().split('-')[0]
    if (language in catalogues) return language
  }
  return 'en'
}

const language = chooseLanguage(navigator.languages ?? [navigator.language])

/** Dates and numbers follow the reader's own locale and time zone, even where the text is English. */
const formatLocale = navigator.language || 'en'

export function applyLanguage(root: HTMLElement) {
  root.lang = language
  root.dir = RTL_LANGUAGES.has(language) ? 'rtl' : 'ltr'
}

export function t(key: MessageKey, values: Record<string, string> = {}): string {
  return catalogues[language][key].replace(/\{(\w+)\}/g, (match, name: string) => values[name] ?? match)
}

export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(formatLocale, options).format(value)
}

/** Picks the right plural form, using the `.one`, `.few`, `.other` and similar entries a language defines. */
export function tCount(key: 'count.words' | 'count.minutes', count: number): string {
  const form = `${key}.${new Intl.PluralRules(language).select(count)}` as MessageKey
  return t(form in catalogues[language] ? form : `${key}.other`, { count: formatNumber(count) })
}

/** Date and time in the reader's own time zone. */
export function formatDate(timestamp: number): string {
  return new Intl.DateTimeFormat(formatLocale, { dateStyle: 'medium', timeStyle: 'short' }).format(timestamp)
}

export function isRtl(): boolean { return document.documentElement.dir === 'rtl' }
