import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  ReactNode
} from 'react'
import { ErrorCode, Mp4Quality, OutputFormat, AnalysisErrorCode } from '../types'

export type Language = 'en' | 'ar'

const STORAGE_KEY = 'ytdrop.language'

interface Strings {
  brand: string
  urlPlaceholder: string
  paste: string
  pasteTooltip: string
  clear: string
  formatAudio: string
  formatLossless: string
  formatVideo: string
  qualityLabel: string
  qualityAuto: string
  qualityP: string
  download: string
  converting: string
  remainingPrefix: string
  newDownload: string
  cancelledRetry: string
  failedRetry: string
  cancel: string
  fetchingMeta: string
  dragToFl: string
  dragOut: string
  openFolder: string
  changeDir: string
  historyTitle: string
  historyEmpty: string
  clearHistoryConfirm: string
  deleteFileConfirm: string
  removeFromHistory: string
  deleteFile: string
  dragHistoryToFl: string
  dragFileAnywhere: string
  languageName: string
  analyzing: string
  analyzingShort: string
  keyLabel: string
  noKey: string
  reanalyze: string
  checkTempo: string
  checkKey: string
  checkingTempo: string
  checkingKey: string
  bpmLabel: string
  keyDetails: string
  tempoAlternatives: string
  recheck: string
  copied: string
  copyFailed: string
}

const en: Strings = {
  brand: 'YT DROP',
  urlPlaceholder: 'Paste a YouTube link…',
  paste: 'Paste',
  pasteTooltip: 'Paste (Ctrl+V)',
  clear: 'Clear',
  formatAudio: 'Audio',
  formatLossless: 'Audio · lossless',
  formatVideo: 'Video',
  qualityLabel: 'Video quality',
  qualityAuto: 'Best available',
  qualityP: 'p',
  download: 'DOWNLOAD',
  converting: 'Converting…',
  remainingPrefix: 'remaining',
  newDownload: 'New download',
  cancelledRetry: 'Cancelled · Try again',
  failedRetry: 'Failed · Try again',
  cancel: 'Cancel',
  fetchingMeta: 'Fetching video info…',
  dragToFl: 'Drag into FL Studio',
  dragOut: 'Drag out',
  openFolder: 'Open folder',
  changeDir: 'Change',
  historyTitle: 'History',
  historyEmpty: 'Downloaded files will appear here.',
  clearHistoryConfirm: 'Clear all history? The files themselves stay on disk.',
  deleteFileConfirm: 'Delete the file itself from disk?',
  removeFromHistory: 'Remove from history',
  deleteFile: 'Delete file',
  dragHistoryToFl: 'Drag to FL Studio',
  dragFileAnywhere: 'Drag the file anywhere',
  languageName: 'English',
  analyzing: 'Analyzing audio…',
  analyzingShort: 'Analyzing',
  keyLabel: 'Key',
  noKey: 'No key',
  reanalyze: 'Analyze',
  checkTempo: 'Check Tempo',
  checkKey: 'Check Key',
  checkingTempo: 'Checking tempo…',
  checkingKey: 'Checking key…',
  bpmLabel: 'BPM',
  keyDetails: 'Key',
  tempoAlternatives: 'Alternatives',
  recheck: 'Re-check',
  copied: 'Copied!',
  copyFailed: 'Failed to copy'
}

const ar: Strings = {
  brand: 'YT DROP',
  urlPlaceholder: 'الصق رابط يوتيوب…',
  paste: 'لصق',
  pasteTooltip: 'لصق (Ctrl+V)',
  clear: 'مسح',
  formatAudio: 'صوت',
  formatLossless: 'صوت · بدون فقدان',
  formatVideo: 'فيديو',
  qualityLabel: 'جودة الفيديو',
  qualityAuto: 'أعلى جودة متاحة',
  qualityP: 'p',
  download: 'تحميل',
  converting: 'جاري التحويل…',
  remainingPrefix: 'باقي',
  newDownload: 'تحميل جديد',
  cancelledRetry: 'اتلغى · جرّب تاني',
  failedRetry: 'فشل · جرّب تاني',
  cancel: 'إلغاء',
  fetchingMeta: 'جاري جلب معلومات الفيديو…',
  dragToFl: 'اسحب لـ FL Studio',
  dragOut: 'اسحب للخارج',
  openFolder: 'فتح المجلد',
  changeDir: 'تغيير',
  historyTitle: 'السجل',
  historyEmpty: 'الملفات المحمّلة هتظهر هنا.',
  clearHistoryConfirm: 'مسح كل السجل؟ الملفات نفسها هتفضل على الجهاز.',
  deleteFileConfirm: 'حذف الملف نفسه من الجهاز؟',
  removeFromHistory: 'إزالة من السجل',
  deleteFile: 'حذف الملف',
  dragHistoryToFl: 'اسحب الصورة لـ FL Studio',
  dragFileAnywhere: 'اسحب الملف لأي مكان',
  languageName: 'العربية',
  analyzing: 'جاري تحليل الصوت…',
  analyzingShort: 'بيتم التحليل',
  keyLabel: 'المقام',
  noKey: 'مفيش مقام',
  reanalyze: 'تحليل',
  checkTempo: 'اعرف السرعة',
  checkKey: 'اعرف المفتاح',
  checkingTempo: 'بأحلل السرعة…',
  checkingKey: 'بأحلل المفتاح…',
  bpmLabel: 'BPM',
  keyDetails: 'المفتاح',
  tempoAlternatives: 'بدائل',
  recheck: 'إعادة التحليل',
  copied: 'تم النسخ!',
  copyFailed: 'فشل النسخ'
}

const dictionaries: Record<Language, Strings> = { en, ar }

const errorEn: Record<ErrorCode, string> = {
  INVALID_URL: 'This is not a valid YouTube link.',
  YTDLP_MISSING: 'yt-dlp.exe is missing from resources\\bin. Download it and place it there.',
  FFMPEG_MISSING: 'ffmpeg.exe is missing from resources\\bin. Download it and place it there.',
  DUPLICATE: 'This video is already being downloaded in this format.',
  NETWORK: 'There is a network problem. Check your connection and try again.',
  UNAVAILABLE: 'This video is not available for download (private, removed or requires sign-in).',
  DISK_SPACE: 'Not enough disk space. Free up space and try again.',
  PERMISSION: 'No permission to write in that folder. Choose another folder.',
  CONVERSION: 'A problem happened during conversion. Try another format or download again.',
  OUTPUT_MISSING: 'The download finished but the file is missing. Try again.',
  UNKNOWN: 'An unexpected error happened. Try again.'
}

const errorAr: Record<ErrorCode, string> = {
  INVALID_URL: 'الرابط ده مش رابط يوتيوب صحيح.',
  YTDLP_MISSING: 'ملف yt-dlp.exe مش موجود في resources\\bin. نزّله وحطه هناك.',
  FFMPEG_MISSING: 'ملف ffmpeg.exe مش موجود في resources\\bin. نزّله وحطه هناك.',
  DUPLICATE: 'الفيديو ده بيتحمّل بنفس الصيغة دي بالفعل.',
  NETWORK: 'مشكلة في الاتصال بالإنترنت. اتأكد من النت وجرّب تاني.',
  UNAVAILABLE: 'الفيديو ده مش متاح للتحميل (خاص أو محذوف أو محتاج تسجيل دخول).',
  DISK_SPACE: 'المساحة على الهارد مش كفاية. فضّي مساحة وجرّب تاني.',
  PERMISSION: 'مفيش صلاحية للكتابة في المجلد ده. اختار مجلد تاني.',
  CONVERSION: 'حصلت مشكلة أثناء التحويل. جرّب صيغة تانية أو حمّل تاني.',
  OUTPUT_MISSING: 'التحميل خلص بس الملف مش موجود. جرّب تاني.',
  UNKNOWN: 'حصل خطأ غير متوقع. جرّب تاني.'
}

const analysisErrorEn: Record<AnalysisErrorCode, string> = {
  INVALID_FILE: 'This is not a valid audio/video file.',
  FILE_NOT_FOUND: 'The file was not found.',
  UNSUPPORTED_FORMAT: 'This file format is not supported for analysis.',
  DECODE_FAILED: 'Failed to decode audio from the file.',
  AUDIO_TOO_SHORT: 'Audio is too short for reliable analysis (minimum 5 seconds).',
  ESSENTIA_ERROR: 'Analysis engine error. Please try again.',
  UNKNOWN: 'An unexpected error happened during analysis. Try again.'
}

const analysisErrorAr: Record<AnalysisErrorCode, string> = {
  INVALID_FILE: 'الملف ده مش ملف صوتي/فيديو صحيح.',
  FILE_NOT_FOUND: 'الملف مش موجود.',
  UNSUPPORTED_FORMAT: 'صيغة الملف دي مش مدعومة للتحليل.',
  DECODE_FAILED: 'فشل في فك تشفير الصوت من الملف.',
  AUDIO_TOO_SHORT: 'الصوت قصير جداً للتحليل (الحد الأدنى 5 ثواني).',
  ESSENTIA_ERROR: 'خطأ في محرك التحليل. جرّب تاني.',
  UNKNOWN: 'حصل خطأ غير متوقع أثناء التحليل. جرّب تاني.'
}

const errorDict: Record<Language, Record<ErrorCode, string>> = {
  en: errorEn,
  ar: errorAr
}

const analysisErrorDict: Record<Language, Record<AnalysisErrorCode, string>> = {
  en: analysisErrorEn,
  ar: analysisErrorAr
}

interface I18nContextValue {
  lang: Language
  setLang: (lang: Language) => void
  t: Strings
  fmtError: (code: ErrorCode) => string
  fmtAnalysisError: (code: AnalysisErrorCode) => string
  fmtQuality: (q: Mp4Quality) => string
  fmtFormatLabel: (f: OutputFormat) => string
  fmtFormatHint: (f: OutputFormat) => string
  fmtRemaining: (eta: string) => string
  fmtPercent: (p: number) => string
  dir: 'ltr' | 'rtl'
}

const I18nContext = createContext<I18nContextValue | null>(null)

function readStoredLang(): Language {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored === 'ar' ? 'ar' : 'en'
  } catch {
    return 'en'
  }
}

export function I18nProvider({ children }: { children: ReactNode }): JSX.Element {
  const [lang, setLangState] = useState<Language>(readStoredLang)

  const setLang = useCallback((next: Language): void => {
    setLangState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // ignore storage errors (private mode etc.)
    }
  }, [])

  // Keep <html> in sync so the browser direction and spell-check are correct.
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])

  const value = useMemo<I18nContextValue>(() => {
    const dict = dictionaries[lang]
    return {
      lang,
      setLang,
      t: dict,
      fmtError: (code) => errorDict[lang][code] ?? errorDict[lang].UNKNOWN,
      fmtAnalysisError: (code) => analysisErrorDict[lang][code] ?? analysisErrorDict[lang].UNKNOWN,
      fmtQuality: (q) => (q === 'best' ? dict.qualityAuto : `${q}${dict.qualityP}`),
      fmtFormatLabel: (f) => (f === 'mp3' ? 'MP3' : f === 'wav' ? 'WAV' : 'MP4'),
      fmtFormatHint: (f) =>
        f === 'mp3' ? dict.formatAudio : f === 'wav' ? dict.formatLossless : dict.formatVideo,
      fmtRemaining: (eta) => `${dict.remainingPrefix} ${eta}`,
      fmtPercent: (p) => `${Math.round(p)}%`,
      dir: lang === 'ar' ? 'rtl' : 'ltr'
    }
  }, [lang, setLang])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider')
  return ctx
}

export function formatDuration(seconds: number): string {
  if (!seconds) return ''
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

export function formatSize(bytes: number): string {
  if (bytes <= 0) return ''
  const mb = bytes / 1024 / 1024
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`
}

export function formatDate(iso: string): string {
  const d = new Date(iso)
  const now = new Date()
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()

  if (sameDay) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }
  return d.toLocaleDateString()
}
