import type { ErrorCode } from '../types'

const MESSAGES: Record<ErrorCode, string> = {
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

export function errorMessage(code: ErrorCode): string {
  return MESSAGES[code] ?? MESSAGES.UNKNOWN
}