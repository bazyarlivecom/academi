import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookPlus,
  CheckCircle2,
  Minus,
  Plus,
} from 'lucide-react';
import {
  CourseOffering,
  Department,
  Enrollment,
  EnrollmentStatus,
  Student,
  TERM_STATUS_LABELS,
  Term,
  TermStatus,
} from '../../types/university';
import { dropStudentEnrollment, enrollStudentInOffering } from '../../lib/db';
import {
  computeWeightedGpa,
  formatOfferingSchedule,
  getAllowedMaxUnits,
  hasScheduleConflict,
  toPersianDigits,
} from '../../lib/shamsi';
import {
  EmptyState,
  SearchInput,
  StatusText,
  useToast,
} from '../ui/Primitives';

export function StudentRegistration({
  student,
  terms,
  departments,
  offerings,
  enrollments,
  isAdminPreview,
  onReload,
}: {
  student: Student;
  terms: Term[];
  departments: Department[];
  offerings: CourseOffering[];
  enrollments: Enrollment[];
  isAdminPreview?: boolean;
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [selectedTermId, setSelectedTermId] = useState(
    terms.find((t) => t.status === TermStatus.REGISTRATION)?.id || terms[0]?.id || '',
  );
  const [deptFilter, setDeptFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const activeTerm = terms.find((t) => t.id === selectedTermId) || terms[0];
  const isRegOpen = activeTerm?.status === TermStatus.REGISTRATION;

  const passedCodes = useMemo(
    () =>
      new Set(
        enrollments
          .filter((e) => e.status === EnrollmentStatus.PASSED)
          .map((e) => e.courseCode.toUpperCase()),
      ),
    [enrollments],
  );

  const overallGpa = useMemo(
    () => computeWeightedGpa(enrollments.filter((e) => e.termId !== activeTerm?.id)).gpa,
    [enrollments, activeTerm],
  );

  const maxAllowedUnits = activeTerm
    ? getAllowedMaxUnits(activeTerm.maxUnits, overallGpa, student.maxUnitsOverride)
    : 20;

  const termEnrollments = useMemo(
    () =>
      activeTerm
        ? enrollments.filter(
            (e) =>
              e.termId === activeTerm.id &&
              e.status !== EnrollmentStatus.WITHDRAWN,
          )
        : [],
    [enrollments, activeTerm],
  );

  const currentUnits = termEnrollments.reduce((s, e) => s + e.totalUnits, 0);
  const unitPct = Math.min(100, Math.round((currentUnits / Math.max(1, maxAllowedUnits)) * 100));

  const termOfferings = useMemo(() => {
    if (!activeTerm) return [];
    return offerings.filter((o) => {
      if (o.termId !== activeTerm.id) return false;
      if (deptFilter !== 'all' && o.departmentId !== deptFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        o.courseTitle.toLowerCase().includes(q) ||
        o.courseCode.toLowerCase().includes(q) ||
        o.professorName.toLowerCase().includes(q)
      );
    });
  }, [offerings, activeTerm, deptFilter, search]);

  const checkEligibility = (o: CourseOffering) => {
    const existing = termEnrollments.find((e) => e.offeringId === o.id);
    if (existing) return { state: 'enrolled' as const, existing };
    if (passedCodes.has(o.courseCode.toUpperCase())) {
      return { state: 'blocked' as const, reason: 'قبلاً گذرانده شده' };
    }
    const missingPrereqs = o.prerequisiteCodes.filter(
      (code) => !passedCodes.has(code.toUpperCase()),
    );
    if (missingPrereqs.length > 0) {
      return {
        state: 'blocked' as const,
        reason: `پیش‌نیاز گذرانده نشده: ${missingPrereqs.join(', ')}`,
      };
    }
    const conflict = termEnrollments.find((en) => {
      const other = offerings.find((x) => x.id === en.offeringId);
      return other && hasScheduleConflict(other, o);
    });
    if (conflict) {
      return {
        state: 'blocked' as const,
        reason: `تداخل زمانی با «${conflict.courseTitle}»`,
      };
    }
    if (o.enrolledCount >= o.capacity) {
      return { state: 'blocked' as const, reason: 'ظرفیت تکمیل است' };
    }
    if (currentUnits + o.totalUnits > maxAllowedUnits) {
      return {
        state: 'blocked' as const,
        reason: `عبور از سقف مجاز (${toPersianDigits(maxAllowedUnits)} واحد)`,
      };
    }
    return { state: 'eligible' as const };
  };

  const handleEnroll = async (o: CourseOffering) => {
    if (!isRegOpen && !isAdminPreview) {
      showToast('بازه انتخاب واحد این ترم فعال نیست.', 'error');
      return;
    }
    setBusyId(o.id);
    try {
      await enrollStudentInOffering(student, o);
      showToast(`درس «${o.courseTitle}» با موفقیت اخذ شد.`);
      await onReload();
    } catch {
      showToast('امکان اخذ این درس وجود ندارد (پنجره انتخاب واحد یا ظرفیت را بررسی کنید).', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDrop = async (e: Enrollment) => {
    const off = offerings.find((x) => x.id === e.offeringId);
    setBusyId(e.id);
    try {
      await dropStudentEnrollment(e, off?.enrolledCount || 1);
      showToast(`درس «${e.courseTitle}» از انتخاب واحد شما حذف شد.`);
      await onReload();
    } catch {
      showToast('خطا در حذف درس.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (!activeTerm) {
    return (
      <EmptyState
        icon={<BookPlus className="w-6 h-6" />}
        title="ترم فعالی برای انتخاب واحد وجود ندارد"
        description="زمانی که مدیریت آموزش ترم جدید را باز کند، دروس ارائه‌شده در این بخش قابل انتخاب خواهند بود."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Unit Meter & Term Selector */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            <select
              value={activeTerm.id}
              onChange={(e) => setSelectedTermId(e.target.value)}
              className="h-10 px-3 bg-white border border-[#E2E8F0] rounded-lg text-sm font-medium"
            >
              {terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
            <StatusText
              label={TERM_STATUS_LABELS[activeTerm.status]}
              tone={isRegOpen ? 'info' : 'warning'}
            />
          </div>

          <div className="text-sm tabular-nums text-[#0F172A]">
            مجموع واحد انتخاب‌شده:{' '}
            <strong className="text-lg text-[#1E3A5F]">
              {toPersianDigits(currentUnits)}
            </strong>{' '}
            <span className="text-[#64748B]">
              از {toPersianDigits(maxAllowedUnits)} واحد مجاز (کف:{' '}
              {toPersianDigits(activeTerm.minUnits)})
            </span>
          </div>
        </div>

        <div className="w-full h-2.5 bg-[#F1F5F9] rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${unitPct}%`,
              backgroundColor:
                currentUnits < activeTerm.minUnits ? '#D97706' : '#16A34A',
            }}
          />
        </div>

        {!isRegOpen && (
          <div className="flex items-center gap-2 text-xs text-[#92400E] bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              انتخاب واحد این ترم در حال حاضر بسته است (فقط مشاهده).
            </span>
          </div>
        )}
      </div>

      {/* My Enrolled Cart Summary */}
      {termEnrollments.length > 0 && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
            <span className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
              دروس اخذشده در این ترم ({toPersianDigits(termEnrollments.length)} درس)
            </span>
          </div>
          <div className="divide-y divide-[#F1F5F9]">
            {termEnrollments.map((e) => {
              const off = offerings.find((o) => o.id === e.offeringId);
              return (
                <div
                  key={e.id}
                  className="px-5 py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="text-sm">
                    <span className="font-medium text-[#0F172A]">{e.courseTitle}</span>
                    <span className="text-xs text-[#64748B] mr-2 tabular-nums">
                      ({e.courseCode} · {toPersianDigits(e.totalUnits)} واحد · {e.professorName})
                    </span>
                    {off && (
                      <div className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                        {formatOfferingSchedule(off)} · {off.classroom}
                      </div>
                    )}
                  </div>
                  {(isRegOpen || isAdminPreview) && !e.isLocked && (
                    <button
                      type="button"
                      onClick={() => handleDrop(e)}
                      disabled={busyId === e.id}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#DC2626] border border-red-200 rounded-md hover:bg-red-50"
                    >
                      <Minus className="w-3.5 h-3.5" />
                      حذف درس
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Available Courses Filter + Table */}
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="جستجو با عنوان درس، کد یا نام استاد..."
        />
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="h-10 px-3 bg-white border border-[#E2E8F0] rounded-lg text-sm"
        >
          <option value="all">همه دانشکده‌ها</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      {termOfferings.length === 0 ? (
        <EmptyState
          icon={<BookPlus className="w-6 h-6" />}
          title="درسی مطابق فیلتر یافت نشد"
          description="عبارت جستجو یا دانشکده را تغییر دهید."
        />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                <th className="px-5 py-3 text-right">کد / درس</th>
                <th className="px-4 py-3 text-right">استاد</th>
                <th className="px-4 py-3 text-right">زمان و کلاس</th>
                <th className="px-3 py-3 text-center">ظرفیت</th>
                <th className="px-4 py-3 text-right">وضعیت مجاز بودن</th>
                <th className="px-4 py-3 text-left">اقدام</th>
              </tr>
            </thead>
            <tbody>
              {termOfferings.map((o) => {
                const check = checkEligibility(o);
                return (
                  <tr
                    key={o.id}
                    className="border-b border-[#F1F5F9] last:border-b-0 hover:bg-[#F8FAFC]"
                  >
                    <td className="px-5 py-3">
                      <div className="font-medium text-[#0F172A]">
                        {o.courseTitle}{' '}
                        <span className="text-xs font-normal text-[#64748B] tabular-nums">
                          ({toPersianDigits(o.totalUnits)} واحد)
                        </span>
                      </div>
                      <div className="text-xs text-[#64748B] font-code">
                        {o.courseCode}-{o.groupNumber}
                        {o.prerequisiteCodes.length > 0
                          ? ` · پیش‌نیاز: ${o.prerequisiteCodes.join(', ')}`
                          : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#475569]">{o.professorName}</td>
                    <td className="px-4 py-3 text-xs text-[#475569] tabular-nums">
                      <div>{formatOfferingSchedule(o)}</div>
                      <div className="text-[#64748B]">
                        {o.classroom}
                        {o.examDate ? ` · امتحان: ${toPersianDigits(o.examDate)}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums text-xs">
                      <span
                        className={
                          o.enrolledCount >= o.capacity
                            ? 'text-[#DC2626] font-semibold'
                            : 'text-[#0F172A]'
                        }
                      >
                        {toPersianDigits(o.enrolledCount)} / {toPersianDigits(o.capacity)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {check.state === 'enrolled' ? (
                        <StatusText label="اخذ شده" tone="success" />
                      ) : check.state === 'blocked' ? (
                        <StatusText label={check.reason} tone="danger" />
                      ) : (
                        <StatusText label="قابل اخذ" tone="info" />
                      )}
                    </td>
                    <td className="px-4 py-3 text-left">
                      {check.state === 'enrolled' && check.existing ? (
                        <button
                          type="button"
                          onClick={() => handleDrop(check.existing)}
                          disabled={(!isRegOpen && !isAdminPreview) || busyId === check.existing.id}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#DC2626] border border-red-200 rounded-md hover:bg-red-50 disabled:opacity-40"
                        >
                          <Minus className="w-3.5 h-3.5" />
                          حذف
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleEnroll(o)}
                          disabled={
                            check.state !== 'eligible' ||
                            (!isRegOpen && !isAdminPreview) ||
                            busyId === o.id
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#1E3A5F] text-white rounded-md hover:bg-[#152B47] disabled:opacity-40"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {busyId === o.id ? '...' : 'اخذ'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
