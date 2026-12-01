import { useLanguage } from '@/context/LanguageContext.jsx'
import { monthClass, monthLabel } from '@/lib/i18n.js'

// Month chips stay in Hebrew on the English and Hebrew pages. Russian,
// Italian, and French use the month name from the locale.
export function useMonthLabel() {
  const { lang } = useLanguage()
  return {
    lang,
    label: (month) => monthLabel(month, lang),
    className: monthClass(lang),
  }
}
