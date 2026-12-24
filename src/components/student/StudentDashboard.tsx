import { useMemo } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  CourseOffering,
  DEGREE_LABELS,
  Enrollment,
  EnrollmentStatus,
  STUDENT_STATUS_LABELS,
  Student,
  TERM_STATUS_LABELS,
  Term,
} from '../../types/university';
import {
  computeWeightedGpa,
  formatGpa,
  formatOfferingSchedule,
  toPersianDigits,
} from '../../lib/shamsi';
import { StatCard, StatusText } from '../ui/Primitives';

export function StudentDashboard({
  student,
  terms,
  offerings,
  enrollments,
  onNavigate,
}: {
  student: Student;
  terms: Term[];
  offerings: CourseOffering[];
  enrollments: Enrollment[];
  onNavigate: (tab: string) => void;
}) {
  const activeTerm = useMemo(
    () => terms.find((t) => t.status === 'registration' || t.status === 'active') || terms[0],
    [terms],
  );

  const overall = useMemo(() => computeWeightedGpa(enrollments), [enrollments]);
  const currentEnrollments = useMemo(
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
  const currentUnits = currentEnrollments.reduce((s, e) => s + e.totalUnits, 0);
  const currentOfferings = useMemo(
    () =>
      currentEnrollments
        .map((e) => offerings.find((o) => o.id === e.offeringId))
        .filter((o): o is CourseOffering => Boolean(o)),
    [currentEnrollments, offerings],
  );

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E2E8F0] rounded-xl px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#0F172A]">
            {student.fullName}
          </h2>
          <p className="text-xs text-[#64748B] mt-1 tabular-nums">
            شماره دانشجویی: <span className="font-code">{student.studentCode}</span> ·{' '}
            {student.major} · {DEGREE_LABELS[student.degree]} ·{' '}
            {student.departmentName}
          </p>
        </div>
        <StatusText
          label={STUDENT_STATUS_LABELS[student.status]}
          tone={student.status === 'probation' ? 'warning' : 'success'}
        />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="معدل کل"
          value={formatGpa(overall.gpa)}
          hint={`وضعیت علمی: ${overall.standing}`}
        />
        <StatCard
          label="واحدهای گذرانده"
          value={overall.earnedUnits}
          hint={`از ${toPersianDigits(overall.attemptedUnits)} واحد اخذشده`}
        />
        <StatCard
          label="واحد ترم جاری"
          value={currentUnits}
          hint={activeTerm ? activeTerm.title : 'ترمی فعال نیست'}
        />
        <StatCard
          label="استاد راهنما"
          value={student.advisorName || 'تعیین‌نشده'}
          hint={`ورودی ${toPersianDigits(student.entryYear)}`}
        />
      </div>

      {activeTerm && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">
                دروس اخذشده در {activeTerm.title}
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                وضعیت ترم: {TERM_STATUS_LABELS[activeTerm.status]}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap"
            >
              ورود به انتخاب واحد
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
          {currentOfferings.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#64748B]">
              هنوز درسی در این ترم اخذ نکرده‌اید.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-sm">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                    <th className="px-5 py-3 text-right">درس</th>
                    <th className="px-4 py-3 text-right">استاد</th>
                    <th className="px-4 py-3 text-right">زمان کلاس</th>
                    <th className="px-4 py-3 text-right">مکان</th>
                    <th className="px-4 py-3 text-right">تاریخ امتحان</th>
                  </tr>
                </thead>
                <tbody>
                  {currentOfferings.map((o) => (
                    <tr
                      key={o.id}
                      className="border-b border-[#F1F5F9] last:border-b-0"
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
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#475569]">{o.professorName}</td>
                      <td className="px-4 py-3 text-xs text-[#475569] tabular-nums">
                        {formatOfferingSchedule(o)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#475569]">{o.classroom}</td>
                      <td className="px-4 py-3 text-xs text-[#475569] tabular-nums">
                        {o.examDate ? `${toPersianDigits(o.examDate)} · ${toPersianDigits(o.examTime)}` : 'اعلام نشده'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
