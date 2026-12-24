import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Lock,
  MessageSquareWarning,
  Save,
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
  Professor,
  RANK_LABELS,
  UNGRADED_SCORE,
} from '../../types/university';
import {
  GradeDraftRow,
  resolveGradeObjection,
  saveGradesBatch,
} from '../../lib/db';
import {
  computeEnrollmentStatus,
  computeFinalScore,
  formatOfferingSchedule,
  formatScore,
  toPersianDigits,
} from '../../lib/shamsi';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  StatCard,
  StatusText,
  useToast,
} from '../ui/Primitives';
import { WeeklyTimetable } from '../shared/WeeklyTimetable';

// ---------- Professor Dashboard ----------

export function ProfessorDashboard({
  professor,
  offerings,
  enrollments,
  objections,
  onSelectOfferingForGrading,
}: {
  professor: Professor;
  offerings: CourseOffering[];
  enrollments: Enrollment[];
  objections: GradeObjection[];
  onSelectOfferingForGrading: (offeringId: string) => void;
}) {
  const pendingGrades = enrollments.filter((e) => e.finalScore < 0).length;
  const openObjections = objections.filter((o) => o.status === ObjectionStatus.PENDING).length;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E2E8F0] rounded-xl px-6 py-5">
        <h2 className="text-lg font-bold text-[#0F172A]">
          خوش آمدید، {professor.fullName}
        </h2>
        <p className="text-xs text-[#64748B] mt-1">
          {RANK_LABELS[professor.rank]} · {professor.departmentName} · کد استادی:{' '}
          <span className="font-code">{professor.professorCode}</span>
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="کلاس‌های تخصیص‌یافته" value={offerings.length} />
        <StatCard label="تعداد کل دانشجویان" value={enrollments.length} />
        <StatCard
          label="نمرات ثبت‌نشده"
          value={pendingGrades}
          hint="در انتظار ثبت و قفل نهایی"
        />
        <StatCard
          label="اعتراضات باز"
          value={openObjections}
          hint="نیازمند بررسی و پاسخ"
        />
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0]">
          <h3 className="text-sm font-semibold text-[#0F172A]">
            فهرست دروس تدریس
          </h3>
        </div>
        {offerings.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B]">
            هنوز کلاسی برای شما تعریف نشده است.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                  <th className="px-5 py-3 text-right">درس و ترم</th>
                  <th className="px-4 py-3 text-right">زمان و کلاس</th>
                  <th className="px-3 py-3 text-center">تعداد دانشجو</th>
                  <th className="px-4 py-3 text-right">وضعیت نمرات</th>
                  <th className="px-4 py-3 text-left">اقدام</th>
                </tr>
              </thead>
              <tbody>
                {offerings.map((o) => {
                  const count = enrollments.filter((e) => e.offeringId === o.id).length;
                  return (
                    <tr
                      key={o.id}
                      className="border-b border-[#F1F5F9] last:border-b-0 hover:bg-[#F8FAFC]"
                    >
                      <td className="px-5 py-3">
                        <div className="font-medium text-[#0F172A]">{o.courseTitle}</div>
                        <div className="text-xs text-[#64748B]">
                          {o.courseCode} · گروه {toPersianDigits(o.groupNumber)} · {o.termTitle}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#475569] tabular-nums">
                        {formatOfferingSchedule(o)} · {o.classroom}
                      </td>
                      <td className="px-3 py-3 text-center font-semibold tabular-nums text-[#0F172A]">
                        {toPersianDigits(count)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusText
                          label={o.gradesLocked ? 'قفل و نهایی‌شده' : 'باز برای ثبت نمره'}
                          tone={o.gradesLocked ? 'success' : 'info'}
                        />
                      </td>
                      <td className="px-4 py-3 text-left">
                        <button
                          type="button"
                          onClick={() => onSelectOfferingForGrading(o.id)}
                          className="text-xs font-medium text-[#2563EB] hover:underline whitespace-nowrap"
                        >
                          ثبت نمرات و لیست کلاس
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <WeeklyTimetable
        offerings={offerings.filter((o) => !o.gradesLocked)}
        subtitle="برنامه هفتگی تدریس کلاس‌های فعال"
      />
    </div>
  );
}

// ---------- Professor Grading View ----------

export function ProfessorGrading({
  offerings,
  enrollments,
  initialOfferingId,
  onReload,
}: {
  offerings: CourseOffering[];
  enrollments: Enrollment[];
  initialOfferingId?: string;
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [selectedOfferingId, setSelectedOfferingId] = useState(
    initialOfferingId || offerings[0]?.id || '',
  );
  const [drafts, setDrafts] = useState<Record<string, GradeDraftRow>>({});
  const [saving, setSaving] = useState(false);
  const [confirmLock, setConfirmLock] = useState(false);

  useEffect(() => {
    if (initialOfferingId) setSelectedOfferingId(initialOfferingId);
  }, [initialOfferingId]);

  const activeOffering = offerings.find((o) => o.id === selectedOfferingId) || offerings[0];
  const roster = useMemo(
    () =>
      activeOffering
        ? enrollments
            .filter((e) => e.offeringId === activeOffering.id)
            .sort((a, b) => a.studentCode.localeCompare(b.studentCode))
        : [],
    [enrollments, activeOffering],
  );

  useEffect(() => {
    const next: Record<string, GradeDraftRow> = {};
    for (const e of roster) {
      next[e.id] = {
        enrollmentId: e.id,
        midtermScore: e.midtermScore,
        projectScore: e.projectScore,
        finalExamScore: e.finalExamScore,
        status: e.status,
      };
    }
    setDrafts(next);
  }, [roster]);

  const parseScoreInput = (raw: string, max: number): number => {
    if (raw.trim() === '') return UNGRADED_SCORE;
    const n = Number(raw);
    if (Number.isNaN(n)) return UNGRADED_SCORE;
    return Math.min(max, Math.max(0, Math.round(n * 100) / 100));
  };

  const updateField = (
    enrollmentId: string,
    field: 'midtermScore' | 'projectScore' | 'finalExamScore',
    value: number,
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [enrollmentId]: {
        ...prev[enrollmentId],
        [field]: value,
      },
    }));
  };

  const handleSave = async (lockAfter: boolean) => {
    if (!activeOffering || roster.length === 0) return;
    setSaving(true);
    try {
      const rows = roster.map((e) => drafts[e.id]).filter(Boolean);
      await saveGradesBatch(rows, lockAfter, activeOffering.id);
      showToast(
        lockAfter
          ? 'نمرات نهایی ثبت و لیست این کلاس قفل شد.'
          : 'پیش‌نویس نمرات با موفقیت ذخیره شد.',
      );
      setConfirmLock(false);
      await onReload();
    } catch {
      showToast('خطا در ذخیره نمرات. دسترسی یا مقادیر را بررسی کنید.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (offerings.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardCheck className="w-6 h-6" />}
        title="کلاسی برای ثبت نمره یافت نشد"
        description="پس از تخصیص درس توسط مدیر آموزش، امکان مشاهده لیست دانشجویان و ثبت نمرات فعال خواهد شد."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex-1 max-w-md">
          <label className="block text-xs font-medium text-[#475569] mb-1.5">
            انتخاب درس / کلاس
          </label>
          <select
            value={activeOffering?.id || ''}
            onChange={(e) => setSelectedOfferingId(e.target.value)}
            className="w-full h-10 px-3 bg-white border border-[#E2E8F0] rounded-lg text-sm"
          >
            {offerings.map((o) => (
              <option key={o.id} value={o.id}>
                {o.courseTitle} — گروه {o.groupNumber} ({o.termTitle})
              </option>
            ))}
          </select>
        </div>

        {activeOffering && (
          <div className="flex flex-wrap items-center gap-2.5">
            {activeOffering.gradesLocked ? (
              <StatusText label="این لیست قفل و نهایی شده است" tone="success" />
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleSave(false)}
                  disabled={saving || roster.length === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-white border border-[#E2E8F0] rounded-lg text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50 whitespace-nowrap"
                >
                  <Save className="w-4 h-4" />
                  ذخیره پیش‌نویس
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmLock(true)}
                  disabled={saving || roster.length === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#1E3A5F] hover:bg-[#152B47] text-white rounded-lg disabled:opacity-50 whitespace-nowrap"
                >
                  <Lock className="w-4 h-4" />
                  ثبت و قفل نهایی نمرات
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {roster.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="w-6 h-6" />}
          title="دانشجویی در این کلاس ثبت‌نام نکرده است"
          description="پس از انجام انتخاب واحد توسط دانشجویان، اسامی آن‌ها در این لیست نمایش داده می‌شود."
        />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
          <div className="px-5 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs text-[#64748B]">
            مجموع نمرات میان‌ترم + پروژه/تکلیف + پایان‌ترم به‌صورت خودکار در ستون «نمره نهایی» (از ۲۰) محاسبه می‌شود. حداقل نمره قبولی ۱۰ است.
          </div>
          <table className="w-full min-w-[780px] text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                <th className="px-5 py-3 text-right">شماره دانشجویی</th>
                <th className="px-4 py-3 text-right">نام دانشجو</th>
                <th className="px-3 py-3 text-center">میان‌ترم</th>
                <th className="px-3 py-3 text-center">پروژه / تکلیف</th>
                <th className="px-3 py-3 text-center">پایان‌ترم</th>
                <th className="px-3 py-3 text-center">نمره نهایی</th>
                <th className="px-4 py-3 text-right">وضعیت</th>
              </tr>
            </thead>
            <tbody>
              {roster.map((e) => {
                const draft = drafts[e.id] || {
                  enrollmentId: e.id,
                  midtermScore: e.midtermScore,
                  projectScore: e.projectScore,
                  finalExamScore: e.finalExamScore,
                  status: e.status,
                };
                const finalCalc = computeFinalScore(
                  draft.midtermScore,
                  draft.projectScore,
                  draft.finalExamScore,
                );
                const statusCalc = computeEnrollmentStatus(finalCalc, draft.status);
                const locked = activeOffering?.gradesLocked || e.isLocked;
                return (
                  <tr
                    key={e.id}
                    className="border-b border-[#F1F5F9] last:border-b-0 hover:bg-[#F8FAFC]"
                  >
                    <td className="px-5 py-3 font-code text-xs text-[#475569]">
                      {e.studentCode}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#0F172A]">
                      {e.studentName}
                    </td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="number"
                        step="0.25"
                        min={0}
                        max={20}
                        disabled={locked}
                        value={draft.midtermScore >= 0 ? draft.midtermScore : ''}
                        onChange={(ev) =>
                          updateField(
                            e.id,
                            'midtermScore',
                            parseScoreInput(ev.target.value, 20),
                          )
                        }
                        placeholder="—"
                        className="w-20 h-9 px-2 text-center border border-[#E2E8F0] rounded-lg text-sm tabular-nums bg-white disabled:bg-[#F8FAFC] focus:outline-none focus:border-[#2563EB]"
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="number"
                        step="0.25"
                        min={0}
                        max={20}
                        disabled={locked}
                        value={draft.projectScore >= 0 ? draft.projectScore : ''}
                        onChange={(ev) =>
                          updateField(
                            e.id,
                            'projectScore',
                            parseScoreInput(ev.target.value, 20),
                          )
                        }
                        placeholder="—"
                        className="w-20 h-9 px-2 text-center border border-[#E2E8F0] rounded-lg text-sm tabular-nums bg-white disabled:bg-[#F8FAFC] focus:outline-none focus:border-[#2563EB]"
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="number"
                        step="0.25"
                        min={0}
                        max={20}
                        disabled={locked}
                        value={draft.finalExamScore >= 0 ? draft.finalExamScore : ''}
                        onChange={(ev) =>
                          updateField(
                            e.id,
                            'finalExamScore',
                            parseScoreInput(ev.target.value, 20),
                          )
                        }
                        placeholder="—"
                        className="w-20 h-9 px-2 text-center border border-[#E2E8F0] rounded-lg text-sm tabular-nums bg-white disabled:bg-[#F8FAFC] focus:outline-none focus:border-[#2563EB]"
                      />
                    </td>
                    <td className="px-3 py-3 text-center font-bold text-[#1E3A5F] tabular-nums">
                      {formatScore(finalCalc)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusText
                        label={ENROLLMENT_STATUS_LABELS[statusCalc]}
                        tone={
                          statusCalc === EnrollmentStatus.PASSED
                            ? 'success'
                            : statusCalc === EnrollmentStatus.FAILED
                              ? 'danger'
                              : 'info'
                        }
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={confirmLock}
        title="قفل و نهایی‌سازی لیست نمرات"
        message="پس از قفل نهایی، تغییر نمرات فقط با بازگشایی توسط مدیریت آموزش امکان‌پذیر خواهد بود. آیا ادامه می‌دهید؟"
        confirmLabel="قفل و ثبت نهایی"
        busy={saving}
        onConfirm={() => handleSave(true)}
        onCancel={() => setConfirmLock(false)}
      />
    </div>
  );
}

// ---------- Professor Objections Inbox ----------

export function ProfessorObjections({
  objections,
  enrollments,
  onReload,
}: {
  objections: GradeObjection[];
  enrollments: Enrollment[];
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [active, setActive] = useState<GradeObjection | null>(null);
  const [decision, setDecision] = useState<
    ObjectionStatus.ACCEPTED | ObjectionStatus.REJECTED
  >(ObjectionStatus.ACCEPTED);
  const [revisedScore, setRevisedScore] = useState('');
  const [responseText, setResponseText] = useState('');
  const [busy, setBusy] = useState(false);

  const handleResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active) return;
    const enrollment = enrollments.find((x) => x.id === active.enrollmentId);
    const applyDirect = Boolean(enrollment && !enrollment.isLocked);
    setBusy(true);
    try {
      await resolveGradeObjection(
        active,
        decision,
        decision === ObjectionStatus.ACCEPTED ? Number(revisedScore) : UNGRADED_SCORE,
        responseText.trim() || (decision === ObjectionStatus.ACCEPTED ? 'بررسی شد و اصلاح نمره تایید گردید.' : 'برگه مجدداً بررسی شد و نمره قبلی صحیح است.'),
        applyDirect,
      );
      showToast(
        applyDirect && decision === ObjectionStatus.ACCEPTED
          ? 'پاسخ ثبت شد و نمره جدید روی کارنامه اعمال گردید.'
          : 'پاسخ به اعتراض ثبت شد.',
      );
      setActive(null);
      await onReload();
    } catch {
      showToast('خطا در ثبت پاسخ اعتراض.', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (objections.length === 0) {
    return (
      <EmptyState
        icon={<MessageSquareWarning className="w-6 h-6" />}
        title="اعتراضی برای دروس شما ثبت نشده است"
        description="در صورت ثبت درخواست بازبینی نمره توسط دانشجویان، جزئیات آن در این بخش نمایش داده می‌شود."
      />
    );
  }

  return (
    <div className="space-y-4">
      {objections.map((o) => (
        <div
          key={o.id}
          className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-semibold text-sm text-[#0F172A]">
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
            <p className="text-xs text-[#475569] tabular-nums">
              نمره ثبت‌شده: <strong>{formatScore(o.currentScore)}</strong>
              {o.revisedScore >= 0 && (
                <> · نمره اصلاح‌شده: <strong>{formatScore(o.revisedScore)}</strong></>
              )}
            </p>
            <p className="text-sm text-[#334155] leading-relaxed">{o.reason}</p>
            {o.response && (
              <p className="text-xs text-[#1E3A5F] bg-[#EFF6FF] px-3 py-2 rounded-lg">
                پاسخ شما: {o.response}
              </p>
            )}
          </div>
          {o.status === ObjectionStatus.PENDING && (
            <button
              type="button"
              onClick={() => {
                setActive(o);
                setDecision(ObjectionStatus.ACCEPTED);
                setRevisedScore(o.currentScore >= 0 ? String(o.currentScore) : '');
                setResponseText('');
              }}
              className="px-4 py-2 text-xs font-medium bg-[#1E3A5F] text-white rounded-lg hover:bg-[#152B47] whitespace-nowrap shrink-0"
            >
              بررسی و پاسخ
            </button>
          )}
        </div>
      ))}

      <Modal
        open={Boolean(active)}
        title="رسیدگی به اعتراض نمره"
        subtitle={active ? `${active.courseTitle} — ${active.studentName}` : ''}
        onClose={() => setActive(null)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleResolve} className="space-y-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDecision(ObjectionStatus.ACCEPTED)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium rounded-lg border ${
                decision === ObjectionStatus.ACCEPTED
                  ? 'border-[#16A34A] bg-green-50 text-[#15803D]'
                  : 'border-[#E2E8F0] text-[#475569]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              تایید و اصلاح نمره
            </button>
            <button
              type="button"
              onClick={() => setDecision(ObjectionStatus.REJECTED)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium rounded-lg border ${
                decision === ObjectionStatus.REJECTED
                  ? 'border-[#DC2626] bg-red-50 text-[#B91C1C]'
                  : 'border-[#E2E8F0] text-[#475569]'
              }`}
            >
              <XCircle className="w-4 h-4" />
              رد اعتراض
            </button>
          </div>
          {decision === ObjectionStatus.ACCEPTED && (
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                نمره جدید (۰ تا ۲۰)
              </label>
              <input
                type="number"
                step="0.25"
                min={0}
                max={20}
                required
                value={revisedScore}
                onChange={(e) => setRevisedScore(e.target.value)}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1">
              توضیح برای دانشجو
            </label>
            <textarea
              rows={3}
              required
              value={responseText}
              onChange={(e) => setResponseText(e.target.value)}
              className="w-full p-3 border border-[#E2E8F0] rounded-lg text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setActive(null)} className="px-4 py-2 text-sm border border-[#E2E8F0] rounded-lg">انصراف</button>
            <button type="submit" disabled={busy} className="px-5 py-2 text-sm font-medium bg-[#1E3A5F] text-white rounded-lg">{busy ? 'در حال ثبت...' : 'ثبت پاسخ'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
