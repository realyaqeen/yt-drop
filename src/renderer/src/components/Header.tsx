import { useI18n } from '../i18n'

function Header(): JSX.Element {
  const { t, lang, setLang } = useI18n()

  return (
    <header className="header">
      <div className="logo" aria-hidden="true">
        ▾
      </div>
      <h1 className="brand">{t.brand}</h1>
      <button
        type="button"
        className="lang-toggle"
        title={lang === 'en' ? 'التبديل إلى العربية' : 'Switch to English'}
        onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
      >
        {t.languageName}
      </button>
    </header>
  )
}

export default Header
