import { useMemo } from 'react';
import {
  ArrowLeft,
  Database,
  Sparkles,
} from 'lucide-react';
import {
  Course,
  CourseOffering,
  Department,
  Enrollment,
  EnrollmentStatus,
  GradeObjection,
  ObjectionStatus,
  Professor,
  RegistrationRequest,
  Student,
  TERM_STATUS_LABELS,
  Term,
} from '../../types/university';
import { toPersianDigits } from '../../lib/shamsi';
import { StatCard, StatusText } from '../ui/Primitives';

export function AdminDashboard({
  departments,
  terms,
  courses,
  professors,
  students,
  offerings,
  enrollments,
  requests,
  objections,
  onNavigate,
  onSeedSample,
  seeding,
}: {
  departments: Department[];
  terms: Term[];
  courses: Course[];
  professors: Professor[];
  students: Student[];
  offerings: CourseOffering[];
  enrollments: Enrollment[];
  requests: RegistrationRequest[];
  objections: GradeObjection[];
  onNavigate: (tab: string) => void;
  onSeedSample: () => void;
  seeding: boolean;
}) {
  const isEmpty =
    departments.length === 0 && terms.length === 0 && students.length === 0;

  const activeTerm = useMemo(
    () => terms.find((t) => t.status === 'registration' || t.status === 'active') || terms[0],
    [terms],
  );

  const pendingRequests = requests.filter((r) => r.status === 'pending');
  const pendingObjections = objections.filter((o) => o.status === ObjectionStatus.PENDING);

  const gradeBreakdown = useMemo(() => {
    const counts = {
      passed: 0,
      failed: 0,
      enrolled: 0,
      other: 0,
    };
    for (const e of enrollments) {
      if (e.status === EnrollmentStatus.PASSED) counts.passed += 1;
      else if (e.status === EnrollmentStatus.FAILED) counts.failed += 1;
      else if (e.status === EnrollmentStatus.ENROLLED) counts.enrolled += 1;
      else counts.other += 1;
    }
    const max = Math.max(1, counts.passed, counts.failed, counts.enrolled, counts.other);
    return [
      { key: 'enrolled', label: 'در حال گذراندن', value: counts.enrolled, pct: (counts.enrolled / max) * 100, color: '#2563EB' },
      { key: 'passed', label: 'قبول شده', value: counts.passed, pct: (counts.passed / max) * 100, color: '#16A34A' },
      { key: 'failed', label: 'مردود', value: counts.failed, pct: (counts.failed / max) * 100, color: '#DC2626' },
      { key: 'other', label: 'حذف / ناتمام', value: counts.other, pct: (counts.other / max) * 100, color: '#D97706' },
    ];
  }, [enrollments]);

  const deptDistribution = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of students) {
      map.set(s.departmentName || 'نامشخص', (map.get(s.departmentName || 'نامشخص') || 0) + 1);
    }
    const entries = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    const max = Math.max(1, ...entries.map((e) => e[1]));
    return entries.map(([name, count]) => ({
      name,
      count,
      pct: (count / max) * 100,
    }));
  }, [students]);

  return (
    <div className="space-y-6">
      {isEmpty && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                سامانه آماده راه‌اندازی اولیه است
              </h2>
              <p className="text-sm text-[#64748B] mt-1 leading-relaxed">
                می‌توانید اطلاعات دانشکده‌ها، ترم، دروس، اساتید و دانشجویان را به‌صورت
                دستی ثبت کنید یا با یک کلیک داده‌های نمونه اولیه را بارگذاری نمایید.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSeedSample}
            disabled={seeding}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#1E3A5F] hover:bg-[#152B47] text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            {seeding ? 'در حال بارگذاری...' : 'بارگذاری داده‌های نمونه اولیه'}
          </button>
        </div>
      )}

      {/* Active term summary */}
      {activeTerm && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-lg font-bold text-[#0F172A]">{activeTerm.title}</h2>
              <StatusText
                label={TERM_STATUS_LABELS[activeTerm.status]}
                tone={
                  activeTerm.status === 'registration'
                    ? 'info'
                    : activeTerm.status === 'active'
                      ? 'success'
                      : 'warning'
                }
              />
            </div>
            <p className="text-xs text-[#64748B] mt-1.5 tabular-nums">
              بازه ترم: {toPersianDigits(activeTerm.startDate)} تا{' '}
              {toPersianDigits(activeTerm.endDate)} · بازه انتخاب واحد:{' '}
              {toPersianDigits(activeTerm.regStartDate)} تا{' '}
              {toPersianDigits(activeTerm.regEndDate)} · سقف مجاز:{' '}
              {toPersianDigits(activeTerm.maxUnits)} واحد
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('offerings')}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap"
          >
            مدیریت دروس ارائه‌شده
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Primary KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="دانشجویان ثبت‌نام‌شده"
          value={students.length}
          hint={`${toPersianDigits(pendingRequests.length)} درخواست در انتظار تایید`}
        />
        <StatCard
          label="اعضای هیئت علمی و اساتید"
          value={professors.length}
          hint={`${toPersianDigits(departments.length)} دانشکده فعال`}
        />
        <StatCard
          label="دروس ارائه‌شده"
          value={offerings.length}
          hint={`از ${toPersianDigits(courses.length)} سرفصل درسی`}
        />
        <StatCard
          label="کل رکوردهای انتخاب واحد"
          value={enrollments.length}
          hint={`${toPersianDigits(pendingObjections.length)} اعتراض نمره باز`}
        />
      </div>

      {/* Analytics charts row (pure crisp SVG/bar visuals) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-6">
          <h3 className="text-sm font-semibold text-[#0F172A] mb-1">
            توزیع وضعیت انتخاب واحد و نمرات
          </h3>
          <p className="text-xs text-[#64748B] mb-5">
            آمار لحظه‌ای وضعیت تحصیلی تمام رکوردهای ثبت‌شده
          </p>
          <div className="space-y-4">
            {gradeBreakdown.map((item) => (
              <div key={item.key}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-[#334155]">{item.label}</span>
                  <span className="text-[#0F172A] font-semibold tabular-nums">
                    {toPersianDigits(item.value)} رکورد
                  </span>
                </div>
                <div className="w-full h-2.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-6">
          <h3 className="text-sm font-semibold text-[#0F172A] mb-1">
            توزیع دانشجویان بر اساس دانشکده
          </h3>
          <p className="text-xs text-[#64748B] mb-5">
            تعداد پرونده‌های فعال به تفکیک هر دانشکده
          </p>
          {deptDistribution.length === 0 ? (
            <p className="text-sm text-[#94A3B8] py-8 text-center">
              هنوز دانشجویی ثبت نشده است.
            </p>
          ) : (
            <div className="space-y-4">
              {deptDistribution.map((d) => (
                <div key={d.name}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-[#334155]">{d.name}</span>
                    <span className="text-[#0F172A] font-semibold tabular-nums">
                      {toPersianDigits(d.count)} دانشجو
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1E3A5F] transition-all duration-300"
                      style={{ width: `${d.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Pending Action Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-[#0F172A]">
              درخواست‌های ثبت‌نام جدید ({toPersianDigits(pendingRequests.length)})
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="text-xs font-medium text-[#2563EB] hover:underline whitespace-nowrap"
            >
              مدیریت دانشجویان
            </button>
          </div>
          {pendingRequests.length === 0 ? (
            <p className="text-xs text-[#64748B] py-4">
              درخواست جدیدی در صف انتظار نیست.
            </p>
          ) : (
            <div className="divide-y divide-[#F1F5F9]">
              {pendingRequests.slice(0, 5).map((r) => (
                <div key={r.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#0F172A] truncate">
                      {r.fullName}
                    </div>
                    <div className="text-xs text-[#64748B] truncate">
                      {r.major} · {r.departmentName}
                    </div>
                  </div>
                  <StatusText label="در انتظار تایید" tone="warning" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-[#0F172A]">
              اعتراضات نمرات در انتظار ({toPersianDigits(pendingObjections.length)})
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('registrations')}
              className="text-xs font-medium text-[#2563EB] hover:underline whitespace-nowrap"
            >
              مشاهده و بررسی
            </button>
          </div>
          {pendingObjections.length === 0 ? (
            <p className="text-xs text-[#64748B] py-4">
              اعتراض بازی برای رسیدگی وجود ندارد.
            </p>
          ) : (
            <div className="divide-y divide-[#F1F5F9]">
              {pendingObjections.slice(0, 5).map((o) => (
                <div key={o.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#0F172A] truncate">
                      {o.courseTitle} — {o.studentName}
                    </div>
                    <div className="text-xs text-[#64748B] truncate">
                      استاد: {o.professorName}
                    </div>
                  </div>
                  <StatusText label="نیازمند بررسی" tone="warning" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
