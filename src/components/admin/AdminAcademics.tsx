import { useState } from 'react';
import { BookMarked, Building2, Calendar, Edit3, Plus, Trash2 } from 'lucide-react';
import {
  COURSE_TYPE_LABELS,
  Course,
  CourseType,
  Department,
  TERM_STATUS_LABELS,
  Term,
  TermStatus,
} from '../../types/university';
import {
  deleteCourse,
  deleteDepartment,
  deleteTerm,
  saveCourse,
  saveDepartment,
  saveTerm,
} from '../../lib/db';
import { toPersianDigits } from '../../lib/shamsi';
import {
  ConfirmDialog,
  EmptyState,
  FilterTabs,
  Modal,
  StatusText,
  useToast,
} from '../ui/Primitives';

export function AdminAcademics({
  departments,
  terms,
  courses,
  onReload,
}: {
  departments: Department[];
  terms: Term[];
  courses: Course[];
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'terms' | 'courses' | 'departments'>('terms');
  const [busy, setBusy] = useState(false);

  // Term state
  const [termModal, setTermModal] = useState(false);
  const [editingTerm, setEditingTerm] = useState<Term | null>(null);
  const [deletingTerm, setDeletingTerm] = useState<Term | null>(null);
  const [termForm, setTermForm] = useState({
    code: '14051',
    title: 'نیم‌سال اول ۱۴۰۵-۱۴۰۶',
    academicYear: '۱۴۰۵-۱۴۰۶',
    startDate: '1405/07/01',
    endDate: '1405/10/28',
    regStartDate: '1405/06/15',
    regEndDate: '1405/06/30',
    status: TermStatus.REGISTRATION,
    minUnits: 12,
    maxUnits: 20,
  });

  // Course state
  const [courseModal, setCourseModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [deletingCourse, setDeletingCourse] = useState<Course | null>(null);
  const [courseForm, setCourseForm] = useState({
    code: '',
    title: '',
    departmentId: departments[0]?.id || '',
    theoryUnits: 3,
    practicalUnits: 0,
    courseType: CourseType.SPECIALIZED,
    prereqText: '',
    description: '',
  });

  // Department state
  const [deptModal, setDeptModal] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [deletingDept, setDeletingDept] = useState<Department | null>(null);
  const [deptForm, setDeptForm] = useState({
    code: '',
    name: '',
    headName: '',
    building: '',
  });

  const handleSaveTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveTerm({ ...termForm, isActive: true }, editingTerm?.id);
      showToast(editingTerm ? 'اطلاعات ترم ویرایش شد.' : 'ترم تحصیلی جدید تعریف شد.');
      setTermModal(false);
      await onReload();
    } catch {
      showToast('خطا در ذخیره ترم.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const dept = departments.find((d) => d.id === courseForm.departmentId);
    const prerequisiteCodes = courseForm.prereqText
      .split(/[,،\s]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    setBusy(true);
    try {
      await saveCourse(
        {
          code: courseForm.code.toUpperCase(),
          title: courseForm.title,
          departmentId: courseForm.departmentId,
          departmentName: dept?.name || 'عمومی',
          theoryUnits: courseForm.theoryUnits,
          practicalUnits: courseForm.practicalUnits,
          totalUnits: courseForm.theoryUnits + courseForm.practicalUnits,
          courseType: courseForm.courseType,
          prerequisiteCodes,
          description: courseForm.description,
          isActive: true,
        },
        editingCourse?.id,
      );
      showToast(editingCourse ? 'سرفصل درس ویرایش شد.' : 'درس جدید تعریف شد.');
      setCourseModal(false);
      await onReload();
    } catch {
      showToast('خطا در ذخیره درس.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDept = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveDepartment({ ...deptForm, isActive: true }, editingDept?.id);
      showToast(editingDept ? 'دانشکده ویرایش شد.' : 'دانشکده جدید ایجاد شد.');
      setDeptModal(false);
      await onReload();
    } catch {
      showToast('خطا در ذخیره دانشکده.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const termTone = (s: TermStatus) =>
    s === TermStatus.REGISTRATION
      ? 'info'
      : s === TermStatus.ACTIVE
        ? 'success'
        : s === TermStatus.GRADING
          ? 'warning'
          : 'neutral';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          active={tab}
          onChange={setTab}
          items={[
            { key: 'terms', label: 'ترم‌های تحصیلی', count: terms.length },
            { key: 'courses', label: 'سرفصل دروس', count: courses.length },
            { key: 'departments', label: 'دانشکده‌ها', count: departments.length },
          ]}
        />
        {tab === 'terms' && (
          <button
            type="button"
            onClick={() => {
              setEditingTerm(null);
              setTermForm({
                code: '14052',
                title: 'نیم‌سال دوم ۱۴۰۵-۱۴۰۶',
                academicYear: '۱۴۰۵-۱۴۰۶',
                startDate: '1405/11/15',
                endDate: '1406/04/10',
                regStartDate: '1405/11/01',
                regEndDate: '1405/11/12',
                status: TermStatus.UPCOMING,
                minUnits: 12,
                maxUnits: 20,
              });
              setTermModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#1E3A5F] hover:bg-[#152B47] text-white rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            تعریف ترم جدید
          </button>
        )}
        {tab === 'courses' && (
          <button
            type="button"
            onClick={() => {
              setEditingCourse(null);
              setCourseForm({
                code: '',
                title: '',
                departmentId: departments[0]?.id || '',
                theoryUnits: 3,
                practicalUnits: 0,
                courseType: CourseType.SPECIALIZED,
                prereqText: '',
                description: '',
              });
              setCourseModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#1E3A5F] hover:bg-[#152B47] text-white rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            تعریف درس جدید
          </button>
        )}
        {tab === 'departments' && (
          <button
            type="button"
            onClick={() => {
              setEditingDept(null);
              setDeptForm({ code: '', name: '', headName: '', building: '' });
              setDeptModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#1E3A5F] hover:bg-[#152B47] text-white rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            افزودن دانشکده
          </button>
        )}
      </div>

      {/* Terms Tab */}
      {tab === 'terms' &&
        (terms.length === 0 ? (
          <EmptyState
            icon={<Calendar className="w-6 h-6" />}
            title="هنوز ترمی تعریف نشده است"
            description="برای ارائه دروس و باز کردن پنجره انتخاب واحد دانشجویان، اولین نیم‌سال تحصیلی را تعریف کنید."
          />
        ) : (
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
            <table className="w-full min-w-[780px] text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                  <th className="px-5 py-3 text-right">کد ترم</th>
                  <th className="px-4 py-3 text-right">عنوان نیم‌سال</th>
                  <th className="px-4 py-3 text-right">بازه ترم (شمسی)</th>
                  <th className="px-4 py-3 text-right">انتخاب واحد</th>
                  <th className="px-3 py-3 text-center">کف / سقف واحد</th>
                  <th className="px-4 py-3 text-right">وضعیت</th>
                  <th className="px-4 py-3 text-left">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {terms.map((t) => (
                  <tr
                    key={t.id}
                    className="border-b border-[#F1F5F9] last:border-b-0 hover:bg-[#F8FAFC]"
                  >
                    <td className="px-5 py-3 font-code text-xs text-[#475569]">{t.code}</td>
                    <td className="px-4 py-3 font-medium text-[#0F172A]">{t.title}</td>
                    <td className="px-4 py-3 text-xs text-[#475569] tabular-nums">
                      {toPersianDigits(t.startDate)} تا {toPersianDigits(t.endDate)}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#475569] tabular-nums">
                      {toPersianDigits(t.regStartDate)} تا {toPersianDigits(t.regEndDate)}
                    </td>
                    <td className="px-3 py-3 text-center text-xs tabular-nums text-[#475569]">
                      {toPersianDigits(t.minUnits)} تا {toPersianDigits(t.maxUnits)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusText label={TERM_STATUS_LABELS[t.status]} tone={termTone(t.status)} />
                    </td>
                    <td className="px-4 py-3 text-left">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTerm(t);
                            setTermForm({
                              code: t.code,
                              title: t.title,
                              academicYear: t.academicYear,
                              startDate: t.startDate,
                              endDate: t.endDate,
                              regStartDate: t.regStartDate,
                              regEndDate: t.regEndDate,
                              status: t.status,
                              minUnits: t.minUnits,
                              maxUnits: t.maxUnits,
                            });
                            setTermModal(true);
                          }}
                          className="p-1.5 text-[#475569] hover:bg-[#F1F5F9] rounded-md"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingTerm(t)}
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
        ))}

      {/* Courses Tab */}
      {tab === 'courses' &&
        (courses.length === 0 ? (
          <EmptyState
            icon={<BookMarked className="w-6 h-6" />}
            title="هنوز درسی تعریف نشده است"
            description="سرفصل دروس دانشگاه شامل تعداد واحد نظری/عملی و پیش‌نیازها را در این بخش تعریف کنید."
          />
        ) : (
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
            <table className="w-full min-w-[780px] text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                  <th className="px-5 py-3 text-right">کد درس</th>
                  <th className="px-4 py-3 text-right">عنوان درس</th>
                  <th className="px-4 py-3 text-right">دانشکده</th>
                  <th className="px-4 py-3 text-right">نوع درس</th>
                  <th className="px-3 py-3 text-center">واحد (نظری/عملی)</th>
                  <th className="px-4 py-3 text-right">پیش‌نیازها</th>
                  <th className="px-4 py-3 text-left">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {courses.map((c) => (
                  <tr
                    key={c.id}
                    className="border-b border-[#F1F5F9] last:border-b-0 hover:bg-[#F8FAFC]"
                  >
                    <td className="px-5 py-3 font-code text-xs text-[#475569]">{c.code}</td>
                    <td className="px-4 py-3 font-medium text-[#0F172A]">{c.title}</td>
                    <td className="px-4 py-3 text-[#475569]">{c.departmentName}</td>
                    <td className="px-4 py-3 text-xs text-[#475569]">
                      {COURSE_TYPE_LABELS[c.courseType]}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums text-[#0F172A]">
                      {toPersianDigits(c.totalUnits)} ({toPersianDigits(c.theoryUnits)}/{toPersianDigits(c.practicalUnits)})
                    </td>
                    <td className="px-4 py-3 font-code text-xs text-[#64748B]">
                      {c.prerequisiteCodes.length > 0 ? c.prerequisiteCodes.join(', ') : '—'}
                    </td>
                    <td className="px-4 py-3 text-left">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCourse(c);
                            setCourseForm({
                              code: c.code,
                              title: c.title,
                              departmentId: c.departmentId,
                              theoryUnits: c.theoryUnits,
                              practicalUnits: c.practicalUnits,
                              courseType: c.courseType,
                              prereqText: c.prerequisiteCodes.join(', '),
                              description: c.description,
                            });
                            setCourseModal(true);
                          }}
                          className="p-1.5 text-[#475569] hover:bg-[#F1F5F9] rounded-md"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingCourse(c)}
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
        ))}

      {/* Departments Tab */}
      {tab === 'departments' &&
        (departments.length === 0 ? (
          <EmptyState
            icon={<Building2 className="w-6 h-6" />}
            title="دانشکده‌ای ثبت نشده است"
            description="برای دسته‌بندی رشته‌ها، دروس و اساتید ابتدا دانشکده‌های دانشگاه را ثبت کنید."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {departments.map((d) => (
              <div
                key={d.id}
                className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-code text-xs text-[#64748B]">{d.code}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingDept(d);
                          setDeptForm({
                            code: d.code,
                            name: d.name,
                            headName: d.headName,
                            building: d.building,
                          });
                          setDeptModal(true);
                        }}
                        className="p-1 text-[#475569] hover:bg-[#F1F5F9] rounded"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingDept(d)}
                        className="p-1 text-[#DC2626] hover:bg-red-50 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <h3 className="text-base font-semibold text-[#0F172A] mt-2">{d.name}</h3>
                </div>
                <div className="text-xs text-[#64748B] space-y-1 pt-3 border-t border-[#F1F5F9]">
                  <div>رئیس/مدیر گروه: {d.headName || '—'}</div>
                  <div>ساختمان: {d.building || '—'}</div>
                </div>
              </div>
            ))}
          </div>
        ))}

      {/* Term Modal */}
      <Modal
        open={termModal}
        title={editingTerm ? 'ویرایش ترم تحصیلی' : 'تعریف ترم تحصیلی جدید'}
        subtitle="برای فعال‌سازی انتخاب واحد دانشجویان، وضعیت ترم را روی «در حال انتخاب واحد» قرار دهید."
        onClose={() => setTermModal(false)}
      >
        <form onSubmit={handleSaveTerm} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">کد ترم *</label>
              <input type="text" required value={termForm.code} onChange={(e) => setTermForm({ ...termForm, code: e.target.value })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm font-code" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">عنوان ترم *</label>
              <input type="text" required value={termForm.title} onChange={(e) => setTermForm({ ...termForm, title: e.target.value })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">شروع ترم (شمسی)</label>
              <input type="text" value={termForm.startDate} onChange={(e) => setTermForm({ ...termForm, startDate: e.target.value })} placeholder="1405/07/01" className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">پایان ترم (شمسی)</label>
              <input type="text" value={termForm.endDate} onChange={(e) => setTermForm({ ...termForm, endDate: e.target.value })} placeholder="1405/10/28" className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">شروع انتخاب واحد</label>
              <input type="text" value={termForm.regStartDate} onChange={(e) => setTermForm({ ...termForm, regStartDate: e.target.value })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">پایان انتخاب واحد</label>
              <input type="text" value={termForm.regEndDate} onChange={(e) => setTermForm({ ...termForm, regEndDate: e.target.value })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">وضعیت ترم</label>
              <select value={termForm.status} onChange={(e) => setTermForm({ ...termForm, status: e.target.value as TermStatus })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm bg-white">
                {Object.values(TermStatus).map((st) => (
                  <option key={st} value={st}>{TERM_STATUS_LABELS[st]}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">کف واحد</label>
                <input type="number" min={0} max={24} value={termForm.minUnits} onChange={(e) => setTermForm({ ...termForm, minUnits: Number(e.target.value) })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">سقف واحد</label>
                <input type="number" min={1} max={30} value={termForm.maxUnits} onChange={(e) => setTermForm({ ...termForm, maxUnits: Number(e.target.value) })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums" />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <button type="button" onClick={() => setTermModal(false)} className="px-4 py-2 text-sm border border-[#E2E8F0] rounded-lg">انصراف</button>
            <button type="submit" disabled={busy} className="px-5 py-2 text-sm font-medium bg-[#1E3A5F] text-white rounded-lg">{busy ? 'در حال ذخیره...' : 'ذخیره ترم'}</button>
          </div>
        </form>
      </Modal>

      {/* Course Modal */}
      <Modal
        open={courseModal}
        title={editingCourse ? 'ویرایش سرفصل درس' : 'تعریف درس جدید'}
        onClose={() => setCourseModal(false)}
      >
        <form onSubmit={handleSaveCourse} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">کد درس *</label>
              <input type="text" required value={courseForm.code} onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })} placeholder="مثال: CE201" className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm font-code" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">عنوان درس *</label>
              <input type="text" required value={courseForm.title} onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">دانشکده</label>
              <select value={courseForm.departmentId} onChange={(e) => setCourseForm({ ...courseForm, departmentId: e.target.value })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm bg-white">
                <option value="">انتخاب دانشکده</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">نوع درس</label>
              <select value={courseForm.courseType} onChange={(e) => setCourseForm({ ...courseForm, courseType: e.target.value as CourseType })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm bg-white">
                {Object.values(CourseType).map((ct) => <option key={ct} value={ct}>{COURSE_TYPE_LABELS[ct]}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">واحد نظری</label>
              <input type="number" min={0} max={10} value={courseForm.theoryUnits} onChange={(e) => setCourseForm({ ...courseForm, theoryUnits: Number(e.target.value) })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">واحد عملی</label>
              <input type="number" min={0} max={10} value={courseForm.practicalUnits} onChange={(e) => setCourseForm({ ...courseForm, practicalUnits: Number(e.target.value) })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#475569] mb-1">کدهای پیش‌نیاز (با کاما جدا کنید)</label>
              <input type="text" value={courseForm.prereqText} onChange={(e) => setCourseForm({ ...courseForm, prereqText: e.target.value })} placeholder="مثال: CE101, MA102" className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm font-code" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#475569] mb-1">توضیحات / سرفصل کوتاه</label>
              <textarea rows={2} value={courseForm.description} onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })} className="w-full p-3 border border-[#E2E8F0] rounded-lg text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <button type="button" onClick={() => setCourseModal(false)} className="px-4 py-2 text-sm border border-[#E2E8F0] rounded-lg">انصراف</button>
            <button type="submit" disabled={busy} className="px-5 py-2 text-sm font-medium bg-[#1E3A5F] text-white rounded-lg">{busy ? 'در حال ذخیره...' : 'ذخیره درس'}</button>
          </div>
        </form>
      </Modal>

      {/* Dept Modal */}
      <Modal
        open={deptModal}
        title={editingDept ? 'ویرایش دانشکده' : 'افزودن دانشکده جدید'}
        onClose={() => setDeptModal(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveDept} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1">کد دانشکده *</label>
            <input type="text" required value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value.toUpperCase() })} placeholder="CE" className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm font-code" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1">نام دانشکده *</label>
            <input type="text" required value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1">رئیس / مدیر گروه</label>
            <input type="text" value={deptForm.headName} onChange={(e) => setDeptForm({ ...deptForm, headName: e.target.value })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1">ساختمان</label>
            <input type="text" value={deptForm.building} onChange={(e) => setDeptForm({ ...deptForm, building: e.target.value })} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDeptModal(false)} className="px-4 py-2 text-sm border border-[#E2E8F0] rounded-lg">انصراف</button>
            <button type="submit" disabled={busy} className="px-5 py-2 text-sm font-medium bg-[#1E3A5F] text-white rounded-lg">{busy ? 'در حال ذخیره...' : 'ذخیره'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingTerm)}
        title="حذف ترم تحصیلی"
        message={`آیا از حذف «${deletingTerm?.title ?? ''}» مطمئن هستید؟`}
        danger
        busy={busy}
        onConfirm={async () => {
          if (!deletingTerm) return;
          setBusy(true);
          try {
            await deleteTerm(deletingTerm.id);
            showToast('ترم حذف شد.');
            setDeletingTerm(null);
            await onReload();
          } finally {
            setBusy(false);
          }
        }}
        onCancel={() => setDeletingTerm(null)}
      />
      <ConfirmDialog
        open={Boolean(deletingCourse)}
        title="حذف درس"
        message={`آیا از حذف «${deletingCourse?.title ?? ''}» مطمئن هستید؟`}
        danger
        busy={busy}
        onConfirm={async () => {
          if (!deletingCourse) return;
          setBusy(true);
          try {
            await deleteCourse(deletingCourse.id);
            showToast('درس حذف شد.');
            setDeletingCourse(null);
            await onReload();
          } finally {
            setBusy(false);
          }
        }}
        onCancel={() => setDeletingCourse(null)}
      />
      <ConfirmDialog
        open={Boolean(deletingDept)}
        title="حذف دانشکده"
        message={`آیا از حذف «${deletingDept?.name ?? ''}» مطمئن هستید؟`}
        danger
        busy={busy}
        onConfirm={async () => {
          if (!deletingDept) return;
          setBusy(true);
          try {
            await deleteDepartment(deletingDept.id);
            showToast('دانشکده حذف شد.');
            setDeletingDept(null);
            await onReload();
          } finally {
            setBusy(false);
          }
        }}
        onCancel={() => setDeletingDept(null)}
      />
    </div>
  );
}
