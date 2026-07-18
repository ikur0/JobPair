import { createContext, useContext, useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowRight, BriefcaseBusiness, CalendarDays, Check, ChevronDown,
  CircleCheck, Clock3, FileCheck2, Globe2, HardHat, Headphones, Mail,
  MapPin, Paperclip, ShieldCheck, UploadCloud, UserRound, Wrench, X,
} from 'lucide-react'
import sederLogo from './assets/seder-logo.png'

const API_URL = import.meta.env.VITE_API_URL || 'https://api.sedertravel.sa'
const AUTH_STORAGE_KEY = 'jobpair.staffSession'
const VENUE_MAP_URL = 'https://maps.app.goo.gl/9XNuysixvtCxacM56?g_st=ic'
const MAX_FILE_SIZE = 10 * 1024 * 1024
const MAX_LICENSE_FILES = 10
const fullNamePattern = /^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u
const saudiMobilePattern = /^05\d{8}$/
const salaryPattern = /^\d{1,9}(?:\.\d{1,2})?$/

function sanitizeFullName(value) {
  return value.replace(/[^\p{L}\p{M}\s'’-]/gu, '').replace(/\s+/g, ' ')
}

function sanitizeSaudiMobile(value) {
  const digits = value.replace(/\D/g, '')
  return digits.startsWith('05') ? digits.slice(0, 10) : '05'
}

function sanitizeSalary(value) {
  const cleaned = value.replace(/[^\d.]/g, '')
  const [whole = '', ...decimalParts] = cleaned.split('.')
  const decimal = decimalParts.join('').slice(0, 2)
  return decimalParts.length ? `${whole.slice(0, 9)}.${decimal}` : whole.slice(0, 9)
}

const roles = {
  engineering: ['Civil Engineering', 'Geological Engineering', 'Mechanical Engineering', 'Electrical Engineering', 'Communications Engineering', 'Electronics Engineering', 'Agricultural Engineering', 'HVAC Engineering', 'Engineering Supervision'],
  technical: ['Civil Works', 'Electrical', 'HVAC', 'Plumbing', 'Fire Alarm Systems', 'Elevators & Escalators', 'Water Treatment', 'Pumps', 'Generators', 'Chiller Plant', 'Air Conditioning Controls', 'Electronics', 'Networking', 'IT Support', 'Data Center', 'PABX & Telephone Systems', 'Audio Visual (AV) Systems', 'Landscaping', 'Irrigation', 'Agricultural Pest Control', 'Masonry', 'Carpentry', 'Painting', 'Steel Fixing', 'Waterproofing', 'Gypsum & Plastering', 'Upholstery', 'Hydraulic Systems', 'Carpet Installation', 'Printing', 'Kitchen Equipment', 'Machine Operation'],
  operations: ['Cleaning', 'Housekeeping', 'Laundry', 'General Services', 'Operations', 'Maintenance', 'Administration', 'Finance', 'Purchasing', 'Warehousing', 'Inventory Control', 'Data Entry', 'Secretarial', 'Drivers', 'Farming', 'Firefighting', 'Health, Safety & Environment (HSE)'],
}

// The Urdu titles below come directly from the supplied recruitment document.
const urduRoles = {
  engineering: ['سول انجینئرنگ', 'جیولوجیکل انجینئرنگ', 'مکینیکل انجینئرنگ', 'الیکٹریکل انجینئرنگ', 'کمیونیکیشن انجینئرنگ', 'الیکٹرانکس انجینئرنگ', 'زرعی انجینئرنگ', 'HVAC انجینئرنگ', 'انجینئرنگ سپروائزری'],
  technical: ['سول ورکس', 'الیکٹریکل', 'HVAC', 'پلمبنگ', 'فائر الارم سسٹمز', 'لفٹس اور ایسکلیٹرز', 'واٹر ٹریٹمنٹ', 'پمپس', 'جنریٹرز', 'چلر پلانٹ', 'ایئر کنڈیشننگ کنٹرول سسٹمز', 'الیکٹرانکس', 'نیٹ ورکنگ', 'آئی ٹی سپورٹ', 'ڈیٹا سینٹر', 'PABX اور ٹیلیفون سسٹمز', 'آڈیو ویژول (AV) سسٹمز', 'لینڈ اسکیپنگ', 'آبپاشی (Irrigation)', 'زرعی کیڑوں کا کنٹرول', 'مستری کا کام', 'بڑھئی کا کام', 'پینٹنگ', 'اسٹیل فکسنگ', 'واٹر پروفنگ', 'جپسم اور پلسترنگ', 'اپہولسٹری', 'ہائیڈرولک سسٹمز', 'کارپٹ انسٹالیشن', 'پرنٹنگ', 'کچن آلات', 'مشین آپریشن'],
  operations: ['صفائی', 'ہاؤس کیپنگ', 'لانڈری', 'جنرل سروسز', 'آپریشنز', 'مینٹیننس', 'انتظامیہ', 'فنانس', 'پرچیزنگ', 'گودام (Warehousing)', 'انوینٹری کنٹرول', 'ڈیٹا انٹری', 'سیکریٹریل', 'ڈرائیورز', 'فارمنگ', 'فائر فائٹنگ', 'ہیلتھ، سیفٹی اینڈ انوائرمنٹ (HSE)'],
}

const copy = {
  en: {
    lang: 'English', dir: 'ltr', eyebrow: 'Build what comes next', title: 'Your next opportunity starts here.',
    intro: 'We’re looking for talented engineering professionals to join our team across a range of engineering disciplines. Explore more opportunities through our upcoming recruitment posts!',
    hiring: 'Seder Group hiring', walkIn: 'Walk-in interview', eventDate: 'Friday, July 17', eventTime: '2:00 PM–9:00 PM', venue: 'Four Points by Sheraton Riyadh Khaldia', viewMap: 'Open in Google Maps',
    step1: 'Opportunity', step2: 'Your details', stepOf: (n) => `Step ${n} of 2`, chooseArea: 'Choose your field',
    chooseAreaHint: 'Select one area to see its available roles.', role: 'Position you’re applying for', rolePlaceholder: 'Select a position',
    engineering: 'Engineering', technical: 'Technical', operations: 'Operations & Support',
    roleCounts: ['9 positions', '32 positions', '17 positions'], engineeringDesc: 'Available opportunities in engineering fields', technicalDesc: 'Available opportunities in technical fields', operationsDesc: 'Available opportunities in operations and support',
    requirements: 'Eligibility', req1: 'Iqama profession must match the applied position.', req2: 'Valid SCE membership is required for engineers and technicians.', bring: 'Bring with you', bringItems: ['Original Iqama', 'Updated CV', 'Relevant certificates', 'Passport-size photo'],
    continue: 'Continue application', back: 'Back', submit: 'Submit application', name: 'Full name', namePh: 'As shown on your Iqama', mobile: 'Mobile number', mobilePh: '05X XXX XXXX', email: 'Email address', emailPh: 'name@example.com', currentSalary: 'Current salary', expectedSalary: 'Expected salary', salaryPh: 'Amount in SAR',
    cv: 'Curriculum vitae (CV)', iqama: 'Iqama copy', licenses: 'Related licenses or certificates', required: 'Required', optional: 'Optional', upload: 'Choose a file or drag it here', uploadHint: 'PDF, JPG or PNG — up to 10 MB', replace: 'Replace file',
    consent: 'I confirm that the information provided is accurate and I consent to Seder Group processing my application.',
    privacy: 'Your information is securely handled and used only for recruitment.', errors: { area: 'Choose an opportunity area.', role: 'Select a position.', name: 'Enter your full name.', mobile: 'Enter a valid mobile number.', email: 'Enter a valid email address.', currentSalary: 'Enter your current salary.', expectedSalary: 'Enter your expected salary.', cv: 'Attach your CV.', iqama: 'Attach your Iqama copy.', consent: 'Please confirm before submitting.' },
    successTitle: 'Application received', successBody: 'Thank you for applying. Our recruitment team will review your profile and contact you if there’s a match.', newApplication: 'Submit another application', ref: 'Application reference', submitting: 'Saving application…', serverError: 'We could not save your application. Please check your connection and try again.',
  },
  tl: {
    lang: 'Filipino', dir: 'ltr', eyebrow: 'Buuin ang susunod', title: 'Dito nagsisimula ang iyong susunod na oportunidad.',
    intro: 'Naghahanap kami ng mahuhusay at talentadong engineering professionals upang maging bahagi ng aming team sa iba’t ibang larangan ng engineering. Abangan ang aming mga susunod na recruitment posts para sa iba pang oportunidad sa trabaho!',
    hiring: 'SEDER GROUP HIRING', walkIn: 'Walk-in interview', eventDate: 'Biyernes, Hulyo 17', eventTime: '2:00 PM–9:00 PM', venue: 'Four Points by Sheraton Riyadh Khaldia', viewMap: 'Buksan sa Google Maps',
    step1: 'Oportunidad', step2: 'Iyong detalye', stepOf: (n) => `Hakbang ${n} sa 2`, chooseArea: 'Piliin ang iyong larangan', chooseAreaHint: 'Pumili ng larangan para makita ang mga posisyon.', role: 'Posisyong inaaplayan', rolePlaceholder: 'Pumili ng posisyon',
    engineering: 'Mga Oportunidad sa Engineering', technical: 'Mga Teknikal na Oportunidad', operations: 'Operations at Support', roleCounts: ['9 na posisyon', '32 posisyon', '17 posisyon'], engineeringDesc: 'Mga bakanteng posisyon sa mga larangan ng engineering', technicalDesc: 'Mga bakanteng posisyon sa mga teknikal na larangan', operationsDesc: 'Mga bakanteng posisyon sa operations at support',
    requirements: 'Mga Kinakailangan', req1: 'Ang propesyon sa iyong Iqama ay dapat tumugma sa posisyong inaaplayan.', req2: 'May valid na membership sa Saudi Council of Engineers (SCE) para sa Engineers at Technicians.', bring: 'Dalhin ang mga sumusunod', bringItems: ['Orihinal na Iqama', 'Updated na CV / Resume', 'Mga kaugnay na sertipiko', 'Passport-size na larawan'],
    continue: 'Ituloy ang aplikasyon', back: 'Bumalik', submit: 'Ipasa ang aplikasyon', name: 'Buong pangalan', namePh: 'Gaya ng nasa iyong Iqama', mobile: 'Numero ng mobile', mobilePh: '05X XXX XXXX', email: 'Email address', emailPh: 'name@example.com', currentSalary: 'Kasalukuyang sahod', expectedSalary: 'Inaasahang sahod', salaryPh: 'Halaga sa SAR',
    cv: 'Curriculum vitae (CV)', iqama: 'Kopya ng Iqama', licenses: 'Kaugnay na lisensya o sertipiko', required: 'Kailangan', optional: 'Opsyonal', upload: 'Pumili o i-drag ang file dito', uploadHint: 'PDF, JPG o PNG — hanggang 10 MB', replace: 'Palitan ang file',
    consent: 'Kinukumpirma kong tama ang impormasyon at pumapayag akong iproseso ng Seder Group ang aking aplikasyon.', privacy: 'Ligtas ang iyong impormasyon at gagamitin lamang sa recruitment.',
    errors: { area: 'Pumili ng larangan.', role: 'Pumili ng posisyon.', name: 'Ilagay ang buong pangalan.', mobile: 'Ilagay ang wastong mobile number.', email: 'Ilagay ang wastong email.', currentSalary: 'Ilagay ang kasalukuyang sahod.', expectedSalary: 'Ilagay ang inaasahang sahod.', cv: 'Ilakip ang iyong CV.', iqama: 'Ilakip ang kopya ng Iqama.', consent: 'Mangyaring kumpirmahin bago ipasa.' },
    successTitle: 'Natanggap ang aplikasyon', successBody: 'Salamat sa pag-apply. Susuriin ng recruitment team ang iyong profile at kokontakin ka kung may tugma.', newApplication: 'Magsumite ng panibagong aplikasyon', ref: 'Reference ng aplikasyon', submitting: 'Sine-save ang aplikasyon…', serverError: 'Hindi ma-save ang iyong aplikasyon. Suriin ang koneksyon at subukang muli.',
  },
  ar: {
    lang: 'العربية', dir: 'rtl', eyebrow: 'اصنع مستقبلك', title: 'مقابلات فورية.',
    intro: 'نبحث عن مهنيين موهوبين للانضمام إلى فريقنا في مجموعة متنوعة من التخصصات الهندسية والفنية والتشغيلية. قدم الأن!',
    hiring: 'مجموعة سدر تعلن عن فرص وظيفية', walkIn: 'مقابلات توظيف فورية', eventDate: 'الجمعة، 17 يوليو', eventTime: '2:00 م–9:00 م', venue: 'فور بوينتس باي شيراتون الرياض الخالدية', viewMap: 'فتح في خرائط Google',
    step1: 'الفرصة الوظيفية', step2: 'بياناتك', stepOf: (n) => `الخطوة ${n} من 2`, chooseArea: 'اختر مجالك', chooseAreaHint: 'اختر مجالاً لعرض الوظائف المتاحة فيه.', role: 'الوظيفة التي تتقدم لها', rolePlaceholder: 'اختر وظيفة',
    engineering: 'الفرص الهندسية', technical: 'الفرص الفنية', operations: 'فرص التشغيل والدعم', roleCounts: ['9 وظائف', '32 وظيفة', '17 وظيفة'], engineeringDesc: 'الفرص المتاحة في التخصصات الهندسية', technicalDesc: 'الفرص المتاحة في التخصصات الفنية', operationsDesc: 'الفرص المتاحة في مجالات التشغيل والدعم',
    requirements: 'شروط التقديم', req1: 'أن تتطابق المهنة المسجلة في الإقامة مع الوظيفة المتقدم لها.', req2: 'وجود عضوية سارية في الهيئة السعودية للمهندسين للمهندسين والفنيين.', bring: 'المستندات المطلوبة', bringItems: ['أصل الإقامة', 'سيرة ذاتية محدثة', 'الشهادات ذات الصلة', 'صورة شخصية'],
    continue: 'متابعة الطلب', back: 'رجوع', submit: 'إرسال الطلب', name: 'الاسم الكامل', namePh: 'كما هو مسجل في الإقامة', mobile: 'رقم الجوال', mobilePh: '05X XXX XXXX', email: 'البريد الإلكتروني', emailPh: 'name@example.com', currentSalary: 'الراتب الحالي', expectedSalary: 'الراتب المتوقع', salaryPh: 'المبلغ بالريال السعودي',
    cv: 'السيرة الذاتية (CV)', iqama: 'صورة الهوية الوطنية', licenses: 'التراخيص أو الشهادات ذات الصلة', required: 'مطلوب', optional: 'اختياري', upload: 'اختر ملفاً أو اسحبه إلى هنا', uploadHint: 'PDF أو JPG أو PNG — بحد أقصى 10 MB', replace: 'استبدال الملف',
    consent: 'أقر بأن المعلومات المقدمة صحيحة، وأوافق على معالجة مجموعة سدر لطلب التوظيف الخاص بي.', privacy: 'يتم التعامل مع معلوماتك بأمان واستخدامها لأغراض التوظيف فقط.',
    errors: { area: 'اختر مجالاً وظيفياً.', role: 'اختر الوظيفة.', name: 'أدخل اسمك الكامل.', mobile: 'أدخل رقم جوال صحيحاً.', email: 'أدخل بريداً إلكترونياً صحيحاً.', currentSalary: 'أدخل راتبك الحالي.', expectedSalary: 'أدخل راتبك المتوقع.', cv: 'أرفق سيرتك الذاتية.', iqama: 'ارفق الهوية الوطنية.', consent: 'يرجى التأكيد قبل إرسال الطلب.' },
    successTitle: 'تم استلام الطلب', successBody: 'شكراً لتقديمك. سيراجع فريق التوظيف ملفك وسيتواصل معك إذا كانت مؤهلاتك مناسبة.', newApplication: 'إرسال طلب آخر', ref: 'رقم مرجع الطلب', submitting: 'جارٍ حفظ الطلب…', serverError: 'تعذر حفظ طلبك. تحقق من الاتصال وحاول مرة أخرى.',
  },
  ur: {
    lang: 'اردو', dir: 'rtl', eyebrow: 'اپنا مستقبل بنائیں', title: 'آپ کا اگلا موقع یہاں سے شروع ہوتا ہے۔',
    intro: 'ہم مختلف انجینئرنگ شعبوں میں باصلاحیت انجینئرنگ پروفیشنلز کی تلاش میں ہیں۔ مزید ملازمت کے مواقع جاننے کے لیے ہماری آئندہ بھرتی پوسٹس پر نظر رکھیں۔',
    hiring: 'سیڈر گروپ میں ملازمت کے مواقع', walkIn: 'واک اِن انٹرویو', eventDate: 'جمعہ، 17 جولائی', eventTime: 'دوپہر 2:00 سے رات 9:00 بجے تک', venue: 'فور پوائنٹس بائے شیرٹن ریاض خالدیہ', viewMap: 'گوگل میپس میں کھولیں',
    step1: 'موقع', step2: 'آپ کی تفصیلات', stepOf: (n) => `مرحلہ ${n} از 2`, chooseArea: 'اپنا شعبہ منتخب کریں', chooseAreaHint: 'دستیاب عہدے دیکھنے کے لیے ایک شعبہ منتخب کریں۔', role: 'درخواست کا عہدہ', rolePlaceholder: 'عہدہ منتخب کریں',
    engineering: 'انجینئرنگ کے مواقع', technical: 'ٹیکنیکل مواقع', operations: 'آپریشنز اور سپورٹ کے مواقع', roleCounts: ['9 عہدے', '32 عہدے', '17 عہدے'], engineeringDesc: 'انجینئرنگ شعبوں میں دستیاب ملازمت کے مواقع', technicalDesc: 'تکنیکی شعبوں میں دستیاب ملازمت کے مواقع', operationsDesc: 'آپریشنز اور سپورٹ کے شعبوں میں دستیاب مواقع',
    requirements: 'اہلیت', req1: 'اقامہ پر درج پیشہ مطلوبہ عہدے سے مطابقت رکھتا ہو۔', req2: 'انجینئرز اور ٹیکنیشنز کے لیے سعودی کونسل آف انجینئرز (SCE) کی مؤثر رکنیت لازمی ہے۔', bring: 'اپنے ساتھ لائیں', bringItems: ['اصل اقامہ', 'تازہ ترین CV', 'متعلقہ اسناد', 'پاسپورٹ سائز تصویر'],
    continue: 'درخواست جاری رکھیں', back: 'واپس', submit: 'درخواست جمع کریں', name: 'پورا نام', namePh: 'جیسا آپ کے اقامہ پر ہے', mobile: 'موبائل نمبر', mobilePh: '05X XXX XXXX', email: 'ای میل ایڈریس', emailPh: 'name@example.com', currentSalary: 'موجودہ تنخواہ', expectedSalary: 'متوقع تنخواہ', salaryPh: 'رقم SAR میں',
    cv: 'سی وی (CV)', iqama: 'اقامہ کی نقل', licenses: 'متعلقہ لائسنس یا سرٹیفکیٹ', required: 'ضروری', optional: 'اختیاری', upload: 'فائل منتخب کریں یا یہاں ڈریگ کریں', uploadHint: 'PDF، JPG یا PNG — زیادہ سے زیادہ 10 MB', replace: 'فائل تبدیل کریں',
    consent: 'میں تصدیق کرتا ہوں کہ فراہم کردہ معلومات درست ہیں اور Seder Group کو اپنی درخواست پر کارروائی کی اجازت دیتا ہوں۔', privacy: 'آپ کی معلومات محفوظ ہیں اور صرف بھرتی کے لیے استعمال ہوں گی۔',
    errors: { area: 'موقع کا شعبہ منتخب کریں۔', role: 'عہدہ منتخب کریں۔', name: 'اپنا پورا نام درج کریں۔', mobile: 'درست موبائل نمبر درج کریں۔', email: 'درست ای میل درج کریں۔', currentSalary: 'اپنی موجودہ تنخواہ درج کریں۔', expectedSalary: 'اپنی متوقع تنخواہ درج کریں۔', cv: 'اپنا سی وی منسلک کریں۔', iqama: 'اقامہ کی نقل منسلک کریں۔', consent: 'جمع کرنے سے پہلے تصدیق کریں۔' },
    successTitle: 'درخواست موصول ہوگئی', successBody: 'درخواست دینے کا شکریہ۔ ہماری بھرتی ٹیم آپ کے پروفائل کا جائزہ لے گی اور موزوں ہونے پر رابطہ کرے گی۔', newApplication: 'ایک اور درخواست جمع کریں', ref: 'درخواست کا حوالہ', submitting: 'درخواست محفوظ ہو رہی ہے…', serverError: 'درخواست محفوظ نہیں ہو سکی۔ اپنا کنکشن چیک کر کے دوبارہ کوشش کریں۔',
  },
}

// The Arabic titles below come directly from the supplied recruitment document.
const arabicRoles = {
  engineering: ['الهندسة المدنية', 'الهندسة الجيولوجية', 'الهندسة الميكانيكية', 'الهندسة الكهربائية', 'هندسة الاتصالات', 'هندسة الإلكترونيات', 'الهندسة الزراعية', 'هندسة التكييف والتبريد (HVAC)', 'الإشراف الهندسي'],
  technical: ['الأعمال المدنية', 'الكهرباء', 'التكييف والتبريد (HVAC)', 'السباكة', 'أنظمة إنذار الحريق', 'المصاعد والسلالم المتحركة', 'معالجة المياه', 'المضخات', 'المولدات', 'محطات التبريد (Chiller Plant)', 'أنظمة التحكم بالتكييف', 'الإلكترونيات', 'الشبكات', 'الدعم الفني لتقنية المعلومات', 'مراكز البيانات', 'أنظمة السنترال والهاتف (PABX)', 'الأنظمة السمعية والبصرية (AV)', 'تنسيق الحدائق', 'شبكات الري', 'مكافحة الآفات الزراعية', 'أعمال البناء', 'النجارة', 'الدهانات', 'الحدادة', 'العزل المائي', 'أعمال الجبس واللياسة', 'تنجيد الأثاث', 'الأنظمة الهيدروليكية', 'تركيب السجاد', 'الطباعة', 'معدات المطابخ', 'تشغيل المعدات'],
  operations: ['خدمات النظافة', 'خدمات التدبير المنزلي', 'خدمات المغسلة', 'الخدمات العامة', 'التشغيل', 'الصيانة', 'الإدارة', 'المالية', 'المشتريات', 'المستودعات', 'مراقبة المخزون', 'إدخال البيانات', 'السكرتارية', 'السائقين', 'الزراعة', 'مكافحة الحرائق', 'الصحة والسلامة والبيئة (HSE)'],
}

const venueNotices = {
  en: { date: 'Friday, July 17', time: '2:00 PM–9:00 PM', title: 'Four Points by Sheraton Riyadh Khaldia', address: 'Imam Faisal Bin Turki Street, PO Box 817, Riyadh 11421', status: 'Open in Google Maps' },
  tl: { date: 'Biyernes, Hulyo 17', time: '2:00 PM–9:00 PM', title: 'Four Points by Sheraton Riyadh Khaldia', address: 'Imam Faisal Bin Turki Street, PO Box 817, Riyadh 11421', status: 'Buksan sa Google Maps' },
  ar: { date: 'الجمعة، 17 يوليو', time: '2:00 م–9:00 م', title: 'فور بوينتس باي شيراتون الرياض الخالدية', address: 'شارع الإمام فيصل بن تركي، ص.ب 817، الرياض 11421', status: 'فتح في خرائط Google' },
  ur: { date: 'جمعہ، 17 جولائی', time: 'دوپہر 2:00 سے رات 9:00 بجے تک', title: 'فور پوائنٹس بائے شیرٹن ریاض خالدیہ', address: 'شارع الإمام فيصل بن تركي، ص.ب 817، الرياض 11421', status: 'گوگل میپس میں کھولیں' },
}

const nameValidationMessages = {
  en: 'Use letters only for the full name.',
  tl: 'Mga letra lamang ang maaaring gamitin sa buong pangalan.',
  ar: 'استخدم الحروف فقط في الاسم الكامل.',
  ur: 'پورے نام میں صرف حروف استعمال کریں۔',
}

const mobileValidationMessages = {
  en: 'Enter a Saudi mobile number in the format 05XXXXXXXX.',
  tl: 'Maglagay ng Saudi mobile number sa format na 05XXXXXXXX.',
  ar: 'أدخل رقم جوال سعودي بالصيغة 05XXXXXXXX.',
  ur: 'سعودی موبائل نمبر 05XXXXXXXX کی شکل میں درج کریں۔',
}

const fileValidationMessages = {
  en: {
    size: 'Each file must be 10 MB or smaller.',
    type: 'Choose a supported file type.',
    count: 'You can attach up to 10 licenses or certificates.',
  },
  tl: {
    size: 'Ang bawat file ay dapat 10 MB o mas maliit.',
    type: 'Pumili ng suportadong uri ng file.',
    count: 'Hanggang 10 lisensya o sertipiko ang maaaring ilakip.',
  },
  ar: {
    size: 'يجب ألا يتجاوز حجم كل ملف 10 MB.',
    type: 'اختر نوع ملف مدعوماً.',
    count: 'يمكنك إرفاق ما يصل إلى 10 تراخيص أو شهادات.',
  },
  ur: {
    size: 'ہر فائل 10 MB یا اس سے کم ہونی چاہیے۔',
    type: 'معاون فائل کی قسم منتخب کریں۔',
    count: 'آپ 10 تک لائسنس یا سرٹیفکیٹ منسلک کر سکتے ہیں۔',
  },
}

const driverLicenseRequirements = {
  en: 'A valid Saudi driving license is required for driver positions.',
  tl: 'Kailangan ang balidong Saudi driving license para sa posisyon ng driver.',
  ar: 'يشترط وجود رخصة قيادة سعودية سارية لوظائف السائقين.',
  ur: 'ڈرائیور کے عہدے کے لیے درست سعودی ڈرائیونگ لائسنس ضروری ہے۔',
}

const categories = [
  { id: 'engineering', icon: HardHat, desc: 'engineeringDesc' },
  { id: 'technical', icon: Wrench, desc: 'technicalDesc' },
  { id: 'operations', icon: Headphones, desc: 'operationsDesc' },
]

function Brand() {
  return <div className="flex items-center gap-3" aria-label="Seder Group job opportunities">
    <img src={sederLogo} alt="Seder Group" className="h-11 w-9 object-contain brightness-0 invert" />
    <span className="text-lg font-bold tracking-[-0.035em] text-white sm:text-xl">Job Opportunities</span>
  </div>
}

function LanguageMenu({ lang, setLang }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])
  return <div ref={ref} className="relative">
    <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex h-10 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 text-sm font-semibold text-white backdrop-blur-md transition hover:border-white/40 hover:bg-white/15">
      <Globe2 size={16} /><span>{copy[lang].lang}</span><ChevronDown size={14} className={`transition ${open ? 'rotate-180' : ''}`} />
    </button>
    {open && <div className="absolute end-0 z-30 mt-2 w-40 overflow-hidden rounded-xl border bg-white p-1.5 shadow-xl">
      {Object.entries(copy).map(([code, item]) => <button key={code} type="button" onClick={() => { setLang(code); setOpen(false) }} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-start text-sm ${lang === code ? 'bg-forest-50 font-semibold text-forest-800' : 'text-slate-600 hover:bg-slate-50'}`}><span>{item.lang}</span>{lang === code && <Check size={15} />}</button>)}
    </div>}
  </div>
}

function Progress({ step, t }) {
  return <div className="mb-8">
    <div className="mb-3 flex items-center justify-between text-xs font-semibold"><span className="text-forest-700">{t.stepOf(step)}</span><span className="text-slate-400">{step === 1 ? t.step1 : t.step2}</span></div>
    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-forest-600 transition-all duration-500" style={{ width: step === 1 ? '50%' : '100%' }} /></div>
  </div>
}

function Field({ label, required, error, children }) {
  return <div><label className="field-label">{label}{required && <span className="ms-1 text-forest-600">*</span>}</label>{children}{error && <p className="field-error">{error}</p>}</div>
}

function FileField({ label, value, onChange, onInvalid, required, error, t, accept = '.pdf,.jpg,.jpeg,.png', multiple = false }) {
  const id = useId()
  const files = multiple ? value : value ? [value] : []
  const hasFiles = files.length > 0
  const fileNames = files.map((file) => file.name).join(', ')
  const selectFiles = (fileList) => {
    const selected = Array.from(fileList || [])
    const allowedExtensions = new Set(accept.split(',').map((item) => item.trim().toLowerCase()))

    if (multiple && selected.length > MAX_LICENSE_FILES) return onInvalid('count')
    if (selected.some((file) => file.size > MAX_FILE_SIZE)) return onInvalid('size')
    if (selected.some((file) => !allowedExtensions.has(`.${file.name.split('.').pop()?.toLowerCase()}`))) return onInvalid('type')
    onChange(multiple ? selected : selected[0] || null)
  }
  return <Field label={label} required={required} error={error}>
    <label htmlFor={id} className={`group flex min-h-28 cursor-pointer items-center gap-4 rounded-xl border border-dashed bg-white p-4 transition hover:border-forest-500 hover:bg-forest-50/40 ${error ? 'border-red-300' : hasFiles ? 'border-forest-300 bg-forest-50/40' : ''}`}>
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${hasFiles ? 'bg-forest-100 text-forest-700' : 'bg-slate-100 text-slate-500 group-hover:bg-forest-100 group-hover:text-forest-700'}`}>{hasFiles ? <FileCheck2 size={21} /> : <UploadCloud size={21} />}</span>
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-slate-800">{hasFiles ? fileNames : t.upload}</span><span className="mt-1 block text-xs text-slate-500">{hasFiles ? t.replace : t.uploadHint}</span></span>
      {hasFiles && <button type="button" title="Remove file" onClick={(e) => { e.preventDefault(); onChange(multiple ? [] : null) }} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-white hover:text-red-500"><X size={16} /></button>}
      <input id={id} type="file" accept={accept} multiple={multiple} className="sr-only" onChange={(e) => { selectFiles(e.target.files); e.target.value = '' }} />
    </label>
  </Field>
}

const emptyForm = { area: '', role: '', name: '', mobile: '05', email: '', currentSalary: '', expectedSalary: '', cv: null, iqama: null, licenses: [], consent: false }

const staffRoleLabels = {
  admin: 'Admin',
  screener: 'Screener',
  interviewer: 'Interviewer',
}

const statusOptions = ['Rejected', 'Recommended', 'Shortlisted', 'Over Budget']
const decisionOptions = ['A', 'B', 'C', 'Rejected']

const AuthContext = createContext(null)

function readStoredUser() {
  try {
    const stored = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || 'null')
    return stored?.token && stored?.role ? stored : null
  } catch {
    return null
  }
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser)

  const signIn = (nextUser) => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextUser))
    setUser(nextUser)
  }

  const signOut = () => {
    localStorage.removeItem(AUTH_STORAGE_KEY)
    setUser(null)
  }

  const value = useMemo(() => ({ user, signIn, signOut }), [user])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

function useAuth() {
  return useContext(AuthContext)
}

function getLoginProfileId(route = getRoute()) {
  if (route === '/login/users') return ''
  const match = route.match(/^\/login\/([^/]+)$/)
  return match ? decodeURIComponent(match[1]) : ''
}

function pushAppRoute(path) {
  window.history.pushState({}, '', path)
  window.dispatchEvent(new Event('popstate'))
}

function formatFileSize(size) {
  const bytes = Number(size || 0)
  if (!bytes) return 'File'
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function formatReviewDate(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}

function StaffDashboard({ user, onSignOut, initialProfileId }) {
  const [query, setQuery] = useState('')
  const [applicants, setApplicants] = useState([])
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0, totalPages: 1 })
  const [selectedId, setSelectedId] = useState('')
  const [selectedApplicant, setSelectedApplicant] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [dashboardError, setDashboardError] = useState('')

  useEffect(() => {
    setPage(1)
  }, [query])

  useEffect(() => {
    const controller = new AbortController()
    const loadApplicants = async () => {
      setIsLoading(true)
      setDashboardError('')
      try {
        const params = new URLSearchParams()
        if (query.trim()) params.set('query', query.trim())
        params.set('page', String(page))
        params.set('pageSize', '20')
        const response = await fetch(`${API_URL}/api/staff/applicants?${params.toString()}`, {
          headers: { Authorization: `Bearer ${user.token}` },
          signal: controller.signal,
        })
        const result = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(result.message || 'Could not load applicants.')
        setApplicants(result.applicants || [])
        setPagination({ page: result.page || page, pageSize: result.pageSize || 20, total: result.total || 0, totalPages: result.totalPages || 1 })
      } catch (error) {
        if (error.name !== 'AbortError') setDashboardError(error.message)
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }
    loadApplicants()
    return () => controller.abort()
  }, [query, page, user.token])

  const openApplicant = async (id, { push = true } = {}) => {
    setSelectedId(id)
    setDashboardError('')
    if (push) pushAppRoute(`/login/${encodeURIComponent(id)}`)
    try {
      const response = await fetch(`${API_URL}/api/staff/applicants/${id}`, { headers: { Authorization: `Bearer ${user.token}` } })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.message || 'Could not open applicant.')
      setSelectedApplicant(result.applicant)
    } catch (error) {
      setDashboardError(error.message)
    }
  }

  useEffect(() => {
    if (initialProfileId) openApplicant(initialProfileId, { push: false })
  }, [initialProfileId])

  const updateApplicant = async (id, changes) => {
    setDashboardError('')
    const response = await fetch(`${API_URL}/api/staff/applicants/${id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${user.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(changes),
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) {
      setDashboardError(result.message || 'Could not update applicant.')
      throw new Error(result.message || 'Could not update applicant.')
    }
    setSelectedApplicant(result.applicant)
    setApplicants((current) => current.map((applicant) => applicant.id === id ? result.applicant : applicant))
    return result.applicant
  }

  return <div className="app-shell flex min-h-screen min-h-[100dvh] flex-col">
    <header className="motion-header relative z-10 border-b border-white/10 bg-forest-950/35 backdrop-blur-xl">
      <div className="mx-auto flex h-20 w-full max-w-[1500px] items-center justify-between px-4 sm:px-6 xl:px-8">
        <Brand />
        <div className="flex items-center gap-3">
          <span className="hidden text-sm font-semibold text-white/75 sm:block">{staffRoleLabels[user.role]}</span>
          <button type="button" onClick={() => { pushAppRoute('/login'); onSignOut() }} className="h-10 rounded-xl border border-white/20 bg-white/10 px-3 text-sm font-semibold text-white transition hover:border-white/40 hover:bg-white/15">Sign out</button>
        </div>
      </div>
    </header>
    <main className="relative z-[1] mx-auto grid w-full max-w-[1500px] flex-1 gap-6 px-4 py-8 sm:px-6 xl:grid-cols-[430px_minmax(0,1fr)] xl:px-8 2xl:grid-cols-[460px_minmax(0,1fr)]">
      <section className="motion-card rounded-3xl border border-white/80 bg-white/95 p-5 shadow-[0_28px_80px_rgba(18,21,62,0.28)] sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.13em] text-forest-700">Private workspace</p>
            <h1 className="mt-2 text-2xl font-bold tracking-[-0.025em] text-slate-900">Search applicants</h1>
          </div>
          {user.role === 'admin' && <button type="button" onClick={() => pushAppRoute('/login/users')} className="shrink-0 rounded-xl bg-forest-800 px-4 py-2 text-sm font-bold text-white transition hover:bg-forest-900">Users</button>}
        </div>
        <div className="mt-6">
          <Field label="Applicant search">
            <input className="field-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, reference, position, email, mobile" autoFocus />
          </Field>
        </div>
        <div className="mt-5 grid gap-3">
          {dashboardError && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{dashboardError}</p>}
          {isLoading && <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">Loading applicants...</p>}
          {!isLoading && applicants.map((applicant) => {
            const selected = selectedId === applicant.id
            return <button key={applicant.id} type="button" onClick={() => openApplicant(applicant.id)} className={`rounded-2xl border p-4 text-start transition ${selected ? 'border-forest-600 bg-forest-50 ring-1 ring-forest-600' : 'bg-white hover:border-forest-300 hover:bg-forest-50/30'}`}>
              <span className="flex items-start justify-between gap-3">
                <span>
                  <span className="block font-semibold text-slate-900">{applicant.name}</span>
                  <span className="mt-1 block text-xs text-slate-500">{applicant.reference} · {applicant.position}</span>
                </span>
                <span className="rounded-full bg-sand-100 px-2.5 py-1 text-xs font-semibold text-forest-800">{applicant.status}</span>
              </span>
            </button>
          })}
          {!isLoading && !applicants.length && <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">No matching applicants found.</p>}
        </div>
        <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} onPageChange={setPage} />
      </section>
      <ApplicantProfile applicant={selectedApplicant} role={user.role} onUpdate={updateApplicant} />
    </main>
  </div>
}

function ApplicantProfile({ applicant, role, onUpdate }) {
  const [draft, setDraft] = useState({ status: '', expectedSalary: '', interviewDecision: '', reassignedArea: '', reassignedPosition: '' })
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (!applicant) return
    const currentReassignmentPosition = applicant.reassignedPosition || applicant.position || ''
    const reassignedArea = Object.entries(roles).find(([, positions]) => positions.includes(currentReassignmentPosition))?.[0] || (roles[applicant.area] ? applicant.area : '')
    setDraft({
      status: applicant.status || '',
      expectedSalary: applicant.expectedSalary == null ? '' : String(applicant.expectedSalary),
      interviewDecision: applicant.interviewDecision || '',
      reassignedArea,
      reassignedPosition: currentReassignmentPosition,
    })
  }, [applicant?.id, applicant?.area, applicant?.position, applicant?.status, applicant?.expectedSalary, applicant?.interviewDecision, applicant?.reassignedPosition])

  if (!applicant) {
    return <section className="motion-card grid min-h-[420px] place-items-center rounded-3xl border border-white/80 bg-white/95 p-8 text-center shadow-[0_28px_80px_rgba(18,21,62,0.28)]">
      <div>
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-forest-50 text-forest-700"><UserRound size={25} /></span>
        <h2 className="mt-5 text-2xl font-bold tracking-[-0.025em] text-slate-900">Applicant profile</h2>
        <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">Search for an applicant and click a matching result to open the profile.</p>
      </div>
    </section>
  }

  const canEditStatus = role === 'screener' || role === 'admin'
  const canEditSalary = role === 'screener' || role === 'admin'
  const canEditDecision = role === 'interviewer' || role === 'admin'
  const canEditReassigned = role === 'interviewer' || role === 'admin'
  const documents = applicant.documents || { cv: [], iqama: [], licenses: [] }
  const reviewers = applicant.reviewers || { screening: null, interview: null }
  const visibleStatusOptions = draft.status && !statusOptions.includes(draft.status) ? [draft.status, ...statusOptions] : statusOptions
  const reassignedPositions = draft.reassignedArea ? roles[draft.reassignedArea] || [] : []
  const visibleReassignedPositions = draft.reassignedPosition && !reassignedPositions.includes(draft.reassignedPosition) ? [draft.reassignedPosition, ...reassignedPositions] : reassignedPositions
  const currentReassignmentPosition = applicant.reassignedPosition || applicant.position || ''
  const changes = {}
  if (canEditStatus && draft.status !== applicant.status) changes.status = draft.status
  if (canEditSalary && String(draft.expectedSalary) !== String(applicant.expectedSalary || '')) changes.expectedSalary = draft.expectedSalary
  if (canEditDecision && draft.interviewDecision !== (applicant.interviewDecision || '')) changes.interviewDecision = draft.interviewDecision
  if (canEditReassigned && draft.reassignedPosition !== currentReassignmentPosition) changes.reassignedPosition = draft.reassignedPosition
  const hasChanges = Object.keys(changes).length > 0

  const saveChanges = async () => {
    if (!hasChanges) return
    setIsSaving(true)
    try {
      await onUpdate(applicant.id, changes)
    } finally {
      setIsSaving(false)
    }
  }

  return <section className="motion-card rounded-3xl border border-white/80 bg-white/95 p-5 shadow-[0_28px_80px_rgba(18,21,62,0.28)] sm:p-7 xl:p-8">
    <div className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.13em] text-forest-700">{applicant.reference}</p>
        <h2 className="mt-2 text-3xl font-bold tracking-[-0.035em] text-slate-900">{applicant.name}</h2>
        <p className="mt-2 text-sm text-slate-500">{applicant.area} · {applicant.position}</p>
      </div>
      <span className="w-fit rounded-full bg-forest-50 px-3 py-1.5 text-sm font-semibold text-forest-800">{applicant.status}</span>
    </div>
    <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <ProfileItem label="Email" value={applicant.email} />
      <ProfileItem label="Mobile" value={applicant.mobile} />
      <ProfileItem label="Current salary" value={`${applicant.currentSalary || 0} SAR`} />
      <ProfileItem label="Expected salary" value={`${applicant.expectedSalary || 0} SAR`} />
    </div>
    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <ReviewerItem label="Screening by" reviewer={reviewers.screening} emptyText="No screening activity yet" />
      <ReviewerItem label="Interview by" reviewer={reviewers.interview} emptyText="No interview activity yet" />
    </div>
    <div className="mt-5 rounded-2xl bg-slate-50 p-4 xl:p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold uppercase tracking-[0.11em] text-slate-500">Documents</h3>
        <Paperclip size={17} className="text-forest-700" />
      </div>
      <div className="mt-4 grid min-w-0 gap-4">
        <DocumentGroup title="CV" documents={documents.cv} emptyText="No CV attached" />
        <DocumentGroup title="Iqama" documents={documents.iqama} emptyText="No Iqama copy attached" />
        <DocumentGroup title="Licenses & certificates" documents={documents.licenses} emptyText="No related documents attached" />
      </div>
    </div>
    {(canEditStatus || canEditSalary || canEditDecision || canEditReassigned) && <div className="mt-5 rounded-2xl bg-slate-50 p-4 xl:p-5">
      <div className="grid gap-5 lg:grid-cols-2">
        {canEditStatus && <Field label="Status">
          <div className="relative">
            <select value={draft.status} onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value }))} className="field-input appearance-none pe-11">
              {visibleStatusOptions.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
            <ChevronDown size={17} className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
        </Field>}
        {canEditSalary && <Field label="Expected salary">
          <div className="relative">
            <input className="field-input pe-14" value={draft.expectedSalary} onChange={(event) => setDraft((current) => ({ ...current, expectedSalary: sanitizeSalary(event.target.value) }))} inputMode="decimal" />
            <span className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">SAR</span>
          </div>
        </Field>}
        {canEditDecision && <div className="lg:col-span-2">
          <Field label="Interview decision">
          <div className="grid gap-2 sm:grid-cols-4">
            {decisionOptions.map((decision) => (
              <button key={decision} type="button" onClick={() => setDraft((current) => ({ ...current, interviewDecision: decision }))} className={`min-h-11 rounded-xl border px-4 text-sm font-bold transition ${draft.interviewDecision === decision ? 'border-forest-700 bg-forest-800 text-white' : 'bg-white text-slate-700 hover:border-forest-300 hover:bg-forest-50'}`}>{decision}</button>
            ))}
          </div>
          </Field>
        </div>}
        {canEditReassigned && <Field label="Re-assigned field">
          <div className="relative">
            <select value={draft.reassignedArea} onChange={(event) => setDraft((current) => ({ ...current, reassignedArea: event.target.value, reassignedPosition: '' }))} className="field-input appearance-none pe-11">
              <option value="">Choose a field</option>
              <option value="engineering">Engineering</option>
              <option value="technical">Technical</option>
              <option value="operations">Operations & Support</option>
            </select>
            <ChevronDown size={17} className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
        </Field>}
        {canEditReassigned && <Field label="Re-assigned position">
          <div className="relative">
            <select value={draft.reassignedPosition} disabled={!draft.reassignedArea} onChange={(event) => setDraft((current) => ({ ...current, reassignedPosition: event.target.value }))} className="field-input appearance-none pe-11 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400">
              <option value="">Choose a position</option>
              {visibleReassignedPositions.map((position) => <option key={position} value={position}>{position}</option>)}
            </select>
            <ChevronDown size={17} className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
        </Field>}
        {applicant.interviewDecision && <p className="rounded-xl bg-sand-100 px-4 py-3 text-sm font-semibold text-forest-900 lg:col-span-2">Current decision: {applicant.interviewDecision}</p>}
      </div>
      <div className="mt-5 flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-sm font-semibold text-slate-500">{hasChanges ? 'Unsaved changes' : 'Saved'}</span>
        <button type="button" disabled={isSaving} onClick={saveChanges} className={`h-11 rounded-xl px-5 text-sm font-bold transition disabled:cursor-wait disabled:opacity-70 ${hasChanges ? 'bg-forest-800 text-white hover:bg-forest-900' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>{isSaving ? 'Saving...' : hasChanges ? 'Save changes' : 'Saved'}</button>
      </div>
    </div>}
  </section>
}

function ProfileItem({ label, value }) {
  return <div className="min-w-0 rounded-2xl bg-slate-50 p-4">
    <span className="block text-xs font-bold uppercase tracking-[0.11em] text-slate-400">{label}</span>
    <span className="mt-2 block break-words text-sm font-semibold text-slate-900">{value}</span>
  </div>
}

function ReviewerItem({ label, reviewer, emptyText }) {
  return <div className="min-w-0 rounded-2xl bg-slate-50 p-4">
    <span className="block text-xs font-bold uppercase tracking-[0.11em] text-slate-400">{label}</span>
    {reviewer ? <>
      <span className="mt-2 block break-words text-sm font-semibold text-slate-900">{reviewer.staffName}</span>
      <span className="mt-1 block break-words text-xs text-slate-500">{reviewer.staffEmail}</span>
      <span className="mt-2 block text-xs font-semibold text-forest-800">{reviewer.newValue || reviewer.fieldName}</span>
      <span className="mt-1 block text-xs text-slate-400">{formatReviewDate(reviewer.changedAt)}</span>
    </> : <span className="mt-2 block text-sm font-semibold text-slate-400">{emptyText}</span>}
  </div>
}

function DocumentGroup({ title, documents, emptyText }) {
  return <div className="min-w-0">
    <p className="text-xs font-bold uppercase tracking-[0.11em] text-slate-400">{title}</p>
    <div className="mt-2 grid gap-2">
      {documents?.length ? documents.map((document) => <a key={document.id} href={document.url} target="_blank" rel="noreferrer" className="flex min-h-14 min-w-0 items-center rounded-xl border bg-white px-3 py-2 text-sm transition hover:border-forest-300 hover:bg-forest-50">
        <span className="flex min-w-0 flex-1 items-center gap-3 overflow-hidden">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-forest-50 text-forest-700"><FileCheck2 size={17} /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold text-slate-800">{document.originalName}</span>
            <span className="mt-0.5 block text-xs text-slate-500">{formatFileSize(document.size)}</span>
          </span>
        </span>
        <span className="ml-3 shrink-0 text-xs font-bold text-forest-700">View</span>
      </a>) : <p className="rounded-xl border border-dashed bg-white px-3 py-3 text-sm text-slate-400">{emptyText}</p>}
    </div>
  </div>
}

function Pagination({ page, totalPages, total, onPageChange }) {
  if (!total) return null
  return <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between">
    <span className="text-sm font-semibold text-slate-500">{total} total · Page {page} of {totalPages}</span>
    <div className="flex gap-2">
      <button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)} className="h-10 rounded-xl border bg-white px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Previous</button>
      <button type="button" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} className="h-10 rounded-xl border bg-white px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Next</button>
    </div>
  </div>
}

function SyncMetric({ label, value }) {
  return <div className="rounded-xl bg-white px-2 py-3 ring-1 ring-slate-200">
    <span className="block text-lg font-bold text-slate-900">{value}</span>
    <span className="mt-1 block text-[11px] font-bold uppercase tracking-[0.08em] text-slate-400">{label}</span>
  </div>
}

function StaffUsersPage({ user, onSignOut }) {
  const [users, setUsers] = useState([])
  const [page, setPage] = useState(1)
  const [userSearch, setUserSearch] = useState('')
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0, totalPages: 1 })
  const [newUser, setNewUser] = useState({ fullName: '', email: '', role: 'screener', password: '' })
  const [syncJob, setSyncJob] = useState(null)
  const [syncMessage, setSyncMessage] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isSyncBusy, setIsSyncBusy] = useState(false)

  const loadUsers = async () => {
    setIsLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: '20' })
      if (userSearch.trim()) params.set('query', userSearch.trim())
      const response = await fetch(`${API_URL}/api/staff/users?${params}`, { headers: { Authorization: `Bearer ${user.token}` } })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.message || 'Could not load users.')
      setUsers(result.users || [])
      setPagination({ page: result.page || page, pageSize: result.pageSize || 20, total: result.total || 0, totalPages: result.totalPages || 1 })
    } catch (loadError) {
      setError(loadError.message)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadUsers()
  }, [page, userSearch])

  const loadSyncJob = async ({ silent = false } = {}) => {
    if (!silent) {
      setIsSyncBusy(true)
      setError('')
    }
    try {
      const response = await fetch(`${API_URL}/api/staff/workiom/resync/bulk`, { headers: { Authorization: `Bearer ${user.token}` } })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.message || 'Could not load Workiom sync status.')
      setSyncJob(result.job || null)
    } catch (syncError) {
      if (!silent) setError(syncError.message)
    } finally {
      if (!silent) setIsSyncBusy(false)
    }
  }

  useEffect(() => {
    loadSyncJob({ silent: true })
  }, [])

  useEffect(() => {
    if (syncJob?.status !== 'running' && syncJob?.status !== 'stopping') return undefined
    const timer = setInterval(() => loadSyncJob({ silent: true }), 3000)
    return () => clearInterval(timer)
  }, [syncJob?.status])

  const createStaffUser = async (event) => {
    event.preventDefault()
    setError('')
    setMessage('')
    const response = await fetch(`${API_URL}/api/staff/users`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(newUser),
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) {
      setError(result.message || 'Could not add user.')
      return
    }
    setMessage(`Created ${staffRoleLabels[result.user.role]} user ${result.user.email}.`)
    setNewUser({ fullName: '', email: '', role: 'screener', password: '' })
    setPage(1)
    loadUsers()
  }

  const startWorkiomBulkSync = async () => {
    setIsSyncBusy(true)
    setError('')
    setSyncMessage('')
    try {
      const response = await fetch(`${API_URL}/api/staff/workiom/resync/bulk`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${user.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ pageSize: 25, delayMs: 1500 }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.message || 'Could not start Workiom bulk sync.')
      setSyncJob(result.job || null)
      setSyncMessage(result.message || 'Workiom bulk sync started.')
    } catch (syncError) {
      setError(syncError.message)
    } finally {
      setIsSyncBusy(false)
    }
  }

  const stopWorkiomBulkSync = async () => {
    setIsSyncBusy(true)
    setError('')
    setSyncMessage('')
    try {
      const response = await fetch(`${API_URL}/api/staff/workiom/resync/bulk/stop`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${user.token}` },
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.message || 'Could not stop Workiom bulk sync.')
      setSyncJob(result.job || null)
      setSyncMessage(result.message || 'Workiom bulk sync is stopping.')
    } catch (syncError) {
      setError(syncError.message)
    } finally {
      setIsSyncBusy(false)
    }
  }

  const setStaffUserActive = async (staffUser, isActive) => {
    setError('')
    setMessage('')
    const response = await fetch(`${API_URL}/api/staff/users/${staffUser.id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${user.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive }),
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) {
      setError(result.message || 'Could not update user.')
      return
    }
    setUsers((current) => current.map((item) => item.id === result.user.id ? result.user : item))
    setMessage(`${result.user.email} is now ${result.user.isActive ? 'enabled' : 'disabled'}.`)
  }

  const exportStaffUsersCsv = async () => {
    setError('')
    const params = new URLSearchParams()
    if (userSearch.trim()) params.set('query', userSearch.trim())
    const response = await fetch(`${API_URL}/api/staff/users/report.csv${params.toString() ? `?${params}` : ''}`, {
      headers: { Authorization: `Bearer ${user.token}` },
    })
    if (!response.ok) {
      const result = await response.json().catch(() => ({}))
      setError(result.message || 'Could not export staff users.')
      return
    }
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `staff-users-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const syncProgress = syncJob?.total ? Math.round((syncJob.processed / syncJob.total) * 100) : 0
  const syncIsRunning = syncJob?.status === 'running' || syncJob?.status === 'stopping'

  return <div className="app-shell flex min-h-screen min-h-[100dvh] flex-col">
    <header className="motion-header relative z-10 border-b border-white/10 bg-forest-950/35 backdrop-blur-xl">
      <div className="mx-auto flex h-20 w-full max-w-[1500px] items-center justify-between px-4 sm:px-6 xl:px-8">
        <Brand />
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => pushAppRoute('/login')} className="h-10 rounded-xl border border-white/20 bg-white/10 px-3 text-sm font-semibold text-white transition hover:border-white/40 hover:bg-white/15">Applicants</button>
          <button type="button" onClick={() => { pushAppRoute('/login'); onSignOut() }} className="h-10 rounded-xl border border-white/20 bg-white/10 px-3 text-sm font-semibold text-white transition hover:border-white/40 hover:bg-white/15">Sign out</button>
        </div>
      </div>
    </header>
    <main className="relative z-[1] mx-auto grid w-full max-w-[1500px] flex-1 gap-6 px-4 py-8 sm:px-6 xl:grid-cols-[430px_minmax(0,1fr)] xl:px-8">
      <section className="motion-card rounded-3xl border border-white/80 bg-white/95 p-5 shadow-[0_28px_80px_rgba(18,21,62,0.28)] sm:p-7">
        <p className="text-xs font-bold uppercase tracking-[0.13em] text-forest-700">Admin</p>
        <h1 className="mt-2 text-2xl font-bold tracking-[-0.025em] text-slate-900">Add user</h1>
        <form onSubmit={createStaffUser} className="mt-5 grid gap-4">
          <Field label="Full name" required><input className="field-input" value={newUser.fullName} onChange={(event) => setNewUser((current) => ({ ...current, fullName: event.target.value }))} placeholder="Staff name" /></Field>
          <Field label="Email address" required><input className="field-input" type="email" value={newUser.email} onChange={(event) => setNewUser((current) => ({ ...current, email: event.target.value }))} placeholder="staff@example.com" /></Field>
          <Field label="Role" required><div className="relative"><select value={newUser.role} onChange={(event) => setNewUser((current) => ({ ...current, role: event.target.value }))} className="field-input appearance-none pe-11"><option value="admin">Admin</option><option value="screener">Screener</option><option value="interviewer">Interviewer</option></select><ChevronDown size={17} className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-slate-400" /></div></Field>
          <Field label="Temporary password" required><input className="field-input" type="password" value={newUser.password} onChange={(event) => setNewUser((current) => ({ ...current, password: event.target.value }))} placeholder="At least 8 characters" /></Field>
          <button type="submit" className="h-11 rounded-xl bg-forest-800 px-4 text-sm font-bold text-white transition hover:bg-forest-900">Create user</button>
        </form>
        {message && <p className="mt-4 rounded-xl bg-forest-50 px-4 py-3 text-sm font-semibold text-forest-800">{message}</p>}
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
        <div className="mt-5 rounded-2xl bg-slate-50 p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold tracking-[-0.02em] text-slate-900">Workiom sync</h2>
              <p className="mt-1 text-sm leading-6 text-slate-500">Bulk update Workiom from the database.</p>
            </div>
            <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold uppercase text-forest-800 ring-1 ring-slate-200">{syncJob?.status || 'idle'}</span>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-white">
            <div className="h-full rounded-full bg-forest-700 transition-all" style={{ width: `${syncProgress}%` }} />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <SyncMetric label="Processed" value={syncJob?.processed || 0} />
            <SyncMetric label="Synced" value={syncJob?.synced || 0} />
            <SyncMetric label="Failed" value={syncJob?.failed || 0} />
          </div>
          <p className="mt-3 text-xs font-semibold text-slate-500">{syncJob?.total ? `${syncProgress}% · ${syncJob.processed} of ${syncJob.total}` : 'Ready to sync all applicants.'}</p>
          {syncJob?.lastReference && <p className="mt-1 text-xs text-slate-500">Last: {syncJob.lastReference}</p>}
          {syncMessage && <p className="mt-3 rounded-xl bg-forest-50 px-3 py-2 text-xs font-semibold text-forest-800">{syncMessage}</p>}
          {syncJob?.errors?.length ? <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">Latest error: {syncJob.errors[syncJob.errors.length - 1].reference || 'Sync'} - {syncJob.errors[syncJob.errors.length - 1].message}</p> : null}
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            <button type="button" disabled={isSyncBusy || syncIsRunning} onClick={startWorkiomBulkSync} className="h-10 rounded-xl bg-forest-800 px-3 text-sm font-bold text-white transition hover:bg-forest-900 disabled:cursor-not-allowed disabled:opacity-50">Start bulk sync</button>
            <button type="button" disabled={isSyncBusy} onClick={() => loadSyncJob()} className="h-10 rounded-xl border bg-white px-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60">Refresh</button>
            <button type="button" disabled={isSyncBusy || !syncIsRunning} onClick={stopWorkiomBulkSync} className="h-10 rounded-xl border border-red-200 bg-white px-3 text-sm font-bold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50">Stop</button>
          </div>
        </div>
      </section>
      <section className="motion-card rounded-3xl border border-white/80 bg-white/95 p-5 shadow-[0_28px_80px_rgba(18,21,62,0.28)] sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-[-0.025em] text-slate-900">Users</h2>
            <p className="mt-1 text-sm text-slate-500">Search staff by name or email.</p>
          </div>
          <button type="button" onClick={exportStaffUsersCsv} className="h-11 rounded-xl border bg-white px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50">Export CSV</button>
        </div>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <input className="field-input" value={userSearch} onChange={(event) => { setUserSearch(event.target.value); setPage(1) }} placeholder="Search staff name or email" />
          {userSearch && <button type="button" onClick={() => { setUserSearch(''); setPage(1) }} className="h-12 rounded-xl border bg-white px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50">Clear</button>}
        </div>
        <div className="mt-5 grid gap-3">
          {isLoading && <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">Loading users...</p>}
          {!isLoading && users.map((staffUser) => <div key={staffUser.id} className={`rounded-2xl border bg-white p-4 ${staffUser.isActive ? '' : 'opacity-60'}`}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-slate-900">{staffUser.fullName}</p>
                <p className="mt-1 text-sm text-slate-500">{staffUser.email}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-fit rounded-full bg-sand-100 px-2.5 py-1 text-xs font-semibold text-forest-800">{staffRoleLabels[staffUser.role]}</span>
                <span className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${staffUser.isActive ? 'bg-forest-50 text-forest-800' : 'bg-red-50 text-red-700'}`}>{staffUser.isActive ? 'Active' : 'Disabled'}</span>
                <button type="button" disabled={staffUser.id === user.id} onClick={() => setStaffUserActive(staffUser, !staffUser.isActive)} className={`h-9 rounded-xl border px-3 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${staffUser.isActive ? 'border-red-200 text-red-700 hover:bg-red-50' : 'border-forest-200 text-forest-800 hover:bg-forest-50'}`}>{staffUser.isActive ? 'Disable' : 'Enable'}</button>
              </div>
            </div>
          </div>)}
          {!isLoading && !users.length && <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">No users found.</p>}
        </div>
        <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} onPageChange={setPage} />
      </section>
    </main>
  </div>
}

function LoginPage({ route }) {
  const { user, signIn, signOut } = useAuth()
  const [credentials, setCredentials] = useState({ email: '', password: '', role: 'admin' })
  const [error, setError] = useState('')
  const [isSigningIn, setIsSigningIn] = useState(false)

  useEffect(() => {
    document.documentElement.lang = 'en'
    document.documentElement.dir = 'ltr'
  }, [])

  const update = (key, value) => {
    setCredentials((current) => ({ ...current, [key]: value }))
    setError('')
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(credentials.email) || !credentials.password) {
      setError('Enter your staff email and password.')
      return
    }
    setIsSigningIn(true)
    setError('')
    try {
      const response = await fetch(`${API_URL}/api/staff/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(result.message || 'Unable to sign in.')
        return
      }
      signIn({ ...result.user, token: result.token })
    } catch (signInError) {
      console.error(signInError)
      setError('Unable to sign in. Please check the API connection.')
    } finally {
      setIsSigningIn(false)
    }
  }

  if (user && route === '/login/users' && user.role === 'admin') return <StaffUsersPage user={user} onSignOut={signOut} />
  if (user) return <StaffDashboard user={user} onSignOut={signOut} initialProfileId={getLoginProfileId(route)} />

  return <div className="app-shell flex min-h-screen min-h-[100dvh] flex-col">
    <header className="motion-header relative z-10 border-b border-white/10 bg-forest-950/35 backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-6xl items-center px-5 sm:px-8"><Brand /></div>
    </header>
    <main className="relative z-[1] mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[0.9fr_1.1fr]">
      <section className="motion-intro max-w-xl">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.13em] text-white/90 backdrop-blur-sm">
          <span className="h-2 w-2 rounded-full bg-white" aria-hidden="true" /> Staff access
        </div>
        <h1 className="text-4xl font-bold leading-[1.08] tracking-[-0.045em] text-white sm:text-5xl">Recruitment workspace login</h1>
        <p className="mt-5 text-base leading-7 text-white/70 sm:text-lg">Recruiters and staff can sign in here to access the private hiring workspace.</p>
      </section>
      <section className="motion-card w-full max-w-md justify-self-center rounded-3xl border border-white/80 bg-white/95 p-5 shadow-[0_28px_80px_rgba(18,21,62,0.28)] sm:p-8">
        <div className="mb-7">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-50 text-forest-700"><ShieldCheck size={23} /></span>
          <h2 className="mt-5 text-2xl font-bold tracking-[-0.025em] text-slate-900">Sign in</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">Use your staff account credentials.</p>
        </div>
        <form onSubmit={submit} noValidate>
          <div className="grid gap-5">
            <Field label="Account type" required>
              <div className="relative">
                <select value={credentials.role} onChange={(event) => update('role', event.target.value)} className="field-input appearance-none pe-11">
                  <option value="admin">Admin</option>
                  <option value="screener">Screener</option>
                  <option value="interviewer">Interviewer</option>
                </select>
                <ChevronDown size={17} className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>
            </Field>
            <Field label="Email address" required>
              <div className="relative">
                <Mail size={17} className="absolute start-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input className="field-input ps-11" type="email" value={credentials.email} onChange={(event) => update('email', event.target.value)} placeholder="staff@example.com" autoComplete="email" />
              </div>
            </Field>
            <Field label="Password" required>
              <input className="field-input" type="password" value={credentials.password} onChange={(event) => update('password', event.target.value)} placeholder="Password" autoComplete="current-password" />
            </Field>
          </div>
          {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
          <button type="submit" disabled={isSigningIn} className="mt-7 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-forest-800 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-forest-900 focus:outline-none focus:ring-4 focus:ring-forest-100 disabled:cursor-wait disabled:opacity-70">
            <UserRound size={17} /> {isSigningIn ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
    <footer className="relative z-[1] mx-auto flex w-full max-w-6xl items-center justify-center border-t border-white/10 px-5 py-7 text-center text-xs text-white/50 sm:px-8"><span>© {new Date().getFullYear()} Seder Group. All rights reserved.</span></footer>
  </div>
}

function PublicApplication() {
  const [lang, setLang] = useState('en')
  const [step, setStep] = useState(1)
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [reference, setReference] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const t = copy[lang]
  const venueNotice = venueNotices[lang]
  const rtl = t.dir === 'rtl'
  const update = (key, value) => { setForm((f) => ({ ...f, [key]: value })); setErrors((e) => ({ ...e, [key]: '' })); setSubmitError('') }
  const rejectFile = (key, reason) => { setErrors((e) => ({ ...e, [key]: fileValidationMessages[lang][reason] })); setSubmitError('') }
  const availableRoles = useMemo(() => roles[form.area] || [], [form.area])
  const localizedRoles = lang === 'ar' ? arabicRoles : lang === 'ur' ? urduRoles : null
  const displayRole = (role, index) => localizedRoles?.[form.area]?.[index] || role
  const selectedRoleIndex = availableRoles.indexOf(form.role)
  const selectedRoleLabel = selectedRoleIndex >= 0 ? displayRole(form.role, selectedRoleIndex) : form.role

  useEffect(() => {
    document.documentElement.lang = lang === 'tl' ? 'fil' : lang
    document.documentElement.dir = t.dir
  }, [lang, t.dir])

  useEffect(() => {
    if (!isSubmitting) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [isSubmitting])

  const validateStep = () => {
    const next = {}
    if (!form.area) next.area = t.errors.area
    if (!form.role) next.role = t.errors.role
    setErrors(next)
    if (!Object.keys(next).length) { setStep(2); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  }
  const submit = async (e) => {
    e.preventDefault()
    const next = {}
    const fullName = form.name.trim()
    if (fullName.length < 3 || fullName.length > 200 || !fullNamePattern.test(fullName)) next.name = nameValidationMessages[lang]
    if (!saudiMobilePattern.test(form.mobile)) next.mobile = mobileValidationMessages[lang]
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = t.errors.email
    if (!salaryPattern.test(form.currentSalary) || Number(form.currentSalary) < 0) next.currentSalary = t.errors.currentSalary
    if (!salaryPattern.test(form.expectedSalary) || Number(form.expectedSalary) <= 0) next.expectedSalary = t.errors.expectedSalary
    if (!form.cv) next.cv = t.errors.cv
    if (!form.iqama) next.iqama = t.errors.iqama
    if (!form.consent) next.consent = t.errors.consent
    setErrors(next)
    if (Object.keys(next).length) return

    const payload = new FormData()
    payload.append('area', form.area)
    payload.append('role', form.role)
    payload.append('name', fullName)
    payload.append('mobile', form.mobile)
    payload.append('email', form.email.trim())
    payload.append('currentSalary', form.currentSalary)
    payload.append('expectedSalary', form.expectedSalary)
    payload.append('language', lang)
    payload.append('consent', String(form.consent))
    payload.append('cv', form.cv)
    payload.append('iqama', form.iqama)
    form.licenses.forEach((file) => payload.append('licenses', file))

    setIsSubmitting(true)
    setSubmitError('')
    try {
      const response = await fetch(`${API_URL}/api/applications`, { method: 'POST', body: payload })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        setSubmitError(result.message || t.serverError)
        return
      }
      setReference(result.reference)
      setSubmitted(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      console.error(error)
      setSubmitError(t.serverError)
    } finally {
      setIsSubmitting(false)
    }
  }

  return <div dir={t.dir} className="app-shell flex min-h-screen min-h-[100dvh] flex-col">
    {isSubmitting && <div role="status" aria-live="assertive" aria-busy="true" className="fixed inset-0 z-50 grid place-items-center bg-forest-950/45 px-5 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border border-white/70 bg-white px-7 py-9 text-center shadow-2xl sm:px-10">
        <div className="relative mx-auto grid h-20 w-20 place-items-center">
          <span className="absolute inset-0 rounded-full border-4 border-forest-100" />
          <span className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-e-forest-500 border-t-forest-800" />
          <UploadCloud size={27} className="text-forest-700" />
        </div>
        <h2 className="mt-6 text-xl font-bold tracking-[-0.025em] text-forest-950">{t.submitting}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">{t.privacy}</p>
        <div className="mx-auto mt-6 flex w-fit gap-1.5" aria-hidden="true">
          <span className="h-2 w-2 animate-pulse rounded-full bg-forest-700" />
          <span className="h-2 w-2 animate-pulse rounded-full bg-forest-500 [animation-delay:150ms]" />
          <span className="h-2 w-2 animate-pulse rounded-full bg-forest-300 [animation-delay:300ms]" />
        </div>
      </div>
    </div>}
    <header className="motion-header relative z-10 border-b border-white/10 bg-forest-950/35 backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-5 sm:px-8"><Brand /><LanguageMenu lang={lang} setLang={setLang} /></div>
    </header>

    <main className="relative z-[1] mx-auto grid w-full max-w-6xl flex-1 items-start gap-10 px-5 py-8 sm:px-8 sm:py-10 lg:grid-cols-[0.82fr_1.18fr] lg:gap-16 lg:py-12">
      <section className="motion-intro lg:sticky lg:top-10 lg:self-start">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.13em] text-white/90 backdrop-blur-sm"><span className="relative flex h-2 w-2" aria-hidden="true"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-50 motion-reduce:animate-none" /><span className="relative inline-flex h-2 w-2 rounded-full bg-white" /></span>{t.eyebrow}</div>
        <h1 className="max-w-xl text-4xl font-bold leading-[1.08] tracking-[-0.045em] text-white sm:text-5xl lg:text-[3.5rem]">{t.title}</h1>
        <p className="mt-5 max-w-lg text-base leading-7 text-white/70 sm:text-lg">{t.intro}</p>
        <div className="mt-7 max-w-lg overflow-hidden rounded-2xl border border-forest-100 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-3 bg-forest-800 px-4 py-3 text-white sm:px-5">
            <span className="text-xs font-bold uppercase tracking-[0.12em] opacity-80">{t.hiring}</span>
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold">{t.walkIn}</span>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 p-4 text-sm sm:p-5">
            <span className="flex items-center gap-2 text-slate-700"><CalendarDays size={17} className="shrink-0 text-forest-600" />{venueNotice.date}</span>
            <span className="flex items-center gap-2 text-slate-700"><Clock3 size={17} className="shrink-0 text-forest-600" />{venueNotice.time}</span>
            <a href={VENUE_MAP_URL} target="_blank" rel="noreferrer" aria-label={`${venueNotice.title} — ${venueNotice.status}`} className="col-span-2 flex flex-col items-start justify-between gap-2 rounded-xl border border-dashed border-sand-200 bg-sand-50 px-3 py-2.5 text-forest-800 transition hover:border-sand-400 hover:bg-sand-100 focus:outline-none focus:ring-4 focus:ring-sand-100 sm:flex-row sm:items-center sm:gap-3">
              <span className="flex items-start gap-2"><MapPin size={17} className="mt-0.5 shrink-0" /><span><strong className="block font-semibold">{venueNotice.title}</strong><span className="mt-0.5 block text-xs leading-5 text-slate-600">{venueNotice.address}</span></span></span>
              <span className="flex items-center gap-2 text-end text-xs font-medium text-forest-700"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sand-400" />{venueNotice.status}</span>
            </a>
          </div>
        </div>
        <div className="mt-9 hidden items-center gap-3 text-sm text-white/65 lg:flex"><span className="grid h-9 w-9 place-items-center rounded-full border border-white/20 bg-white/10 text-white"><ShieldCheck size={18} /></span>{t.privacy}</div>
      </section>

      <section className="motion-card self-start rounded-3xl border border-white/80 bg-white/95 p-5 shadow-[0_28px_80px_rgba(18,21,62,0.28)] sm:p-8 lg:p-9">
        {submitted ? <div className="motion-success flex min-h-[470px] flex-col items-center justify-center py-12 text-center">
          <span className="grid h-20 w-20 place-items-center rounded-full bg-forest-100 text-forest-700"><CircleCheck size={40} strokeWidth={1.8} /></span>
          <h2 className="mt-7 text-3xl font-bold tracking-[-0.035em] text-forest-950">{t.successTitle}</h2>
          <p className="mt-3 max-w-md leading-7 text-slate-600">{t.successBody}</p>
          <div className="mt-6 rounded-xl bg-sand-100 px-5 py-3 text-sm text-slate-600"><span className="font-medium">{t.ref}:</span> <strong className="ms-1 tracking-wide text-forest-800">{reference}</strong></div>
          <button type="button" onClick={() => { setForm(emptyForm); setStep(1); setSubmitted(false); setErrors({}) }} className="mt-8 text-sm font-semibold text-forest-700 underline decoration-forest-200 underline-offset-4 hover:text-forest-900">{t.newApplication}</button>
        </div> : <form onSubmit={submit} noValidate>
          <Progress step={step} t={t} />
          {step === 1 ? <div className="motion-step">
            <h2 className="text-2xl font-bold tracking-[-0.025em] text-slate-900">{t.chooseArea}</h2><p className="mt-2 text-sm leading-6 text-slate-500">{t.chooseAreaHint}</p>
            <div className="mt-6 grid gap-3">
              {categories.map(({ id, icon: Icon, desc }, index) => {
                const selected = form.area === id
                return <button key={id} type="button" onClick={() => { update('area', id); update('role', '') }} className={`flex w-full items-center gap-4 rounded-2xl border p-4 text-start transition sm:p-5 ${selected ? 'border-forest-600 bg-forest-50 ring-1 ring-forest-600' : 'bg-white hover:border-forest-300 hover:bg-forest-50/30'}`}>
                  <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${selected ? 'bg-forest-700 text-white' : 'bg-sand-100 text-forest-800'}`}><Icon size={21} /></span>
                  <span className="min-w-0 flex-1"><span className="block font-semibold text-slate-900">{t[id]}</span><span className="mt-0.5 block text-xs leading-5 text-slate-500">{t[desc]}</span></span>
                  <span className="hidden shrink-0 text-xs font-medium text-slate-400 sm:block">{t.roleCounts[index]}</span>
                  <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${selected ? 'border-forest-700 bg-forest-700 text-white' : 'border-slate-300'}`}>{selected && <Check size={12} strokeWidth={3} />}</span>
                </button>
              })}
            </div>
            {errors.area && <p className="field-error mt-2">{errors.area}</p>}
            <div className="mt-6"><Field label={t.role} required error={errors.role}><div className="relative"><select value={form.role} disabled={!form.area} onChange={(e) => update('role', e.target.value)} className="field-input appearance-none pe-11 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"><option value="">{t.rolePlaceholder}</option>{availableRoles.map((role, index) => <option key={role} value={role}>{displayRole(role, index)}</option>)}</select><ChevronDown size={17} className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-slate-400" /></div></Field></div>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-sand-100 p-4"><div className="flex items-center gap-2 text-sm font-bold text-forest-900"><ShieldCheck size={17} />{t.requirements}</div><ul className="mt-3 space-y-2 text-xs leading-5 text-slate-600"><li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-forest-600" />{t.req1}</li><li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-forest-600" />{t.req2}</li>{form.role === 'Drivers' && <li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-forest-600" />{driverLicenseRequirements[lang]}</li>}</ul></div>
              <div className="rounded-2xl bg-forest-50 p-4"><div className="flex items-center gap-2 text-sm font-bold text-forest-900"><BriefcaseBusiness size={17} />{t.bring}</div><ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs leading-5 text-slate-600">{t.bringItems.map((item) => <li key={item} className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-forest-600" />{item}</li>)}</ul></div>
            </div>
            <button type="button" onClick={validateStep} className="mt-7 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-forest-800 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-forest-900 focus:outline-none focus:ring-4 focus:ring-forest-100">{t.continue}{rtl ? <ArrowLeft size={17} /> : <ArrowRight size={17} />}</button>
          </div> : <div className="motion-step">
            <div className="mb-7 flex items-start justify-between gap-4"><div><h2 className="text-2xl font-bold tracking-[-0.025em] text-slate-900">{t.step2}</h2><p className="mt-1 text-sm text-slate-500">{t[form.area]} · {selectedRoleLabel}</p></div><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest-50 text-forest-700"><UserRound size={19} /></span></div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={t.name} required error={errors.name}><input className="field-input" value={form.name} onChange={(e) => update('name', sanitizeFullName(e.target.value))} placeholder={t.namePh} autoComplete="name" maxLength={200} /></Field>
              <Field label={t.mobile} required error={errors.mobile}><input className="field-input" dir="ltr" value={form.mobile} onChange={(e) => update('mobile', sanitizeSaudiMobile(e.target.value))} placeholder="05XXXXXXXX" inputMode="numeric" autoComplete="tel" maxLength={10} /></Field>
              <div className="sm:col-span-2"><Field label={t.email} required error={errors.email}><div className="relative"><Mail size={17} className="absolute start-4 top-1/2 -translate-y-1/2 text-slate-400" /><input className="field-input ps-11" dir="ltr" value={form.email} onChange={(e) => update('email', e.target.value)} placeholder={t.emailPh} inputMode="email" autoComplete="email" /></div></Field></div>
              <Field label={t.currentSalary} required error={errors.currentSalary}><div className="relative"><input className="field-input pe-14" dir={t.dir} value={form.currentSalary} onChange={(e) => update('currentSalary', sanitizeSalary(e.target.value))} placeholder={t.salaryPh} inputMode="decimal" autoComplete="off" /><span className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">SAR</span></div></Field>
              <Field label={t.expectedSalary} required error={errors.expectedSalary}><div className="relative"><input className="field-input pe-14" dir={t.dir} value={form.expectedSalary} onChange={(e) => update('expectedSalary', sanitizeSalary(e.target.value))} placeholder={t.salaryPh} inputMode="decimal" autoComplete="off" /><span className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">SAR</span></div></Field>
              <FileField label={t.cv} value={form.cv} onChange={(v) => update('cv', v)} onInvalid={(reason) => rejectFile('cv', reason)} required error={errors.cv} t={t} accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,.heic,.heif" />
              <FileField label={t.iqama} value={form.iqama} onChange={(v) => update('iqama', v)} onInvalid={(reason) => rejectFile('iqama', reason)} required error={errors.iqama} t={t} />
              <div className="sm:col-span-2"><FileField label={`${t.licenses} · ${t.optional}`} value={form.licenses} onChange={(v) => update('licenses', v)} onInvalid={(reason) => rejectFile('licenses', reason)} error={errors.licenses} t={t} multiple /></div>
            </div>
            <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-xl bg-slate-50 p-4"><input type="checkbox" checked={form.consent} onChange={(e) => update('consent', e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-forest-700" /><span className="text-xs leading-5 text-slate-600">{t.consent}{errors.consent && <span className="mt-1 block font-medium text-red-600">{errors.consent}</span>}</span></label>
            {submitError && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{submitError}</p>}
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <button type="submit" disabled={isSubmitting} className="order-1 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-forest-800 px-5 text-sm font-bold text-white transition hover:bg-forest-900 focus:outline-none focus:ring-4 focus:ring-forest-100 disabled:cursor-wait disabled:opacity-70 sm:order-2 sm:flex-1">
                <Paperclip size={16} className="shrink-0" />{isSubmitting ? t.submitting : t.submit}
              </button>
              <button type="button" disabled={isSubmitting} onClick={() => { setStep(1); setErrors({}) }} className="order-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl border bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:order-1 sm:w-36">
                {rtl ? <ArrowRight size={17} className="shrink-0" /> : <ArrowLeft size={17} className="shrink-0" />}{t.back}
              </button>
            </div>
          </div>}
        </form>}
      </section>
    </main>
    <footer className="relative z-[1] mx-auto flex w-full max-w-6xl items-center justify-center border-t border-white/10 px-5 py-7 text-center text-xs text-white/50 sm:px-8"><span>© {new Date().getFullYear()} Seder Group. All rights reserved.</span></footer>
  </div>
}

function getRoute() {
  return window.location.pathname.replace(/\/+$/, '') || '/'
}

export default function App() {
  const [route, setRoute] = useState(getRoute)

  useEffect(() => {
    const updateRoute = () => setRoute(getRoute())
    window.addEventListener('popstate', updateRoute)
    return () => window.removeEventListener('popstate', updateRoute)
  }, [])

  return <AuthProvider>
    {route === '/login' || route === '/login/users' || route.startsWith('/login/') ? <LoginPage route={route} /> : <PublicApplication />}
  </AuthProvider>
}
