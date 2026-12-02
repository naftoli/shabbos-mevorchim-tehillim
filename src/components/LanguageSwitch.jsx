import { TARGET_LANGS } from '@/lib/pageTranslate.js'
import { lookup } from '@/lib/i18n.js'
import { useLanguage } from '@/context/LanguageContext.jsx'

const CHOICES = [{ code: 'en', label: 'English' }, ...TARGET_LANGS]

function itemClass(on) {
  return `inline-flex min-h-11 items-center justify-center rounded-full px-3 py-2 font-cond text-base uppercase leading-none tracking-[0.04em] sm:min-h-10 sm:px-3.5 sm:text-[18px] 2xl:text-[20px] ${
    on ? 'bg-white text-green shadow-sm' : 'text-green hover:bg-white/60'
  }`
}

// English restores the original page. The names stay in English so the
// control itself is not swapped out. Switching is entirely on this device.
export default function LanguageSwitch() {
  const { lang, choose } = useLanguage()
  return (
    <div role="group" aria-label={lang === 'fr' ? 'Langue' : 'Language'} data-no-translate dir="ltr" className="flex flex-wrap items-center gap-2">
      {CHOICES.map((item) => (
        <button
          key={item.code}
          type="button"
          aria-pressed={lang === item.code}
          onClick={() => choose(item.code)}
          className={itemClass(lang === item.code)}
        >
          {item.code === 'fr' && lang === 'fr' ? lookup('fr', 'French') : item.label}
        </button>
      ))}
    </div>
  )
}
