import { CalendarDays } from 'lucide-react';
import {
  CourseOffering,
  WEEK_DAY_LABELS,
  WEEK_DAY_ORDER,
} from '../../types/university';
import { getOfferingDays, timeToMinutes, toPersianDigits } from '../../lib/shamsi';
import { EmptyState } from '../ui/Primitives';

const TIME_SLOTS = [
  { start: '08:00', end: '09:30' },
  { start: '10:00', end: '11:30' },
  { start: '12:00', end: '13:30' },
  { start: '14:00', end: '15:30' },
  { start: '16:00', end: '17:30' },
  { start: '18:00', end: '19:30' },
];

export function WeeklyTimetable({
  offerings,
  subtitle = 'نمای هفتگی کلاس‌ها بر اساس روز و ساعت',
  emptyTitle = 'برنامه‌ای برای نمایش وجود ندارد',
  emptyDescription = 'پس از اخذ یا تخصیص درس در ترم جاری، برنامه هفتگی به‌صورت خودکار در این جدول چیده می‌شود.',
}: {
  offerings: CourseOffering[];
  subtitle?: string;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (offerings.length === 0) {
    return (
      <EmptyState
        icon={<CalendarDays className="w-6 h-6" />}
        title={emptyTitle}
        description={emptyDescription}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <p className="text-sm text-[#64748B]">{subtitle}</p>
        <span className="text-xs text-[#64748B] tabular-nums">
          مجموع کلاس‌ها: {toPersianDigits(offerings.length)} درس
        </span>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
        <table className="w-full min-w-[780px] border-collapse">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
              <th className="w-28 px-4 py-3 text-right text-xs font-semibold text-[#475569] border-l border-[#E2E8F0]">
                روز / ساعت
              </th>
              {TIME_SLOTS.map((slot) => (
                <th
                  key={slot.start}
                  className="px-3 py-3 text-center text-xs font-semibold text-[#475569] border-l border-[#E2E8F0] last:border-l-0 tabular-nums"
                >
                  {toPersianDigits(slot.start)} تا {toPersianDigits(slot.end)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {WEEK_DAY_ORDER.map((day) => (
              <tr
                key={day}
                className="border-b border-[#E2E8F0] last:border-b-0"
              >
                <th className="px-4 py-4 text-right text-xs font-semibold text-[#0F172A] bg-[#F8FAFC] border-l border-[#E2E8F0] whitespace-nowrap">
                  {WEEK_DAY_LABELS[day]}
                </th>
                {TIME_SLOTS.map((slot) => {
                  const slotStart = timeToMinutes(slot.start);
                  const slotEnd = timeToMinutes(slot.end);
                  const matches = offerings.filter((off) => {
                    const days = getOfferingDays(off);
                    if (!days.includes(day)) return false;
                    const oStart = timeToMinutes(off.scheduleStart);
                    const oEnd = timeToMinutes(off.scheduleEnd);
                    return oStart < slotEnd && slotStart < oEnd;
                  });
                  return (
                    <td
                      key={`${day}_${slot.start}`}
                      className="p-2 align-top border-l border-[#E2E8F0] last:border-l-0 min-h-[76px]"
                    >
                      <div className="space-y-1.5">
                        {matches.map((off) => (
                          <div
                            key={off.id}
                            className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg p-2.5 text-right"
                          >
                            <div className="text-xs font-semibold text-[#1E3A5F] leading-snug">
                              {off.courseTitle}
                            </div>
                            <div className="text-[11px] text-[#475569] mt-1 tabular-nums">
                              {off.courseCode} · گروه {toPersianDigits(off.groupNumber)}
                            </div>
                            <div className="text-[11px] text-[#64748B] mt-0.5 truncate">
                              {off.classroom} · {off.professorName}
                            </div>
                          </div>
                        ))}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
