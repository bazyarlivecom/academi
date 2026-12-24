import { useMemo, useState } from 'react';
import { BookOpen, Edit3, Plus, Trash2 } from 'lucide-react';
import {
  AcademicRank,
  CourseOffering,
  Department,
  Professor,
  RANK_LABELS,
} from '../../types/university';
import { deleteProfessor, saveProfessor } from '../../lib/db';
import { toPersianDigits } from '../../lib/shamsi';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  SearchInput,
  useToast,
} from '../ui/Primitives';

export function AdminProfessors({
  professors,
  departments,
  offerings,
  onReload,
}: {
  professors: Professor[];
  departments: Department[];
  offerings: CourseOffering[];
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [rankFilter, setRankFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Professor | null>(null);
  const [deleting, setDeleting] = useState<Professor | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    professorCode: '',
    fullName: '',
    email: '',
    rank: AcademicRank.ASSISTANT,
    departmentId: departments[0]?.id || '',
    specialization: '',
    phone: '',
    office: '',
  });

  const filtered = useMemo(() => {
    return professors.filter((p) => {
      if (rankFilter !== 'all' && p.rank !== rankFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.professorCode.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.specialization.toLowerCase().includes(q)
      );
    });
  }, [professors, rankFilter, search]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      professorCode: `P-${Math.floor(4000 + Math.random() * 5999)}`,
      fullName: '',
      email: '',
      rank: AcademicRank.ASSISTANT,
      departmentId: departments[0]?.id || '',
      specialization: '',
      phone: '',
      office: '',
    });
    setModalOpen(true);
  };

  const openEdit = (p: Professor) => {
    setEditing(p);
    setForm({
      professorCode: p.professorCode,
      fullName: p.fullName,
      email: p.email,
      rank: p.rank,
      departmentId: p.departmentId,
      specialization: p.specialization,
      phone: p.phone,
      office: p.office,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.email.trim()) {
      showToast('نام استاد و ایمیل سازمانی الزامی هستند.', 'error');
      return;
    }
    const dept = departments.find((d) => d.id === form.departmentId);
    setBusy(true);
    try {
      await saveProfessor(
        {
          ...form,
          uid: editing?.uid || '',
          departmentName: dept?.name || editing?.departmentName || 'عمومی',
          isActive: true,
        },
        editing?.id,
      );
      showToast(editing ? 'اطلاعات استاد به‌روزرسانی شد.' : 'استاد جدید با موفقیت ثبت شد.');
      setModalOpen(false);
      await onReload();
    } catch {
      showToast('خطا در ذخیره اطلاعات استاد.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteProfessor(deleting.id);
      showToast('پرونده استاد حذف شد.');
      setDeleting(null);
      await onReload();
    } catch {
      showToast('خطا در حذف استاد.', 'error');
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
            placeholder="جستجو با نام، کد استادی یا تخصص..."
          />
          <select
            value={rankFilter}
            onChange={(e) => setRankFilter(e.target.value)}
            className="h-10 px-3 bg-white border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:border-[#2563EB]"
          >
            <option value="all">همه مراتب علمی</option>
            {Object.values(AcademicRank).map((r) => (
              <option key={r} value={r}>
                {RANK_LABELS[r]}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#1E3A5F] hover:bg-[#152B47] text-white rounded-lg transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          افزودن استاد جدید
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-6 h-6" />}
          title="استادی ثبت نشده است"
          description="با ثبت ایمیل گوگل اساتید، آن‌ها می‌توانند به‌صورت خودکار وارد پنل اساتید شده و نمرات کلاس‌های خود را ثبت کنند."
          actionLabel="افزودن استاد جدید"
          onAction={openCreate}
        />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
          <table className="w-full min-w-[780px] text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                <th className="px-5 py-3 text-right">کد استادی</th>
                <th className="px-4 py-3 text-right">نام و ایمیل ورود</th>
                <th className="px-4 py-3 text-right">مرتبه علمی</th>
                <th className="px-4 py-3 text-right">دانشکده و تخصص</th>
                <th className="px-3 py-3 text-center">تعداد کلاس‌ها</th>
                <th className="px-4 py-3 text-right">اتاق / تماس</th>
                <th className="px-4 py-3 text-left">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const classCount = offerings.filter((o) => o.professorId === p.id).length;
                return (
                  <tr
                    key={p.id}
                    className="border-b border-[#F1F5F9] last:border-b-0 hover:bg-[#F8FAFC] transition-colors"
                  >
                    <td className="px-5 py-3 font-code text-xs text-[#475569]">
                      {p.professorCode}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#0F172A]">{p.fullName}</div>
                      <div className="text-xs text-[#64748B] font-code">{p.email}</div>
                    </td>
                    <td className="px-4 py-3 text-[#475569]">
                      {RANK_LABELS[p.rank]}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[#0F172A]">{p.departmentName}</div>
                      <div className="text-xs text-[#64748B]">{p.specialization || '—'}</div>
                    </td>
                    <td className="px-3 py-3 text-center font-semibold text-[#1E3A5F] tabular-nums">
                      {toPersianDigits(classCount)}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748B] tabular-nums">
                      <div>{p.office || '—'}</div>
                      <div>{toPersianDigits(p.phone)}</div>
                    </td>
                    <td className="px-4 py-3 text-left">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="p-1.5 text-[#475569] hover:bg-[#F1F5F9] rounded-md"
                          title="ویرایش"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(p)}
                          className="p-1.5 text-[#DC2626] hover:bg-red-50 rounded-md"
                          title="حذف"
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

      <Modal
        open={modalOpen}
        title={editing ? 'ویرایش پرونده استاد' : 'افزودن استاد جدید'}
        subtitle="پس از ثبت ایمیل گوگل استاد، ورود او به پنل تدریس به‌صورت خودکار انجام می‌شود."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">کد استادی *</label>
              <input
                type="text"
                required
                value={form.professorCode}
                onChange={(e) => setForm({ ...form, professorCode: e.target.value })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm font-code focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">نام و نام خانوادگی *</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">ایمیل گوگل استاد *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm font-code focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">مرتبه علمی</label>
              <select
                value={form.rank}
                onChange={(e) => setForm({ ...form, rank: e.target.value as AcademicRank })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm bg-white focus:outline-none focus:border-[#2563EB]"
              >
                {Object.values(AcademicRank).map((r) => (
                  <option key={r} value={r}>
                    {RANK_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">دانشکده</label>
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
              <label className="block text-xs font-medium text-[#475569] mb-1">تخصص</label>
              <input
                type="text"
                value={form.specialization}
                onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">شماره تماس</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">اتاق / دفتر</label>
              <input
                type="text"
                value={form.office}
                onChange={(e) => setForm({ ...form, office: e.target.value })}
                className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm border border-[#E2E8F0] rounded-lg"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 text-sm font-medium bg-[#1E3A5F] text-white rounded-lg hover:bg-[#152B47]"
            >
              {busy ? 'در حال ذخیره...' : editing ? 'ذخیره تغییرات' : 'ثبت استاد'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="حذف پرونده استاد"
        message={`آیا از حذف «${deleting?.fullName ?? ''}» مطمئن هستید؟`}
        confirmLabel="حذف قطعی"
        danger
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
