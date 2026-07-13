import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowRight, BriefcaseBusiness, Check, ChevronDown,
  CircleCheck, FileCheck2, Globe2, HardHat, Headphones, Mail,
  Paperclip, ShieldCheck, UploadCloud, UserRound, Wrench, X,
} from 'lucide-react'

const roles = {
  engineering: ['Civil Engineering', 'Geological Engineering', 'Mechanical Engineering', 'Electrical Engineering', 'Communications Engineering', 'Electronics Engineering', 'Agricultural Engineering', 'HVAC Engineering', 'Engineering Supervision'],
  technical: ['Civil Works', 'Electrical', 'HVAC', 'Plumbing', 'Fire Alarm Systems', 'Elevators & Escalators', 'Water Treatment', 'Pumps', 'Generators', 'Chiller Plant', 'Air Conditioning Controls', 'Electronics', 'Networking', 'IT Support', 'Data Center', 'PABX & Telephone Systems', 'Audio Visual (AV) Systems', 'Landscaping', 'Irrigation', 'Agricultural Pest Control', 'Masonry', 'Carpentry', 'Painting', 'Steel Fixing', 'Waterproofing', 'Gypsum & Plastering', 'Upholstery', 'Hydraulic Systems', 'Carpet Installation', 'Printing', 'Kitchen Equipment', 'Machine Operation'],
  operations: ['Cleaning', 'Housekeeping', 'Laundry', 'General Services', 'Operations', 'Maintenance', 'Administration', 'Finance', 'Purchasing', 'Warehousing', 'Inventory Control', 'Data Entry', 'Secretarial', 'Drivers', 'Farming', 'Firefighting', 'Health, Safety & Environment (HSE)'],
}

const copy = {
  en: {
    lang: 'English', dir: 'ltr', eyebrow: 'Build what comes next', title: 'Your next opportunity starts here.',
    intro: 'Join a team that keeps essential places and services moving. Tell us where your experience fits best.',
    step1: 'Opportunity', step2: 'Your details', stepOf: (n) => `Step ${n} of 2`, chooseArea: 'Choose your field',
    chooseAreaHint: 'Select one area to see its available roles.', role: 'Position you’re applying for', rolePlaceholder: 'Select a position',
    engineering: 'Engineering', technical: 'Technical', operations: 'Operations & Support',
    roleCounts: ['9 positions', '32 positions', '17 positions'], engineeringDesc: 'Engineering, supervision and specialist disciplines', technicalDesc: 'Facilities, systems, trades and field services', operationsDesc: 'Business, maintenance and general services',
    requirements: 'Before you continue', req1: 'Iqama profession must match the applied position.', req2: 'Engineers and technicians need a valid SCE membership.',
    continue: 'Continue application', back: 'Back', submit: 'Submit application', name: 'Full name', namePh: 'As shown on your Iqama', mobile: 'Mobile number', mobilePh: '05X XXX XXXX', email: 'Email address', emailPh: 'name@example.com',
    cv: 'Curriculum vitae (CV)', iqama: 'Iqama copy', licenses: 'Related licenses or certificates', required: 'Required', optional: 'Optional', upload: 'Choose a file or drag it here', uploadHint: 'PDF, JPG or PNG — up to 10 MB', replace: 'Replace file',
    consent: 'I confirm that the information provided is accurate and I consent to JobPair processing my application.',
    privacy: 'Your information is securely handled and used only for recruitment.', errors: { area: 'Choose an opportunity area.', role: 'Select a position.', name: 'Enter your full name.', mobile: 'Enter a valid mobile number.', email: 'Enter a valid email address.', cv: 'Attach your CV.', iqama: 'Attach your Iqama copy.', consent: 'Please confirm before submitting.' },
    successTitle: 'Application received', successBody: 'Thank you for applying. Our recruitment team will review your profile and contact you if there’s a match.', newApplication: 'Submit another application', ref: 'Application reference',
  },
  tl: {
    lang: 'Filipino', dir: 'ltr', eyebrow: 'Buuin ang susunod', title: 'Dito nagsisimula ang iyong susunod na oportunidad.',
    intro: 'Sumali sa team na nagpapanatiling maayos ang mahahalagang lugar at serbisyo. Ibahagi kung saan akma ang iyong karanasan.',
    step1: 'Oportunidad', step2: 'Iyong detalye', stepOf: (n) => `Hakbang ${n} sa 2`, chooseArea: 'Piliin ang iyong larangan', chooseAreaHint: 'Pumili ng larangan para makita ang mga posisyon.', role: 'Posisyong inaaplayan', rolePlaceholder: 'Pumili ng posisyon',
    engineering: 'Inhinyeriya', technical: 'Teknikal', operations: 'Operasyon at Suporta', roleCounts: ['9 na posisyon', '32 posisyon', '17 posisyon'], engineeringDesc: 'Inhinyeriya, superbisyon, at mga espesyal na larangan', technicalDesc: 'Pasilidad, sistema, trade, at field services', operationsDesc: 'Negosyo, maintenance, at pangkalahatang serbisyo',
    requirements: 'Bago magpatuloy', req1: 'Ang propesyon sa Iqama ay dapat tugma sa posisyong inaaplayan.', req2: 'Kailangan ng valid na SCE membership ang mga engineer at technician.',
    continue: 'Ituloy ang aplikasyon', back: 'Bumalik', submit: 'Ipasa ang aplikasyon', name: 'Buong pangalan', namePh: 'Gaya ng nasa iyong Iqama', mobile: 'Numero ng mobile', mobilePh: '05X XXX XXXX', email: 'Email address', emailPh: 'name@example.com',
    cv: 'Curriculum vitae (CV)', iqama: 'Kopya ng Iqama', licenses: 'Kaugnay na lisensya o sertipiko', required: 'Kailangan', optional: 'Opsyonal', upload: 'Pumili o i-drag ang file dito', uploadHint: 'PDF, JPG o PNG — hanggang 10 MB', replace: 'Palitan ang file',
    consent: 'Kinukumpirma kong tama ang impormasyon at pumapayag akong iproseso ng JobPair ang aking aplikasyon.', privacy: 'Ligtas ang iyong impormasyon at gagamitin lamang sa recruitment.',
    errors: { area: 'Pumili ng larangan.', role: 'Pumili ng posisyon.', name: 'Ilagay ang buong pangalan.', mobile: 'Ilagay ang wastong mobile number.', email: 'Ilagay ang wastong email.', cv: 'Ilakip ang iyong CV.', iqama: 'Ilakip ang kopya ng Iqama.', consent: 'Mangyaring kumpirmahin bago ipasa.' },
    successTitle: 'Natanggap ang aplikasyon', successBody: 'Salamat sa pag-apply. Susuriin ng recruitment team ang iyong profile at kokontakin ka kung may tugma.', newApplication: 'Magsumite ng panibagong aplikasyon', ref: 'Reference ng aplikasyon',
  },
  ur: {
    lang: 'اردو', dir: 'rtl', eyebrow: 'اپنا مستقبل بنائیں', title: 'آپ کا اگلا موقع یہاں سے شروع ہوتا ہے۔',
    intro: 'اس ٹیم میں شامل ہوں جو ضروری مقامات اور خدمات کو رواں رکھتی ہے۔ ہمیں بتائیں کہ آپ کا تجربہ کہاں بہترین ہے۔',
    step1: 'موقع', step2: 'آپ کی تفصیلات', stepOf: (n) => `مرحلہ ${n} از 2`, chooseArea: 'اپنا شعبہ منتخب کریں', chooseAreaHint: 'دستیاب عہدے دیکھنے کے لیے ایک شعبہ منتخب کریں۔', role: 'درخواست کا عہدہ', rolePlaceholder: 'عہدہ منتخب کریں',
    engineering: 'انجینئرنگ', technical: 'ٹیکنیکل', operations: 'آپریشنز اور سپورٹ', roleCounts: ['9 عہدے', '32 عہدے', '17 عہدے'], engineeringDesc: 'انجینئرنگ، نگرانی اور خصوصی شعبے', technicalDesc: 'سہولیات، سسٹمز، ہنر اور فیلڈ سروسز', operationsDesc: 'کاروبار، دیکھ بھال اور عمومی خدمات',
    requirements: 'آگے بڑھنے سے پہلے', req1: 'اقامہ کا پیشہ درخواست کردہ عہدے سے مطابقت رکھتا ہو۔', req2: 'انجینئرز اور ٹیکنیشنز کے لیے درست SCE رکنیت ضروری ہے۔',
    continue: 'درخواست جاری رکھیں', back: 'واپس', submit: 'درخواست جمع کریں', name: 'پورا نام', namePh: 'جیسا آپ کے اقامہ پر ہے', mobile: 'موبائل نمبر', mobilePh: '05X XXX XXXX', email: 'ای میل ایڈریس', emailPh: 'name@example.com',
    cv: 'سی وی (CV)', iqama: 'اقامہ کی نقل', licenses: 'متعلقہ لائسنس یا سرٹیفکیٹ', required: 'ضروری', optional: 'اختیاری', upload: 'فائل منتخب کریں یا یہاں ڈریگ کریں', uploadHint: 'PDF، JPG یا PNG — زیادہ سے زیادہ 10 MB', replace: 'فائل تبدیل کریں',
    consent: 'میں تصدیق کرتا ہوں کہ فراہم کردہ معلومات درست ہیں اور JobPair کو اپنی درخواست پر کارروائی کی اجازت دیتا ہوں۔', privacy: 'آپ کی معلومات محفوظ ہیں اور صرف بھرتی کے لیے استعمال ہوں گی۔',
    errors: { area: 'موقع کا شعبہ منتخب کریں۔', role: 'عہدہ منتخب کریں۔', name: 'اپنا پورا نام درج کریں۔', mobile: 'درست موبائل نمبر درج کریں۔', email: 'درست ای میل درج کریں۔', cv: 'اپنا سی وی منسلک کریں۔', iqama: 'اقامہ کی نقل منسلک کریں۔', consent: 'جمع کرنے سے پہلے تصدیق کریں۔' },
    successTitle: 'درخواست موصول ہوگئی', successBody: 'درخواست دینے کا شکریہ۔ ہماری بھرتی ٹیم آپ کے پروفائل کا جائزہ لے گی اور موزوں ہونے پر رابطہ کرے گی۔', newApplication: 'ایک اور درخواست جمع کریں', ref: 'درخواست کا حوالہ',
  },
}

const categories = [
  { id: 'engineering', icon: HardHat, desc: 'engineeringDesc' },
  { id: 'technical', icon: Wrench, desc: 'technicalDesc' },
  { id: 'operations', icon: Headphones, desc: 'operationsDesc' },
]

function Brand() {
  return <div className="flex items-center gap-2.5" aria-label="JobPair home">
    <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest-900 text-white shadow-sm"><BriefcaseBusiness size={18} strokeWidth={2.2} /></span>
    <span className="text-xl font-bold tracking-[-0.04em] text-forest-950">job<span className="text-forest-600">pair</span></span>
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
    <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:border-forest-300 hover:text-forest-800">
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

function FileField({ label, value, onChange, required, error, t, accept = '.pdf,.jpg,.jpeg,.png' }) {
  const id = label.replace(/\W/g, '')
  return <Field label={label} required={required} error={error}>
    <label htmlFor={id} className={`group flex min-h-28 cursor-pointer items-center gap-4 rounded-xl border border-dashed bg-white p-4 transition hover:border-forest-500 hover:bg-forest-50/40 ${error ? 'border-red-300' : value ? 'border-forest-300 bg-forest-50/40' : ''}`}>
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${value ? 'bg-forest-100 text-forest-700' : 'bg-slate-100 text-slate-500 group-hover:bg-forest-100 group-hover:text-forest-700'}`}>{value ? <FileCheck2 size={21} /> : <UploadCloud size={21} />}</span>
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-slate-800">{value ? value.name : t.upload}</span><span className="mt-1 block text-xs text-slate-500">{value ? t.replace : t.uploadHint}</span></span>
      {value && <button type="button" title="Remove file" onClick={(e) => { e.preventDefault(); onChange(null) }} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-white hover:text-red-500"><X size={16} /></button>}
      <input id={id} type="file" accept={accept} className="sr-only" onChange={(e) => onChange(e.target.files?.[0] || null)} />
    </label>
  </Field>
}

const emptyForm = { area: '', role: '', name: '', mobile: '', email: '', cv: null, iqama: null, licenses: null, consent: false }

export default function App() {
  const [lang, setLang] = useState('en')
  const [step, setStep] = useState(1)
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [reference, setReference] = useState('')
  const t = copy[lang]
  const rtl = t.dir === 'rtl'
  const update = (key, value) => { setForm((f) => ({ ...f, [key]: value })); setErrors((e) => ({ ...e, [key]: '' })) }
  const availableRoles = useMemo(() => roles[form.area] || [], [form.area])

  useEffect(() => {
    document.documentElement.lang = lang === 'tl' ? 'fil' : lang
    document.documentElement.dir = t.dir
  }, [lang, t.dir])

  const validateStep = () => {
    const next = {}
    if (!form.area) next.area = t.errors.area
    if (!form.role) next.role = t.errors.role
    setErrors(next)
    if (!Object.keys(next).length) { setStep(2); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  }
  const submit = (e) => {
    e.preventDefault()
    const next = {}
    if (form.name.trim().length < 3) next.name = t.errors.name
    if (!/^[+\d][\d\s-]{7,16}$/.test(form.mobile.trim())) next.mobile = t.errors.mobile
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = t.errors.email
    if (!form.cv) next.cv = t.errors.cv
    if (!form.iqama) next.iqama = t.errors.iqama
    if (!form.consent) next.consent = t.errors.consent
    setErrors(next)
    if (!Object.keys(next).length) {
      setReference(`JP-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`)
      setSubmitted(true); window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  return <div dir={t.dir} className="flex min-h-screen min-h-[100dvh] flex-col bg-[radial-gradient(circle_at_12%_5%,rgba(59,64,136,0.10),transparent_26%),radial-gradient(circle_at_90%_90%,rgba(196,170,120,0.11),transparent_27%)]">
    <header className="border-b border-slate-200/80 bg-sand-50/90 backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-5 sm:px-8"><Brand /><LanguageMenu lang={lang} setLang={setLang} /></div>
    </header>

    <main className="mx-auto grid w-full max-w-6xl flex-1 items-start gap-10 px-5 py-8 sm:px-8 sm:py-10 lg:grid-cols-[0.82fr_1.18fr] lg:gap-16 lg:py-12">
      <section className="lg:sticky lg:top-10 lg:self-start">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-forest-100 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.13em] text-forest-800"><span className="h-1.5 w-1.5 rounded-full bg-forest-600" />{t.eyebrow}</div>
        <h1 className="max-w-xl text-4xl font-bold leading-[1.08] tracking-[-0.045em] text-forest-950 sm:text-5xl lg:text-[3.5rem]">{t.title}</h1>
        <p className="mt-5 max-w-lg text-base leading-7 text-slate-600 sm:text-lg">{t.intro}</p>
        <div className="mt-9 hidden items-center gap-3 text-sm text-slate-500 lg:flex"><span className="grid h-9 w-9 place-items-center rounded-full border bg-white text-forest-700"><ShieldCheck size={18} /></span>{t.privacy}</div>
      </section>

      <section className="self-start rounded-3xl border border-white/80 bg-white/95 p-5 shadow-soft sm:p-8 lg:p-9">
        {submitted ? <div className="flex min-h-[470px] flex-col items-center justify-center py-12 text-center">
          <span className="grid h-20 w-20 place-items-center rounded-full bg-forest-100 text-forest-700"><CircleCheck size={40} strokeWidth={1.8} /></span>
          <h2 className="mt-7 text-3xl font-bold tracking-[-0.035em] text-forest-950">{t.successTitle}</h2>
          <p className="mt-3 max-w-md leading-7 text-slate-600">{t.successBody}</p>
          <div className="mt-6 rounded-xl bg-sand-100 px-5 py-3 text-sm text-slate-600"><span className="font-medium">{t.ref}:</span> <strong className="ms-1 tracking-wide text-forest-800">{reference}</strong></div>
          <button type="button" onClick={() => { setForm(emptyForm); setStep(1); setSubmitted(false); setErrors({}) }} className="mt-8 text-sm font-semibold text-forest-700 underline decoration-forest-200 underline-offset-4 hover:text-forest-900">{t.newApplication}</button>
        </div> : <form onSubmit={submit} noValidate>
          <Progress step={step} t={t} />
          {step === 1 ? <div>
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
            <div className="mt-6"><Field label={t.role} required error={errors.role}><div className="relative"><select value={form.role} disabled={!form.area} onChange={(e) => update('role', e.target.value)} className="field-input appearance-none pe-11 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"><option value="">{t.rolePlaceholder}</option>{availableRoles.map((role) => <option key={role}>{role}</option>)}</select><ChevronDown size={17} className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-slate-400" /></div></Field></div>
            <div className="mt-6 rounded-2xl bg-sand-100 p-4 sm:p-5"><div className="flex items-center gap-2 text-sm font-bold text-forest-900"><ShieldCheck size={17} />{t.requirements}</div><ul className="mt-3 space-y-2 text-xs leading-5 text-slate-600"><li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-forest-600" />{t.req1}</li><li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-forest-600" />{t.req2}</li></ul></div>
            <button type="button" onClick={validateStep} className="mt-7 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-forest-800 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-forest-900 focus:outline-none focus:ring-4 focus:ring-forest-100">{t.continue}{rtl ? <ArrowLeft size={17} /> : <ArrowRight size={17} />}</button>
          </div> : <div>
            <div className="mb-7 flex items-start justify-between gap-4"><div><h2 className="text-2xl font-bold tracking-[-0.025em] text-slate-900">{t.step2}</h2><p className="mt-1 text-sm text-slate-500">{t[form.area]} · {form.role}</p></div><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest-50 text-forest-700"><UserRound size={19} /></span></div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={t.name} required error={errors.name}><input className="field-input" value={form.name} onChange={(e) => update('name', e.target.value)} placeholder={t.namePh} autoComplete="name" /></Field>
              <Field label={t.mobile} required error={errors.mobile}><input className="field-input" dir="ltr" value={form.mobile} onChange={(e) => update('mobile', e.target.value)} placeholder={t.mobilePh} inputMode="tel" autoComplete="tel" /></Field>
              <div className="sm:col-span-2"><Field label={t.email} required error={errors.email}><div className="relative"><Mail size={17} className="absolute start-4 top-1/2 -translate-y-1/2 text-slate-400" /><input className="field-input ps-11" dir="ltr" value={form.email} onChange={(e) => update('email', e.target.value)} placeholder={t.emailPh} inputMode="email" autoComplete="email" /></div></Field></div>
              <FileField label={t.cv} value={form.cv} onChange={(v) => update('cv', v)} required error={errors.cv} t={t} accept=".pdf,.doc,.docx" />
              <FileField label={t.iqama} value={form.iqama} onChange={(v) => update('iqama', v)} required error={errors.iqama} t={t} />
              <div className="sm:col-span-2"><FileField label={`${t.licenses} · ${t.optional}`} value={form.licenses} onChange={(v) => update('licenses', v)} error={errors.licenses} t={t} /></div>
            </div>
            <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-xl bg-slate-50 p-4"><input type="checkbox" checked={form.consent} onChange={(e) => update('consent', e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-forest-700" /><span className="text-xs leading-5 text-slate-600">{t.consent}{errors.consent && <span className="mt-1 block font-medium text-red-600">{errors.consent}</span>}</span></label>
            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row"><button type="button" onClick={() => { setStep(1); setErrors({}) }} className="flex h-12 items-center justify-center gap-2 rounded-xl border bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 sm:w-36">{rtl ? <ArrowRight size={17} /> : <ArrowLeft size={17} />}{t.back}</button><button type="submit" className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-forest-800 px-5 text-sm font-bold text-white transition hover:bg-forest-900 focus:outline-none focus:ring-4 focus:ring-forest-100"><Paperclip size={16} />{t.submit}</button></div>
          </div>}
        </form>}
      </section>
    </main>
    <footer className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 border-t px-5 py-7 text-xs text-slate-400 sm:flex-row sm:px-8"><span>© {new Date().getFullYear()} JobPair. All rights reserved.</span><span className="flex items-center gap-1.5"><ShieldCheck size={14} />{t.privacy}</span></footer>
  </div>
}
