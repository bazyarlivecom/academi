import { useMemo, useState } from 'react';
import { FileText, MessageSquareWarning, Printer } from 'lucide-react';
import {
  DEGREE_LABELS,
  ENROLLMENT_STATUS_LABELS,
  Enrollment,
  EnrollmentStatus,
  STUDENT_STATUS_LABELS,
  Student,
  Term,
} from '../../types/university';
import {
  computeWeightedGpa,
  formatGpa,
  formatScore,
  formatShamsiToday,
  toPersianDigits,
} from '../../lib/shamsi';
import { EmptyState, FilterTabs, StatCard, StatusText } from '../ui/Primitives';

function statusTone(status: EnrollmentStatus) {
  switch (status) {
    case EnrollmentStatus.PASSED:
      return 'success' as const;
    case EnrollmentStatus.FAILED:
      return 'danger' as const;
    case EnrollmentStatus.WITHDRAWN:
    case EnrollmentStatus.INCOMPLETE:
      return 'warning' as const;
    default:
      return 'info' as const;
  }
}

export function TranscriptView({
  student,
  enrollments,
  terms,
  onObjectionClick,
  objectionEnrollmentIds,
}: {
  student: Student;
  enrollments: Enrollment[];
  terms: Term[];
  onObjectionClick?: (enrollment: Enrollment) => void;
  objectionEnrollmentIds?: Set<string>;
}) {
  const [selectedTermId, setSelectedTermId] = useState<string>('all');

  const termGroups = useMemo(() => {
    const map = new Map<string, { termId: string; termTitle: string; code: string; items: Enrollment[] }>();
    for (const e of enrollments) {
      if (!map.has(e.termId)) {
        const termMeta = terms.find((t) => t.id === e.termId);
        map.set(e.termId, {
          termId: e.termId,
          termTitle: e.termTitle || termMeta?.title || 'ترم نامشخص',
          code: termMeta?.code || e.termId,
          items: [],
        });
      }
      map.get(e.termId)!.items.push(e);
    }
    return Array.from(map.values()).sort((a, b) => b.code.localeCompare(a.code));
  }, [enrollments, terms]);

  const overall = useMemo(() => computeWeightedGpa(enrollments), [enrollments]);
  const visibleGroups =
    selectedTermId === 'all'
      ? termGroups
      : termGroups.filter((g) => g.termId === selectedTermId);

  if (enrollments.length === 0) {
    return (
      <EmptyState
        icon={<FileText className="w-6 h-6" />}
        title="سابقه تحصیلی ثبت نشده است"
        description="پس از انجام انتخاب واحد و ثبت نمرات توسط اساتید، کارنامه ترم و کل در این بخش محاسبه و نمایش داده می‌شود."
      />
    );
  }

  return (
    <div className="space-y-6 print-full">
      {/* Header visible on print + compact toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-3 no-print">
        <FilterTabs
          active={selectedTermId}
          onChange={setSelectedTermId}
          items={[
            { key: 'all', label: 'کارنامه کل', count: enrollments.length },
            ...termGroups.map((g) => ({
              key: g.termId,
              label: g.termTitle,
              count: g.items.length,
            })),
          ]}
        />
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#E2E8F0] rounded-lg text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC] transition-colors whitespace-nowrap"
        >
          <Printer className="w-4 h-4" />
          چاپ کارنامه رسمی
        </button>
      </div>

      {/* Print-only official header */}
      <div className="hidden print:block border-b-2 border-[#1E3A5F] pb-4 mb-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-[#1E3A5F]">
              کارنامه تحصیلی — سامانه جامع آموزش دانشگاه آکادمیا
            </h1>
            <p className="text-xs text-[#64748B] mt-1">
              تاریخ صدور: {formatShamsiToday()}
            </p>
          </div>
          <div className="text-left text-xs text-[#475569] tabular-nums">
            شماره دانشجویی: <strong className="font-code">{student.studentCode}</strong>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4 mt-4 text-xs text-[#0F172A]">
          <div>نام و نام خانوادگی: <strong>{student.fullName}</strong></div>
          <div>رشته / دانشکده: <strong>{student.major} · {student.departmentName}</strong></div>
          <div>مقطع / وضعیت: <strong>{DEGREE_LABELS[student.degree]} · {STUDENT_STATUS_LABELS[student.status]}</strong></div>
        </div>
      </div>

      {/* Cumulative KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="معدل کل"
          value={formatGpa(overall.gpa)}
          hint="میانگین وزنی تمام دروس نمره‌دار"
        />
        <StatCard
          label="واحدهای گذرانده"
          value={overall.earnedUnits}
          hint={`از ${toPersianDigits(overall.attemptedUnits)} واحد اخذشده`}
        />
        <StatCard
          label="وضعیت علمی کل"
          value={overall.standing}
          hint={
            overall.standing === 'ممتاز'
              ? 'مجاز به اخذ تا ۲۴ واحد'
              : overall.standing === 'مشروط'
                ? 'محدودیت سقف ۱۴ واحد'
                : 'سقف استاندارد ۲۰ واحد'
          }
        />
        <StatCard
          label="شماره دانشجویی"
          value={toPersianDigits(student.studentCode)}
          hint={`${student.major} · ورودی ${toPersianDigits(student.entryYear)}`}
        />
      </div>

      {/* Term-by-term grade tables */}
      <div className="space-y-6">
        {visibleGroups.map((group) => {
          const stats = computeWeightedGpa(group.items);
          return (
            <section
              key={group.termId}
              className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden"
            >
              <div className="flex items-center justify-between flex-wrap gap-2 px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    {group.termTitle}
                  </h3>
                  <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                    واحد اخذشده: {toPersianDigits(stats.attemptedUnits)} · گذرانده:{' '}
                    {toPersianDigits(stats.earnedUnits)} · وضعیت ترم: {stats.standing}
                  </p>
                </div>
                <div className="text-left">
                  <span className="text-xs text-[#64748B] block">معدل ترم</span>
                  <span className="text-lg font-bold text-[#1E3A5F] tabular-nums">
                    {formatGpa(stats.gpa)}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                      <th className="px-5 py-3 text-right">کد درس</th>
                      <th className="px-4 py-3 text-right">عنوان درس</th>
                      <th className="px-3 py-3 text-center">واحد</th>
                      <th className="px-4 py-3 text-right">استاد</th>
                      <th className="px-3 py-3 text-center">میان‌ترم</th>
                      <th className="px-3 py-3 text-center">پروژه</th>
                      <th className="px-3 py-3 text-center">پایان‌ترم</th>
                      <th className="px-3 py-3 text-center">نمره نهایی</th>
                      <th className="px-4 py-3 text-right">وضعیت</th>
                      {onObjectionClick && (
                        <th className="px-4 py-3 text-left no-print">عملیات</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {group.items.map((item) => {
                      const hasObjection = objectionEnrollmentIds?.has(item.id);
                      const canObject =
                        onObjectionClick &&
                        item.finalScore >= 0 &&
                        !hasObjection;
                      return (
                        <tr
                          key={item.id}
                          className="border-b border-[#F1F5F9] last:border-b-0 hover:bg-[#F8FAFC] transition-colors"
                        >
                          <td className="px-5 py-3 font-code text-xs text-[#475569]">
                            {item.courseCode}
                          </td>
                          <td className="px-4 py-3 font-medium text-[#0F172A]">
                            {item.courseTitle}
                          </td>
                          <td className="px-3 py-3 text-center tabular-nums text-[#475569]">
                            {toPersianDigits(item.totalUnits)}
                          </td>
                          <td className="px-4 py-3 text-[#475569]">
                            {item.professorName}
                          </td>
                          <td className="px-3 py-3 text-center tabular-nums text-[#64748B]">
                            {formatScore(item.midtermScore)}
                          </td>
                          <td className="px-3 py-3 text-center tabular-nums text-[#64748B]">
                            {formatScore(item.projectScore)}
                          </td>
                          <td className="px-3 py-3 text-center tabular-nums text-[#64748B]">
                            {formatScore(item.finalExamScore)}
                          </td>
                          <td className="px-3 py-3 text-center tabular-nums font-bold text-[#0F172A]">
                            {formatScore(item.finalScore)}
                          </td>
                          <td className="px-4 py-3">
                            <StatusText
                              label={ENROLLMENT_STATUS_LABELS[item.status]}
                              tone={statusTone(item.status)}
                            />
                          </td>
                          {onObjectionClick && (
                            <td className="px-4 py-3 text-left no-print">
                              {hasObjection ? (
                                <span className="text-xs text-[#B45309] whitespace-nowrap">
                                  اعتراض ثبت شده
                                </span>
                              ) : canObject ? (
                                <button
                                  type="button"
                                  onClick={() => onObjectionClick(item)}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap"
                                >
                                  <MessageSquareWarning className="w-3.5 h-3.5" />
                                  اعتراض
                                </button>
                              ) : (
                                <span className="text-xs text-[#94A3B8]">—</span>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
