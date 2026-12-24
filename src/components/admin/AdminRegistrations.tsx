import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Download,
  Minus,
  Plus,
  XCircle,
} from 'lucide-react';
import {
  CourseOffering,
  ENROLLMENT_STATUS_LABELS,
  Enrollment,
  EnrollmentStatus,
  GradeObjection,
  OBJECTION_STATUS_LABELS,
  ObjectionStatus,
  Student,
  Term,
} from '../../types/university';
import {
  dropStudentEnrollment,
  enrollStudentInOffering,
  resolveGradeObjection,
} from '../../lib/db';
import {
  computeWeightedGpa,
  exportToCsv,
  formatOfferingSchedule,
  formatScore,
  hasScheduleConflict,
  toPersianDigits,
} from '../../lib/shamsi';
import {
  EmptyState,
  FilterTabs,
  StatusText,
  useToast,
} from '../ui/Primitives';

export function AdminRegistrations({
  students,
  terms,
  offerings,
  enrollments,
  objections,
  onReload,
}: {
  students: Student[];
  terms: Term[];
  offerings: CourseOffering[];
  enrollments: Enrollment[];
  objections: GradeObjection[];
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'enroll' | 'grades' | 'objections'>('enroll');
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id || '');
  const [selectedTermId, setSelectedTermId] = useState(
    terms.find((t) => t.status === 'registration')?.id || terms[0]?.id || '',
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  const selectedStudent = students.find((s) => s.id === selectedStudentId);
  const termOfferings = useMemo(
    () => offerings.filter((o) => o.termId === selectedTermId),
    [offerings, selectedTermId],
  );
  const studentTermEnrollments = useMemo(
    () =>
      enrollments.filter(
        (e) => e.studentId === selectedStudentId && e.termId === selectedTermId,
      ),
    [enrollments, selectedStudentId, selectedTermId],
  );

  const enrolledOfferingIds = new Set(studentTermEnrollments.map((e) => e.offeringId));
  const currentUnits = studentTermEnrollments.reduce(
    (sum, e) => (e.status === EnrollmentStatus.WITHDRAWN ? sum : sum + e.totalUnits),
    0,
  );
  const studentAllStats = useMemo(
    () => computeWeightedGpa(enrollments.filter((e) => e.studentId === selectedStudentId)),
    [enrollments, selectedStudentId],
  );

  const handleAdminEnroll = async (offering: CourseOffering) => {
    if (!selectedStudent) return;
    setBusyId(offering.id);
    try {
      await enrollStudentInOffering(selectedStudent, offering);
      showToast(`درس «${offering.courseTitle}» برای ${selectedStudent.fullName} اخذ شد.`);
      await onReload();
    } catch {
      showToast('خطا در ثبت‌نام دانشجو در درس.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleAdminDrop = async (enrollment: Enrollment) => {
    const off = offerings.find((o) => o.id === enrollment.offeringId);
    setBusyId(enrollment.id);
    try {
      await dropStudentEnrollment(enrollment, off?.enrolledCount || 1);
      showToast(`درس «${enrollment.courseTitle}» حذف شد.`);
      await onReload();
    } catch {
      showToast('خطا در حذف درس.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleExportGrades = () => {
    exportToCsv(
      'university-grades.csv',
      ['ترم', 'شماره دانشجویی', 'دانشجو', 'کد درس', 'نام درس', 'استاد', 'میان‌ترم', 'پروژه', 'پایان‌ترم', 'نمره نهایی', 'وضعیت'],
      enrollments.map((e) => [
        e.termTitle,
        e.studentCode,
        e.studentName,
        e.courseCode,
        e.courseTitle,
        e.professorName,
        e.midtermScore >= 0 ? e.midtermScore : '-',
        e.projectScore >= 0 ? e.projectScore : '-',
        e.finalExamScore >= 0 ? e.finalExamScore : '-',
        e.finalScore >= 0 ? e.finalScore : '-',
        ENROLLMENT_STATUS_LABELS[e.status],
      ]),
    );
  };

  const handleApplyAcceptedObjection = async (obj: GradeObjection) => {
    setBusyId(obj.id);
    try {
      await resolveGradeObjection(
        obj,
        ObjectionStatus.ACCEPTED,
        obj.revisedScore >= 0 ? obj.revisedScore : obj.currentScore,
        obj.response || 'با تایید مدیریت آموزش اصلاح و اعمال شد.',
        true,
      );
      showToast('نمره اصلاح‌شده روی کارنامه اعمال شد.');
      await onReload();
    } catch {
      showToast('خطا در اعمال نمره اصلاحی.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const pendingObjCount = objections.filter((o) => o.status === ObjectionStatus.PENDING).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          active={tab}
          onChange={setTab}
          items={[
            { key: 'enroll', label: 'انتخاب واحد و حذف/اضافه دستی' },
            { key: 'grades', label: 'بانک نمرات کل', count: enrollments.length },
            { key: 'objections', label: 'نظارت بر اعتراضات', count: pendingObjCount },
          ]}
        />
        {tab === 'grades' && (
          <button
            type="button"
            onClick={handleExportGrades}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#E2E8F0] rounded-lg text-[#475569] hover:bg-[#F8FAFC]"
          >
            <Download className="w-4 h-4" />
            خروجی CSV نمرات
          </button>
        )}
      </div>

      {/* Tab 1: Manual Admin Enrollment */}
      {tab === 'enroll' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">انتخاب دانشجو</label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full h-10 px-3 bg-white border border-[#E2E8F0] rounded-lg text-sm"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.studentCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">انتخاب ترم</label>
              <select
                value={selectedTermId}
                onChange={(e) => setSelectedTermId(e.target.value)}
                className="w-full h-10 px-3 bg-white border border-[#E2E8F0] rounded-lg text-sm"
              >
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="text-xs text-[#475569] flex flex-col gap-1 pb-1 tabular-nums">
              <span>
                مجموع واحد اخذشده در این ترم: <strong className="text-[#1E3A5F] text-sm">{toPersianDigits(currentUnits)} واحد</strong>
              </span>
              <span>
                معدل کل دانشجو: <strong>{studentAllStats.gpa !== null ? toPersianDigits(studentAllStats.gpa.toFixed(2)) : '—'}</strong> · {studentAllStats.standing}
              </span>
            </div>
          </div>

          {!selectedStudent || termOfferings.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="w-6 h-6" />}
              title="اطلاعاتی برای انتخاب واحد نمایش داده نشد"
              description="مطمئن شوید دانشجو و ترم انتخاب‌شده دارای دروس ارائه‌شده هستند."
            />
          ) : (
            <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
              <table className="w-full min-w-[780px] text-sm">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                    <th className="px-5 py-3 text-right">کد / درس</th>
                    <th className="px-4 py-3 text-right">استاد</th>
                    <th className="px-4 py-3 text-right">زمان کلاس</th>
                    <th className="px-3 py-3 text-center">ظرفیت</th>
                    <th className="px-4 py-3 text-right">وضعیت</th>
                    <th className="px-4 py-3 text-left">اقدام</th>
                  </tr>
                </thead>
                <tbody>
                  {termOfferings.map((o) => {
                    const existingEnrollment = studentTermEnrollments.find(
                      (e) => e.offeringId === o.id,
                    );
                    const hasConflict =
                      !existingEnrollment &&
                      studentTermEnrollments.some((en) => {
                        const other = offerings.find((x) => x.id === en.offeringId);
                        return other && hasScheduleConflict(other, o);
                      });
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
                          <div className="text-xs text-[#64748B] font-code">{o.courseCode}-{o.groupNumber}</div>
                        </td>
                        <td className="px-4 py-3 text-[#475569]">{o.professorName}</td>
                        <td className="px-4 py-3 text-xs text-[#475569] tabular-nums">
                          {formatOfferingSchedule(o)}
                        </td>
                        <td className="px-3 py-3 text-center tabular-nums text-xs">
                          {toPersianDigits(o.enrolledCount)} / {toPersianDigits(o.capacity)}
                        </td>
                        <td className="px-4 py-3">
                          {existingEnrollment ? (
                            <StatusText label="اخذ شده" tone="success" />
                          ) : hasConflict ? (
                            <StatusText label="تداخل زمانی" tone="warning" />
                          ) : enrolledOfferingIds.has(o.id) ? (
                            <StatusText label="ثبت‌شده" tone="success" />
                          ) : (
                            <span className="text-xs text-[#64748B]">قابل اخذ</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-left">
                          {existingEnrollment ? (
                            <button
                              type="button"
                              onClick={() => handleAdminDrop(existingEnrollment)}
                              disabled={busyId === existingEnrollment.id}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#DC2626] border border-red-200 rounded-md hover:bg-red-50"
                            >
                              <Minus className="w-3.5 h-3.5" />
                              حذف
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleAdminEnroll(o)}
                              disabled={busyId === o.id}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#1E3A5F] text-white rounded-md hover:bg-[#152B47]"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              اخذ درس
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
      )}

      {/* Tab 2: All Grades */}
      {tab === 'grades' &&
        (enrollments.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="w-6 h-6" />}
            title="هنوز رکورد نمره‌ای ثبت نشده است"
            description="پس از انتخاب واحد و ثبت نمرات توسط اساتید، تمام نمرات در این جدول نمایش داده می‌شوند."
          />
        ) : (
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                  <th className="px-5 py-3 text-right">دانشجو</th>
                  <th className="px-4 py-3 text-right">درس / ترم</th>
                  <th className="px-4 py-3 text-right">استاد</th>
                  <th className="px-3 py-3 text-center">نمره نهایی</th>
                  <th className="px-4 py-3 text-right">وضعیت</th>
                  <th className="px-4 py-3 text-right">قفل</th>
                </tr>
              </thead>
              <tbody>
                {enrollments.map((e) => (
                  <tr
                    key={e.id}
                    className="border-b border-[#F1F5F9] last:border-b-0 hover:bg-[#F8FAFC]"
                  >
                    <td className="px-5 py-3">
                      <div className="font-medium text-[#0F172A]">{e.studentName}</div>
                      <div className="text-xs text-[#64748B] font-code">{e.studentCode}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[#0F172A]">{e.courseTitle}</div>
                      <div className="text-xs text-[#64748B]">{e.termTitle}</div>
                    </td>
                    <td className="px-4 py-3 text-[#475569]">{e.professorName}</td>
                    <td className="px-3 py-3 text-center font-bold tabular-nums text-[#0F172A]">
                      {formatScore(e.finalScore)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusText
                        label={ENROLLMENT_STATUS_LABELS[e.status]}
                        tone={
                          e.status === EnrollmentStatus.PASSED
                            ? 'success'
                            : e.status === EnrollmentStatus.FAILED
                              ? 'danger'
                              : 'info'
                        }
                      />
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">
                      {e.isLocked ? 'قفل‌شده' : 'باز'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}

      {/* Tab 3: Objections Oversight */}
      {tab === 'objections' &&
        (objections.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="w-6 h-6" />}
            title="اعتراضی ثبت نشده است"
            description="اعتراضات نمرات ارسالی توسط دانشجویان در این بخش برای نظارت مدیر آموزش نمایش داده می‌شود."
          />
        ) : (
          <div className="space-y-3">
            {objections.map((o) => (
              <div
                key={o.id}
                className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="font-semibold text-[#0F172A] text-sm">
                      {o.courseTitle} — {o.studentName}
                    </span>
                    <StatusText
                      label={OBJECTION_STATUS_LABELS[o.status]}
                      tone={
                        o.status === ObjectionStatus.ACCEPTED
                          ? 'success'
                          : o.status === ObjectionStatus.REJECTED
                            ? 'danger'
                            : 'warning'
                      }
                    />
                  </div>
                  <p className="text-xs text-[#475569]">
                    استاد: {o.professorName} · نمره فعلی: {formatScore(o.currentScore)}
                    {o.revisedScore >= 0 ? ` · نمره پیشنهادی: ${formatScore(o.revisedScore)}` : ''}
                  </p>
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    دلیل اعتراض: {o.reason}
                  </p>
                  {o.response && (
                    <p className="text-xs text-[#1E3A5F]">پاسخ استاد: {o.response}</p>
                  )}
                </div>
                {o.status === ObjectionStatus.PENDING && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleApplyAcceptedObjection(o)}
                      disabled={busyId === o.id}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#16A34A] text-white rounded-md"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      اعمال اصلاح
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setBusyId(o.id);
                        try {
                          await resolveGradeObjection(
                            o,
                            ObjectionStatus.REJECTED,
                            -1,
                            'پس از بررسی آموزشی، نمره قبلی تایید شد.',
                            false,
                          );
                          showToast('اعتراض رد شد.', 'info');
                          await onReload();
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      disabled={busyId === o.id}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#E2E8F0] text-[#DC2626] rounded-md"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      رد
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ))}
    </div>
  );
}
