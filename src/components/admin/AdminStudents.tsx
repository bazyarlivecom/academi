import { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Edit3,
  FileText,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  DEGREE_LABELS,
  DegreeLevel,
  Department,
  Enrollment,
  Professor,
  RegistrationRequest,
  STUDENT_STATUS_LABELS,
  Student,
  StudentStatus,
  Term,
} from '../../types/university';
import {
  approveRegistrationRequest,
  deleteStudent,
  rejectRegistrationRequest,
  saveStudent,
} from '../../lib/db';
import {
  computeWeightedGpa,
  exportToCsv,
  formatGpa,
  getCurrentShamsiYear,
  toPersianDigits,
} from '../../lib/shamsi';
import {
  ConfirmDialog,
  EmptyState,
  FilterTabs,
  Modal,
  SearchInput,
  StatusText,
  useToast,
} from '../ui/Primitives';
import { TranscriptView } from '../shared/TranscriptView';

function statusTone(s: StudentStatus) {
  switch (s) {
    case StudentStatus.ACTIVE:
      return 'success' as const;
    case StudentStatus.PROBATION:
      return 'warning' as const;
    case StudentStatus.GRADUATED:
      return 'info' as const;
    default:
      return 'neutral' as const;
  }
}

export function AdminStudents({
  students,
  departments,
  professors,
  requests,
  enrollments,
  terms,
  onReload,
}: {
  students: Student[];
  departments: Department[];
  professors: Professor[];
  requests: RegistrationRequest[];
  enrollments: Enrollment[];
  terms: Term[];
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'list' | 'requests'>('list');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState<Student | null>(null);
  const [transcriptStudent, setTranscriptStudent] = useState<Student | null>(null);
  const [approvingReq, setApprovingReq] = useState<RegistrationRequest | null>(null);
  const [approveCode, setApproveCode] = useState('');
  const [approveAdvisor, setApproveAdvisor] = useState('');
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    studentCode: '',
    fullName: '',
    nationalId: '',
    email: '',
    phone: '',
    departmentId: departments[0]?.id || '',
    major: '',
    degree: DegreeLevel.BACHELOR,
    entryYear: String(getCurrentShamsiYear()),
    advisorName: '',
    status: StudentStatus.ACTIVE,
    maxUnitsOverride: 0,
  });

  const pendingRequests = requests.filter((r) => r.status === 'pending');

  const filtered = useMemo(() => {
    return students.filter((s) => {
      if (deptFilter !== 'all' && s.departmentId !== deptFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.major.toLowerCase().includes(q)
      );
    });
  }, [students, deptFilter, search]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      studentCode: `${getCurrentShamsiYear()}${Math.floor(1000 + Math.random() * 8999)}`,
      fullName: '',
      nationalId: '',
      email: '',
      phone: '',
      departmentId: departments[0]?.id || '',
      major: '',
      degree: DegreeLevel.BACHELOR,
      entryYear: String(getCurrentShamsiYear()),
      advisorName: professors[0]?.fullName || '',
      status: StudentStatus.ACTIVE,
      maxUnitsOverride: 0,
    });
    setModalOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditing(s);
    setForm({
      studentCode: s.studentCode,
      fullName: s.fullName,
      nationalId: s.nationalId,
      email: s.email,
      phone: s.phone,
      departmentId: s.departmentId,
      major: s.major,
      degree: s.degree,
      entryYear: s.entryYear,
      advisorName: s.advisorName,
      status: s.status,
      maxUnitsOverride: s.maxUnitsOverride,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.studentCode.trim() || !form.email.trim()) {
      showToast('شماره دانشجویی، نام و ایمیل الزامی هستند.', 'error');
      return;
    }
    const dept = departments.find((d) => d.id === form.departmentId);
    setBusy(true);
    try {
      await saveStudent(
        {
          ...form,
          uid: editing?.uid || '',
          departmentName: dept?.name || editing?.departmentName || 'عمومی',
        },
        editing?.id,
      );
      showToast(editing ? 'پرونده دانشجو با موفقیت ویرایش شد.' : 'دانشجو با موفقیت ثبت‌نام شد.');
      setModalOpen(false);
      await onReload();
    } catch {
      showToast('خطا در ذخیره اطلاعات دانشجو.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteStudent(deleting.id);
      showToast('پرونده دانشجو حذف شد.');
      setDeleting(null);
      await onReload();
    } catch {
      showToast('خطا در حذف دانشجو.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvingReq || !approveCode.trim()) return;
    setBusy(true);
    try {
      await approveRegistrationRequest(
        approvingReq,
        approveCode.trim(),
        String(getCurrentShamsiYear()),
        approveAdvisor || professors[0]?.fullName || '',
      );
      showToast('درخواست تایید و پرونده دانشجویی ایجاد شد.');
      setApprovingReq(null);
      await onReload();
    } catch {
      showToast('خطا در تایید درخواست.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (req: RegistrationRequest) => {
    setBusy(true);
    try {
      await rejectRegistrationRequest(req.id, 'مدارک ارسالی نیازمند بررسی حضوری است.');
      showToast('درخواست ثبت‌نام رد شد.', 'info');
      await onReload();
    } catch {
      showToast('خطا در رد درخواست.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleExport = () => {
    exportToCsv(
      'students-list.csv',
      ['شماره دانشجویی', 'نام کامل', 'کد ملی', 'ایمیل', 'دانشکده', 'رشته', 'مقطع', 'سال ورود', 'وضعیت', 'معدل کل'],
      filtered.map((s) => {
        const stats = computeWeightedGpa(enrollments.filter((e) => e.studentId === s.id));
        return [
          s.studentCode,
          s.fullName,
          s.nationalId,
          s.email,
          s.departmentName,
          s.major,
          DEGREE_LABELS[s.degree],
          s.entryYear,
          STUDENT_STATUS_LABELS[s.status],
          stats.gpa !== null ? stats.gpa.toFixed(2) : '-',
        ];
      }),
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          active={tab}
          onChange={setTab}
          items={[
            { key: 'list', label: 'فهرست دانشجویان', count: students.length },
            { key: 'requests', label: 'درخواست‌های ثبت‌نام جدید', count: pendingRequests.length },
          ]}
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#E2E8F0] rounded-lg text-[#475569] hover:bg-[#F8FAFC] whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            خروجی CSV
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#1E3A5F] hover:bg-[#152B47] text-white rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            ثبت‌نام دانشجوی جدید
          </button>
        </div>
      </div>

      {tab === 'list' ? (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="جستجو با نام، شماره دانشجویی یا ایمیل..."
            />
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="h-10 px-3 bg-white border border-[#E2E8F0] rounded-lg text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
            >
              <option value="all">همه دانشکده‌ها</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<Users className="w-6 h-6" />}
              title="دانشجویی یافت نشد"
              description="هنوز پرونده‌ای مطابق جستجو ثبت نشده است. با دکمه بالا اولین دانشجو را ثبت‌نام کنید."
              actionLabel="ثبت‌نام دانشجوی جدید"
              onAction={openCreate}
            />
          ) : (
            <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                    <th className="px-5 py-3 text-right">شماره دانشجویی</th>
                    <th className="px-4 py-3 text-right">نام و نام خانوادگی</th>
                    <th className="px-4 py-3 text-right">دانشکده و رشته</th>
                    <th className="px-4 py-3 text-right">مقطع / ورودی</th>
                    <th className="px-3 py-3 text-center">معدل کل</th>
                    <th className="px-4 py-3 text-right">وضعیت</th>
                    <th className="px-4 py-3 text-left">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => {
                    const stats = computeWeightedGpa(
                      enrollments.filter((e) => e.studentId === s.id),
                    );
                    return (
                      <tr
                        key={s.id}
                        className="border-b border-[#F1F5F9] last:border-b-0 hover:bg-[#F8FAFC] transition-colors"
                      >
                        <td className="px-5 py-3 font-code text-xs text-[#475569]">
                          {s.studentCode}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#0F172A]">{s.fullName}</div>
                          <div className="text-xs text-[#64748B] font-code">{s.email}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-[#0F172A]">{s.major}</div>
                          <div className="text-xs text-[#64748B]">{s.departmentName}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#475569] tabular-nums">
                          {DEGREE_LABELS[s.degree]} · {toPersianDigits(s.entryYear)}
                        </td>
                        <td className="px-3 py-3 text-center font-semibold text-[#1E3A5F] tabular-nums">
                          {formatGpa(stats.gpa)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusText
                            label={STUDENT_STATUS_LABELS[s.status]}
                            tone={statusTone(s.status)}
                          />
                        </td>
                        <td className="px-4 py-3 text-left">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setTranscriptStudent(s)}
                              className="p-1.5 text-[#2563EB] hover:bg-blue-50 rounded-md"
                              title="مشاهده کارنامه"
                            >
                              <FileText className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(s)}
                              className="p-1.5 text-[#475569] hover:bg-[#F1F5F9] rounded-md"
                              title="ویرایش پرونده"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(s)}
                              className="p-1.5 text-[#DC2626] hover:bg-red-50 rounded-md"
                              title="حذف دانشجو"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : requests.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title="درخواست ثبت‌نامی ثبت نشده است"
          description="وقتی کاربران جدید از طریق صفحه ورود درخواست ثبت‌نام ارسال کنند، در این بخش قابل بررسی خواهند بود."
        />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                <th className="px-5 py-3 text-right">نام متقاضی</th>
                <th className="px-4 py-3 text-right">کد ملی / تماس</th>
                <th className="px-4 py-3 text-right">دانشکده و رشته</th>
                <th className="px-4 py-3 text-right">وضعیت</th>
                <th className="px-4 py-3 text-left">اقدام</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr
                  key={r.id}
                  className="border-b border-[#F1F5F9] last:border-b-0"
                >
                  <td className="px-5 py-3">
                    <div className="font-medium text-[#0F172A]">{r.fullName}</div>
                    <div className="text-xs text-[#64748B] font-code">{r.email}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#475569] tabular-nums">
                    <div>{toPersianDigits(r.nationalId)}</div>
                    <div className="text-[#64748B]">{toPersianDigits(r.phone)}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="text-[#0F172A]">{r.major}</div>
                    <div className="text-[#64748B]">
                      {r.departmentName} · {DEGREE_LABELS[r.degree]}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusText
                      label={
                        r.status === 'pending'
                          ? 'در انتظار'
                          : r.status === 'approved'
                            ? 'تاییدشده'
                            : 'ردشده'
                      }
                      tone={
                        r.status === 'pending'
                          ? 'warning'
                          : r.status === 'approved'
                            ? 'success'
                            : 'danger'
                      }
                    />
                  </td>
                  <td className="px-4 py-3 text-left">
                    {r.status === 'pending' ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setApprovingReq(r);
                            setApproveCode(`${getCurrentShamsiYear()}${Math.floor(1000 + Math.random() * 8999)}`);
                            setApproveAdvisor(professors[0]?.fullName || '');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#16A34A] text-white rounded-md hover:bg-[#15803D]"
                        >
                          <Check className="w-3.5 h-3.5" />
                          تایید
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReject(r)}
                          disabled={busy}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white border border-[#E2E8F0] text-[#DC2626] rounded-md hover:bg-red-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          رد
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-[#64748B]">{r.adminNote}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        title={editing ? 'ویرایش پرونده دانشجو' : 'ثبت‌نام دانشجوی جدید'}
        subtitle="ایمیل ثبت‌شده برای ورود خودکار دانشجو به پنل اختصاصی استفاده می‌شود."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                شماره دانشجویی *
              </label>
              <input
                type="text"
                required
                value={form.studentCode}
                onChange={(e) => setForm({ ...form, studentCode: e.target.value })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm font-code focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                نام و نام خانوادگی *
              </label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                ایمیل گوگل دانشجو *
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="student@gmail.com"
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm font-code focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                کد ملی
              </label>
              <input
                type="text"
                value={form.nationalId}
                onChange={(e) => setForm({ ...form, nationalId: e.target.value })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                دانشکده
              </label>
              <select
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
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
              <label className="block text-xs font-medium text-[#475569] mb-1">
                رشته تحصیلی
              </label>
              <input
                type="text"
                value={form.major}
                onChange={(e) => setForm({ ...form, major: e.target.value })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                مقطع
              </label>
              <select
                value={form.degree}
                onChange={(e) => setForm({ ...form, degree: e.target.value as DegreeLevel })}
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
              <label className="block text-xs font-medium text-[#475569] mb-1">
                سال ورود (شمسی)
              </label>
              <input
                type="text"
                value={form.entryYear}
                onChange={(e) => setForm({ ...form, entryYear: e.target.value })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                شماره تماس
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                استاد راهنما
              </label>
              <input
                type="text"
                value={form.advisorName}
                onChange={(e) => setForm({ ...form, advisorName: e.target.value })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                وضعیت تحصیلی
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as StudentStatus })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm bg-white focus:outline-none focus:border-[#2563EB]"
              >
                {Object.values(StudentStatus).map((st) => (
                  <option key={st} value={st}>
                    {STUDENT_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                سقف واحد استثنا (۰ = پیش‌فرض)
              </label>
              <input
                type="number"
                min={0}
                max={30}
                value={form.maxUnitsOverride}
                onChange={(e) => setForm({ ...form, maxUnitsOverride: Number(e.target.value) })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm text-[#475569] border border-[#E2E8F0] rounded-lg hover:bg-[#F8FAFC]"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 text-sm font-medium bg-[#1E3A5F] text-white rounded-lg hover:bg-[#152B47] disabled:opacity-60"
            >
              {busy ? 'در حال ذخیره...' : editing ? 'ذخیره تغییرات' : 'ثبت دانشجو'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Approve Request Modal */}
      <Modal
        open={Boolean(approvingReq)}
        title="تایید درخواست ثبت‌نام دانشجو"
        subtitle={approvingReq ? `${approvingReq.fullName} — ${approvingReq.major}` : ''}
        onClose={() => setApprovingReq(null)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleApprove} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1">
              شماره دانشجویی تخصیص‌یافته
            </label>
            <input
              type="text"
              required
              value={approveCode}
              onChange={(e) => setApproveCode(e.target.value)}
              className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm font-code focus:outline-none focus:border-[#2563EB]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1">
              استاد راهنما
            </label>
            <input
              type="text"
              value={approveAdvisor}
              onChange={(e) => setApproveAdvisor(e.target.value)}
              className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:border-[#2563EB]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setApprovingReq(null)}
              className="px-4 py-2 text-sm border border-[#E2E8F0] rounded-lg"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 text-sm font-medium bg-[#16A34A] text-white rounded-lg hover:bg-[#15803D]"
            >
              {busy ? 'در حال ثبت...' : 'تایید و صدور پرونده'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Student Transcript Modal */}
      <Modal
        open={Boolean(transcriptStudent)}
        title={transcriptStudent ? `کارنامه تحصیلی — ${transcriptStudent.fullName}` : ''}
        onClose={() => setTranscriptStudent(null)}
        maxWidth="max-w-5xl"
      >
        {transcriptStudent && (
          <TranscriptView
            student={transcriptStudent}
            enrollments={enrollments.filter((e) => e.studentId === transcriptStudent.id)}
            terms={terms}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="حذف پرونده دانشجو"
        message={`آیا از حذف پرونده «${deleting?.fullName ?? ''}» مطمئن هستید؟ این عملیات قابل بازگشت نیست.`}
        confirmLabel="حذف قطعی"
        danger
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
