import { useMemo, useState } from 'react';
import { MessageSquareWarning } from 'lucide-react';
import {
  Enrollment,
  GradeObjection,
  OBJECTION_STATUS_LABELS,
  ObjectionStatus,
  Student,
  Term,
} from '../../types/university';
import { submitGradeObjection } from '../../lib/db';
import { formatScore } from '../../lib/shamsi';
import {
  EmptyState,
  FilterTabs,
  Modal,
  StatusText,
  useToast,
} from '../ui/Primitives';
import { TranscriptView } from '../shared/TranscriptView';

export function StudentTranscript({
  student,
  studentUid,
  enrollments,
  terms,
  objections,
  onReload,
}: {
  student: Student;
  studentUid: string;
  enrollments: Enrollment[];
  terms: Term[];
  objections: GradeObjection[];
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'transcript' | 'objections'>('transcript');
  const [objectingEnrollment, setObjectingEnrollment] = useState<Enrollment | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const objectionIds = useMemo(
    () => new Set(objections.map((o) => o.enrollmentId)),
    [objections],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!objectingEnrollment || reason.trim().length < 5) {
      showToast('لطفاً دلیل اعتراض را با توضیح کافی وارد کنید.', 'error');
      return;
    }
    setBusy(true);
    try {
      await submitGradeObjection(objectingEnrollment, studentUid, reason.trim());
      showToast('اعتراض به نمره با موفقیت برای استاد ارسال شد.');
      setObjectingEnrollment(null);
      setReason('');
      await onReload();
    } catch {
      showToast('خطا در ثبت اعتراض به نمره.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="no-print">
        <FilterTabs
          active={tab}
          onChange={setTab}
          items={[
            { key: 'transcript', label: 'کارنامه و نمرات' },
            { key: 'objections', label: 'پیگیری اعتراضات', count: objections.length },
          ]}
        />
      </div>

      {tab === 'transcript' ? (
        <TranscriptView
          student={student}
          enrollments={enrollments}
          terms={terms}
          objectionEnrollmentIds={objectionIds}
          onObjectionClick={(en) => {
            setObjectingEnrollment(en);
            setReason('');
          }}
        />
      ) : objections.length === 0 ? (
        <EmptyState
          icon={<MessageSquareWarning className="w-6 h-6" />}
          title="اعتراضی ثبت نکرده‌اید"
          description="از بخش کارنامه می‌توانید برای هر درس نمره‌دار درخواست بازبینی و اعتراض ثبت کنید."
        />
      ) : (
        <div className="space-y-3">
          {objections.map((o) => (
            <div
              key={o.id}
              className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <span className="font-semibold text-sm text-[#0F172A]">
                  {o.courseTitle} ({o.courseCode}) — استاد {o.professorName}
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
                نمره اولیه: <strong>{formatScore(o.currentScore)}</strong>
                {o.revisedScore >= 0 && (
                  <> · نمره اصلاح‌شده: <strong>{formatScore(o.revisedScore)}</strong></>
                )}
              </p>
              <p className="text-sm text-[#334155]">متن اعتراض: {o.reason}</p>
              {o.response && (
                <p className="text-xs text-[#1E3A5F] bg-[#EFF6FF] px-3 py-2 rounded-lg">
                  پاسخ استاد / آموزش: {o.response}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(objectingEnrollment)}
        title="ثبت درخواست اعتراض به نمره"
        subtitle={
          objectingEnrollment
            ? `${objectingEnrollment.courseTitle} — نمره فعلی: ${formatScore(objectingEnrollment.finalScore)}`
            : ''
        }
        onClose={() => setObjectingEnrollment(null)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1.5">
              دلیل و توضیح درخواست بازبینی
            </label>
            <textarea
              rows={4}
              required
              minLength={5}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="لطفاً مورد اعتراض (جمع نمره، سوال خاص، پروژه و...) را شفاف توضیح دهید."
              className="w-full p-3 border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:border-[#2563EB]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setObjectingEnrollment(null)} className="px-4 py-2 text-sm border border-[#E2E8F0] rounded-lg">
              انصراف
            </button>
            <button type="submit" disabled={busy} className="px-5 py-2 text-sm font-medium bg-[#1E3A5F] text-white rounded-lg hover:bg-[#152B47]">
              {busy ? 'در حال ارسال...' : 'ارسال اعتراض'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
