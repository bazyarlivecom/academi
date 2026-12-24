import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Edit3,
  Lock,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  Course,
  CourseOffering,
  Enrollment,
  Professor,
  Term,
  WEEK_DAY_LABELS,
  WEEK_DAY_ORDER,
  WeekDay,
} from '../../types/university';
import { adminUnlockOffering, deleteOffering, saveOffering } from '../../lib/db';
import {
  formatOfferingSchedule,
  hasScheduleConflict,
  toPersianDigits,
} from '../../lib/shamsi';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  SearchInput,
  StatusText,
  useToast,
} from '../ui/Primitives';

export function AdminOfferings({
  offerings,
  terms,
  courses,
  professors,
  enrollments,
  onReload,
}: {
  offerings: CourseOffering[];
  terms: Term[];
  courses: Course[];
  professors: Professor[];
  enrollments: Enrollment[];
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [termFilter, setTermFilter] = useState(terms[0]?.id || 'all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CourseOffering | null>(null);
  const [deleting, setDeleting] = useState<CourseOffering | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    termId: terms[0]?.id || '',
    courseId: courses[0]?.id || '',
    professorId: professors[0]?.id || '',
    groupNumber: '01',
    capacity: 30,
    scheduleDay: WeekDay.SAT,
    scheduleDay2: '' as string,
    scheduleStart: '08:00',
    scheduleEnd: '09:30',
    classroom: '',
    examDate: '',
    examTime: '09:00',
  });

  const filtered = useMemo(() => {
    return offerings.filter((o) => {
      if (termFilter !== 'all' && o.termId !== termFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        o.courseTitle.toLowerCase().includes(q) ||
        o.courseCode.toLowerCase().includes(q) ||
        o.professorName.toLowerCase().includes(q) ||
        o.classroom.toLowerCase().includes(q)
      );
    });
  }, [offerings, termFilter, search]);

  const conflictWarning = useMemo(() => {
    if (!modalOpen || !form.termId) return null;
    for (const o of offerings) {
      if (editing && o.id === editing.id) continue;
      if (o.termId !== form.termId) continue;
      if (hasScheduleConflict(o, form)) {
        if (form.professorId && o.professorId === form.professorId) {
          return `تداخل برنامه استاد با درس «${o.courseTitle}» (${formatOfferingSchedule(o)})`;
        }
        if (form.classroom.trim() && o.classroom.trim() === form.classroom.trim()) {
          return `تداخل کلاس «${o.classroom}» با درس «${o.courseTitle}»`;
        }
      }
    }
    return null;
  }, [modalOpen, offerings, editing, form]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      termId: termFilter !== 'all' ? termFilter : terms[0]?.id || '',
      courseId: courses[0]?.id || '',
      professorId: professors[0]?.id || '',
      groupNumber: '01',
      capacity: 30,
      scheduleDay: WeekDay.SAT,
      scheduleDay2: WeekDay.MON,
      scheduleStart: '10:00',
      scheduleEnd: '11:30',
      classroom: 'کلاس ۲۰۱',
      examDate: '',
      examTime: '10:00',
    });
    setModalOpen(true);
  };

  const openEdit = (o: CourseOffering) => {
    setEditing(o);
    setForm({
      termId: o.termId,
      courseId: o.courseId,
      professorId: o.professorId,
      groupNumber: o.groupNumber,
      capacity: o.capacity,
      scheduleDay: o.scheduleDay,
      scheduleDay2: o.scheduleDay2,
      scheduleStart: o.scheduleStart,
      scheduleEnd: o.scheduleEnd,
      classroom: o.classroom,
      examDate: o.examDate,
      examTime: o.examTime,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const term = terms.find((t) => t.id === form.termId);
    const course = courses.find((c) => c.id === form.courseId);
    const prof = professors.find((p) => p.id === form.professorId);
    if (!term || !course || !prof) {
      showToast('لطفاً ترم، درس و استاد را انتخاب کنید.', 'error');
      return;
    }
    setBusy(true);
    try {
      await saveOffering(
        {
          termId: term.id,
          termTitle: term.title,
          courseId: course.id,
          courseCode: course.code,
          courseTitle: course.title,
          groupNumber: form.groupNumber || '01',
          departmentId: course.departmentId,
          departmentName: course.departmentName,
          totalUnits: course.totalUnits,
          prerequisiteCodes: course.prerequisiteCodes,
          professorId: prof.id,
          professorName: prof.fullName,
          capacity: form.capacity,
          enrolledCount: editing?.enrolledCount || 0,
          scheduleDay: form.scheduleDay,
          scheduleDay2: form.scheduleDay2,
          scheduleStart: form.scheduleStart,
          scheduleEnd: form.scheduleEnd,
          classroom: form.classroom,
          examDate: form.examDate,
          examTime: form.examTime,
          gradesLocked: editing?.gradesLocked || false,
          isActive: true,
        },
        editing?.id,
      );
      showToast(editing ? 'ارائه درس ویرایش شد.' : 'درس جدید در ترم ارائه شد.');
      setModalOpen(false);
      await onReload();
    } catch {
      showToast('خطا در ذخیره ارائه درس.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async (o: CourseOffering) => {
    setBusy(true);
    try {
      const offEnrollments = enrollments.filter((e) => e.offeringId === o.id);
      await adminUnlockOffering(o.id, offEnrollments);
      showToast('قفل نمرات این کلاس باز شد.');
      await onReload();
    } catch {
      showToast('خطا در باز کردن قفل نمرات.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="جستجو در نام درس، کد، استاد یا کلاس..."
          />
          <select
            value={termFilter}
            onChange={(e) => setTermFilter(e.target.value)}
            className="h-10 px-3 bg-white border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:border-[#2563EB]"
          >
            <option value="all">همه ترم‌ها</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={openCreate}
          disabled={terms.length === 0 || courses.length === 0 || professors.length === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#1E3A5F] hover:bg-[#152B47] text-white rounded-lg disabled:opacity-50 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          ارائه درس در ترم
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="w-6 h-6" />}
          title="درسی در این ترم ارائه نشده است"
          description="پس از تعریف ترم، سرفصل درس و استاد، از دکمه بالا برای زمان‌بندی و ارائه درس استفاده کنید."
          actionLabel={
            terms.length > 0 && courses.length > 0 && professors.length > 0
              ? 'ارائه اولین درس'
              : undefined
          }
          onAction={openCreate}
        />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
          <table className="w-full min-w-[880px] text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                <th className="px-5 py-3 text-right">کد / گروه</th>
                <th className="px-4 py-3 text-right">درس و ترم</th>
                <th className="px-4 py-3 text-right">استاد</th>
                <th className="px-4 py-3 text-right">زمان‌بندی و مکان</th>
                <th className="px-3 py-3 text-center">ظرفیت</th>
                <th className="px-4 py-3 text-right">وضعیت نمرات</th>
                <th className="px-4 py-3 text-left">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => (
                <tr
                  key={o.id}
                  className="border-b border-[#F1F5F9] last:border-b-0 hover:bg-[#F8FAFC]"
                >
                  <td className="px-5 py-3 font-code text-xs text-[#475569]">
                    {o.courseCode}-{o.groupNumber}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#0F172A]">
                      {o.courseTitle}{' '}
                      <span className="text-xs font-normal text-[#64748B] tabular-nums">
                        ({toPersianDigits(o.totalUnits)} واحد)
                      </span>
                    </div>
                    <div className="text-xs text-[#64748B]">{o.termTitle}</div>
                  </td>
                  <td className="px-4 py-3 text-[#475569]">{o.professorName}</td>
                  <td className="px-4 py-3 text-xs text-[#475569] tabular-nums">
                    <div>{formatOfferingSchedule(o)}</div>
                    <div className="text-[#64748B]">
                      {o.classroom || '—'}
                      {o.examDate ? ` · امتحان: ${toPersianDigits(o.examDate)}` : ''}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-center tabular-nums">
                    <span
                      className={`font-semibold ${
                        o.enrolledCount >= o.capacity
                          ? 'text-[#DC2626]'
                          : 'text-[#0F172A]'
                      }`}
                    >
                      {toPersianDigits(o.enrolledCount)} / {toPersianDigits(o.capacity)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {o.gradesLocked ? (
                      <StatusText label="قفل و نهایی‌شده" tone="success" />
                    ) : (
                      <StatusText label="باز برای ثبت نمره" tone="info" />
                    )}
                  </td>
                  <td className="px-4 py-3 text-left">
                    <div className="inline-flex items-center gap-1">
                      {o.gradesLocked ? (
                        <button
                          type="button"
                          onClick={() => handleUnlock(o)}
                          disabled={busy}
                          className="p-1.5 text-[#D97706] hover:bg-amber-50 rounded-md"
                          title="باز کردن قفل نمرات"
                        >
                          <Unlock className="w-4 h-4" />
                        </button>
                      ) : (
                        <span className="p-1.5 text-[#CBD5E1]" title="باز است">
                          <Lock className="w-4 h-4" />
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(o)}
                        className="p-1.5 text-[#475569] hover:bg-[#F1F5F9] rounded-md"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(o)}
                        className="p-1.5 text-[#DC2626] hover:bg-red-50 rounded-md"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'ویرایش ارائه درس' : 'ارائه درس جدید در ترم'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {conflictWarning && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-[#92400E]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{conflictWarning}</span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">ترم تحصیلی *</label>
              <select
                value={form.termId}
                onChange={(e) => setForm({ ...form, termId: e.target.value })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm bg-white"
              >
                {terms.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">درس *</label>
              <select
                value={form.courseId}
                onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm bg-white"
              >
                {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">استاد *</label>
              <select
                value={form.professorId}
                onChange={(e) => setForm({ ...form, professorId: e.target.value })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm bg-white"
              >
                {professors.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">شماره گروه</label>
                <input type="text" value={form.groupNumber} onChange={(e) => setForm({ ...form, groupNumber: e.target.value })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm font-code" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">ظرفیت</label>
                <input type="number" min={1} max={500} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">روز اول</label>
              <select value={form.scheduleDay} onChange={(e) => setForm({ ...form, scheduleDay: e.target.value as WeekDay })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm bg-white">
                {WEEK_DAY_ORDER.map((d) => <option key={d} value={d}>{WEEK_DAY_LABELS[d]}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">روز دوم (اختیاری)</label>
              <select value={form.scheduleDay2} onChange={(e) => setForm({ ...form, scheduleDay2: e.target.value })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm bg-white">
                <option value="">ندارد</option>
                {WEEK_DAY_ORDER.map((d) => <option key={d} value={d}>{WEEK_DAY_LABELS[d]}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">ساعت شروع</label>
              <input type="text" value={form.scheduleStart} onChange={(e) => setForm({ ...form, scheduleStart: e.target.value })} placeholder="08:00" className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm font-code" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">ساعت پایان</label>
              <input type="text" value={form.scheduleEnd} onChange={(e) => setForm({ ...form, scheduleEnd: e.target.value })} placeholder="09:30" className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm font-code" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">مکان / شماره کلاس</label>
              <input type="text" value={form.classroom} onChange={(e) => setForm({ ...form, classroom: e.target.value })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">تاریخ امتحان</label>
                <input type="text" value={form.examDate} onChange={(e) => setForm({ ...form, examDate: e.target.value })} placeholder="1405/10/20" className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">ساعت امتحان</label>
                <input type="text" value={form.examTime} onChange={(e) => setForm({ ...form, examTime: e.target.value })} placeholder="09:00" className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm font-code" />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border border-[#E2E8F0] rounded-lg">انصراف</button>
            <button type="submit" disabled={busy} className="px-5 py-2 text-sm font-medium bg-[#1E3A5F] text-white rounded-lg">{busy ? 'در حال ذخیره...' : 'ثبت ارائه درس'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="حذف ارائه درس"
        message={`آیا از حذف ارائه «${deleting?.courseTitle ?? ''}» مطمئن هستید؟`}
        danger
        busy={busy}
        onConfirm={async () => {
          if (!deleting) return;
          setBusy(true);
          try {
            await deleteOffering(deleting.id);
            showToast('ارائه درس حذف شد.');
            setDeleting(null);
            await onReload();
          } finally {
            setBusy(false);
          }
        }}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
