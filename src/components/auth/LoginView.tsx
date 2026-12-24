import { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  GraduationCap,
  LogOut,
  MailCheck,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import {
  DEGREE_LABELS,
  DegreeLevel,
  Department,
  RegistrationRequest,
} from '../../types/university';
import { submitRegistrationRequest } from '../../lib/db';
import { formatShamsiToday, toPersianDigits } from '../../lib/shamsi';
import { FilterTabs, useToast } from '../ui/Primitives';

const CAMPUS_HERO_SRC =
  '/src/assets/images/university_campus_hero_1798141046143.jpg';

type AuthMode = 'signin' | 'signup' | 'reset';

export function LoginView({
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onPasswordReset,
  signingIn,
  error,
  notice,
  onClearMessages,
}: {
  onGoogleSignIn: () => void;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (name: string, email: string, password: string) => Promise<void>;
  onPasswordReset: (email: string) => Promise<void>;
  signingIn: boolean;
  error: string | null;
  notice: string | null;
  onClearMessages: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setLocalError(null);
    onClearMessages();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearMessages();

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setLocalError('لطفاً یک نشانی ایمیل معتبر وارد کنید.');
      return;
    }

    if (mode === 'reset') {
      await onPasswordReset(cleanEmail);
      return;
    }

    if (password.length < 6) {
      setLocalError('رمز عبور باید حداقل ۶ کاراکتر باشد.');
      return;
    }

    if (mode === 'signup') {
      if (fullName.trim().length < 2) {
        setLocalError('لطفاً نام و نام خانوادگی خود را کامل وارد کنید.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('رمز عبور و تکرار آن یکسان نیستند.');
        return;
      }
      await onEmailSignUp(fullName.trim(), cleanEmail, password);
      return;
    }

    await onEmailSignIn(cleanEmail, password);
  };

  const displayError = localError || error;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row items-stretch">
      {/* Right column: Sign-in form (RTL primary) */}
      <div className="w-full lg:w-[46%] flex flex-col justify-between px-6 py-8 lg:px-14 lg:py-10 bg-white border-l border-[#E2E8F0]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#1E3A5F] text-white flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <span className="text-lg font-bold text-[#0F172A] whitespace-nowrap">
            آکادمیا
          </span>
        </div>

        <div className="max-w-md w-full mx-auto py-8">
          <p className="text-xs font-medium text-[#64748B] mb-2">
            {formatShamsiToday()}
          </p>
          <h1 className="text-2xl lg:text-3xl font-bold text-[#0F172A] leading-tight mb-2">
            سامانه جامع مدیریت آموزش دانشگاه
          </h1>
          <p className="text-sm text-[#64748B] leading-relaxed mb-6">
            {mode === 'signin'
              ? 'با ایمیل و رمز عبور یا حساب گوگل وارد پنل اختصاصی خود شوید.'
              : mode === 'signup'
                ? 'حساب کاربری جدید بسازید؛ پس از تایید ایمیل می‌توانید درخواست ثبت‌نام ارسال کنید.'
                : 'ایمیل حساب کاربری خود را وارد کنید تا لینک بازیابی رمز عبور ارسال شود.'}
          </p>

          {mode !== 'reset' && (
            <div className="mb-5">
              <FilterTabs
                active={mode}
                onChange={(k) => switchMode(k)}
                items={[
                  { key: 'signin', label: 'ورود به سامانه' },
                  { key: 'signup', label: 'ثبت‌نام حساب جدید' },
                ]}
              />
            </div>
          )}

          {displayError && (
            <div className="mb-4 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C] leading-relaxed">
              {displayError}
            </div>
          )}

          {notice && (
            <div className="mb-4 p-3.5 rounded-lg bg-green-50 border border-green-200 text-xs text-[#15803D] leading-relaxed">
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">
                  نام و نام خانوادگی
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: سارا محمدی"
                  className="w-full h-11 px-3.5 bg-white border border-[#E2E8F0] rounded-lg text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">
                نشانی ایمیل
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full h-11 px-3.5 bg-white border border-[#E2E8F0] rounded-lg text-sm text-[#0F172A] font-code focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#475569]">
                    رمز عبور
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-xs font-medium text-[#2563EB] hover:underline whitespace-nowrap"
                    >
                      فراموشی رمز عبور؟
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="حداقل ۶ کاراکتر"
                    className="w-full h-11 pr-3.5 pl-10 bg-white border border-[#E2E8F0] rounded-lg text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                    aria-label={showPassword ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">
                  تکرار رمز عبور
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="تکرار مجدد رمز عبور"
                  className="w-full h-11 px-3.5 bg-white border border-[#E2E8F0] rounded-lg text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={signingIn}
              className="w-full h-11 bg-[#1E3A5F] hover:bg-[#152B47] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60"
            >
              {signingIn
                ? 'لطفاً شکیبا باشید...'
                : mode === 'signin'
                  ? 'ورود با ایمیل و رمز عبور'
                  : mode === 'signup'
                    ? 'ایجاد حساب و ارسال ایمیل تایید'
                    : 'ارسال لینک بازیابی رمز عبور'}
            </button>

            {mode === 'reset' && (
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="w-full py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A]"
              >
                بازگشت به فرم ورود
              </button>
            )}
          </form>

          {mode !== 'reset' && (
            <>
              <div className="my-5 flex items-center gap-3 text-xs text-[#94A3B8]">
                <span className="h-px flex-1 bg-[#E2E8F0]" />
                <span>یا</span>
                <span className="h-px flex-1 bg-[#E2E8F0]" />
              </div>

              <button
                type="button"
                onClick={onGoogleSignIn}
                disabled={signingIn}
                className="w-full h-11 bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] text-sm font-medium rounded-lg flex items-center justify-center gap-3 transition-colors disabled:opacity-60"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M21.35 11.1h-9.18v2.73h5.25c-.23 1.24-.92 2.29-1.96 2.99v2.48h3.17c1.86-1.71 2.93-4.23 2.93-7.2 0-.69-.06-1.35-.21-2z"
                  />
                  <path
                    fill="#34A853"
                    d="M12.17 21c2.65 0 4.88-.88 6.51-2.38l-3.17-2.48c-.88.59-2 .94-3.34.94-2.57 0-4.74-1.74-5.52-4.08H3.38v2.56C5 18.78 8.33 21 12.17 21z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M6.65 13a5.4 5.4 0 0 1 0-3.44V7H3.38a8.99 8.99 0 0 0 0 8.56L6.65 13z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12.17 6.92c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.04 3.97 14.82 3 12.17 3 8.33 3 5 5.22 3.38 8.44l3.27 2.56c.78-2.34 2.95-4.08 5.52-4.08z"
                  />
                </svg>
                ورود با حساب گوگل
              </button>
            </>
          )}
        </div>

        <p className="text-xs text-[#94A3B8]">
          دانشگاه آکادمیا · سامانه یکپارچه امور آموزشی و تحصیلی
        </p>
      </div>

      {/* Left column: Architectural campus visual */}
      <div className="hidden lg:block relative flex-1 bg-[#1E3A5F] overflow-hidden">
        {!imgFailed ? (
          <img
            src={CAMPUS_HERO_SRC}
            alt="محوطه مدرن دانشکده و کتابخانه دانشگاه"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#1E3A5F] via-[#2B4F7C] to-[#0F172A] flex items-center justify-center">
            <Building2 className="w-24 h-24 text-white/25" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/25 to-transparent flex flex-col justify-end p-12 text-white">
          <p className="text-xs text-white/80 mb-2">
            تقویم آموزشی نیم‌سال اول ۱۴۰۵-۱۴۰۶
          </p>
          <h2 className="text-2xl font-bold leading-snug max-w-lg">
            ساختار شفاف برای انتخاب واحد هوشمند، برنامه هفتگی و سوابق دقیق تحصیلی
          </h2>
          <p className="text-sm text-white/80 mt-3 max-w-lg leading-relaxed">
            بررسی خودکار پیش‌نیازها، ظرفیت کلاس‌ها، تداخل زمانی و محاسبه لحظه‌ای
            معدل ترم و کل در بستر پایگاه داده ابری.
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------- Email Verification Gate for Password Sign-Ups ----------

export function EmailVerificationView({
  email,
  onCheckVerified,
  onResend,
  onSignOut,
  checking,
  resending,
  error,
  notice,
}: {
  email: string;
  onCheckVerified: () => Promise<void>;
  onResend: () => Promise<void>;
  onSignOut: () => void;
  checking: boolean;
  resending: boolean;
  error: string | null;
  notice: string | null;
}) {
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const handleResendClick = async () => {
    if (cooldown > 0 || resending) return;
    await onResend();
    setCooldown(60);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-[#E2E8F0] rounded-xl p-8 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
          <MailCheck className="w-7 h-7" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-[#0F172A]">
            تایید نشانی ایمیل
          </h1>
          <p className="text-xs text-[#64748B] font-code mt-1.5">{email}</p>
        </div>
        <p className="text-sm text-[#64748B] leading-relaxed">
          برای محافظت از پرونده‌های آموزشی، یک لینک تایید به ایمیل شما ارسال شده
          است. لطفاً صندوق ورودی (یا پوشه Spam) خود را بررسی کرده و پس از کلیک روی
          لینک، دکمه زیر را بزنید.
        </p>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
            {error}
          </div>
        )}
        {notice && (
          <div className="p-3 rounded-lg bg-green-50 border border-green-200 text-xs text-[#15803D]">
            {notice}
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={onCheckVerified}
            disabled={checking}
            className="w-full h-11 bg-[#1E3A5F] hover:bg-[#152B47] text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'در حال بررسی وضعیت...' : 'تایید کردم، ورود به سامانه'}
          </button>

          <button
            type="button"
            onClick={handleResendClick}
            disabled={resending || cooldown > 0}
            className="w-full h-10 bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] text-xs font-medium rounded-lg transition-colors disabled:opacity-50"
          >
            {cooldown > 0
              ? `ارسال مجدد ایمیل (${toPersianDigits(cooldown)} ثانیه)`
              : resending
                ? 'در حال ارسال مجدد...'
                : 'ارسال مجدد ایمیل تایید'}
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="w-full py-2 text-xs text-[#64748B] hover:text-[#DC2626] inline-flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            خروج و تغییر حساب کاربری
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- Pending Registration View for Unmatched Users ----------

export function PendingRegistrationView({
  uid,
  email,
  displayName,
  departments,
  existingRequest,
  onSubmitted,
  onSignOut,
}: {
  uid: string;
  email: string;
  displayName: string;
  departments: Department[];
  existingRequest: RegistrationRequest | null;
  onSubmitted: (req: RegistrationRequest) => void;
  onSignOut: () => void;
}) {
  const { showToast } = useToast();
  const [fullName, setFullName] = useState(displayName || '');
  const [nationalId, setNationalId] = useState('');
  const [phone, setPhone] = useState('');
  const [departmentId, setDepartmentId] = useState(departments[0]?.id || '');
  const [major, setMajor] = useState('');
  const [degree, setDegree] = useState<DegreeLevel>(DegreeLevel.BACHELOR);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || nationalId.trim().length < 8 || !major.trim()) {
      showToast('لطفاً نام، کد ملی معتبر و رشته تحصیلی را کامل وارد کنید.', 'error');
      return;
    }
    const dept = departments.find((d) => d.id === departmentId);
    setSubmitting(true);
    try {
      const id = await submitRegistrationRequest({
        requesterUid: uid,
        email,
        fullName: fullName.trim(),
        nationalId: nationalId.trim(),
        phone: phone.trim(),
        departmentId: dept?.id || 'general',
        departmentName: dept?.name || 'عمومی / نامشخص',
        major: major.trim(),
        degree,
      });
      showToast('درخواست ثبت‌نام شما با موفقیت ثبت شد.');
      onSubmitted({
        id,
        requesterUid: uid,
        email,
        fullName: fullName.trim(),
        nationalId: nationalId.trim(),
        phone: phone.trim(),
        departmentId: dept?.id || 'general',
        departmentName: dept?.name || 'عمومی / نامشخص',
        major: major.trim(),
        degree,
        status: 'pending',
        adminNote: '',
      });
    } catch {
      showToast('خطا در ارسال درخواست ثبت‌نام. دوباره تلاش کنید.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6">
      <div className="max-w-xl w-full bg-white border border-[#E2E8F0] rounded-xl p-8">
        <div className="flex items-center justify-between gap-4 pb-5 mb-6 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#1E3A5F] text-white flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-[#0F172A]">
                تکمیل درخواست ثبت‌نام دانشجو
              </h1>
              <p className="text-xs text-[#64748B] font-code">{email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#64748B] hover:text-[#DC2626] border border-[#E2E8F0] rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            خروج
          </button>
        </div>

        {existingRequest ? (
          <div className="py-6 text-center space-y-4">
            {existingRequest.status === 'pending' && (
              <>
                <div className="w-12 h-12 mx-auto rounded-full bg-amber-50 text-[#D97706] flex items-center justify-center">
                  <Clock className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-semibold text-[#0F172A]">
                  درخواست شما در انتظار تایید مدیریت آموزش است
                </h2>
                <p className="text-sm text-[#64748B] max-w-md mx-auto leading-relaxed">
                  درخواست ثبت‌نام <strong>{existingRequest.fullName}</strong> در رشته{' '}
                  <strong>{existingRequest.major}</strong> ثبت شده است. پس از تایید
                  کارشناس آموزش و صدور شماره دانشجویی، با همین ایمیل به پنل دانشجو
                  دسترسی خواهید داشت.
                </p>
              </>
            )}
            {existingRequest.status === 'rejected' && (
              <>
                <div className="w-12 h-12 mx-auto rounded-full bg-red-50 text-[#DC2626] flex items-center justify-center">
                  <XCircle className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-semibold text-[#0F172A]">
                  درخواست ثبت‌نام رد شده است
                </h2>
                <p className="text-sm text-[#64748B] max-w-md mx-auto">
                  توضیح آموزش: {existingRequest.adminNote || 'لطفاً با واحد آموزش تماس بگیرید.'}
                </p>
              </>
            )}
            {existingRequest.status === 'approved' && (
              <>
                <div className="w-12 h-12 mx-auto rounded-full bg-green-50 text-[#16A34A] flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-semibold text-[#0F172A]">
                  پرونده شما تایید شده است
                </h2>
                <p className="text-sm text-[#64748B]">
                  {existingRequest.adminNote}. برای ورود به پنل دانشجو صفحه را بازخوانی کنید.
                </p>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="px-5 py-2.5 bg-[#1E3A5F] text-white text-sm font-medium rounded-lg hover:bg-[#152B47]"
                >
                  ورود به پنل دانشجو
                </button>
              </>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-sm text-[#64748B] leading-relaxed">
              ایمیل شما هنوز در لیست اساتید یا دانشجویان دانشگاه ثبت نشده است.
              اگر دانشجوی جدید هستید، فرم زیر را تکمیل کنید تا پس از تایید مدیر
              آموزش پنل شما فعال گردد.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">
                  نام و نام خانوادگی
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">
                  کد ملی
                </label>
                <input
                  type="text"
                  required
                  value={nationalId}
                  onChange={(e) => setNationalId(e.target.value)}
                  placeholder="مثال: 0012345678"
                  className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">
                  شماره تماس
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0912..."
                  className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">
                  مقطع تحصیلی
                </label>
                <select
                  value={degree}
                  onChange={(e) => setDegree(e.target.value as DegreeLevel)}
                  className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm bg-white focus:outline-none focus:border-[#2563EB]"
                >
                  {Object.values(DegreeLevel).map((d) => (
                    <option key={d} value={d}>
                      {DEGREE_LABELS[d]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">
                  دانشکده
                </label>
                <select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm bg-white focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="">انتخاب دانشکده</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">
                  رشته تحصیلی
                </label>
                <input
                  type="text"
                  required
                  value={major}
                  onChange={(e) => setMajor(e.target.value)}
                  placeholder="مثال: مهندسی نرم‌افزار"
                  className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>
            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 bg-[#1E3A5F] hover:bg-[#152B47] text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-60"
              >
                {submitting ? 'در حال ثبت درخواست...' : 'ارسال درخواست ثبت‌نام'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
