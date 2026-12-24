import {
  CourseOffering,
  Enrollment,
  EnrollmentStatus,
  UNGRADED_SCORE,
  WEEK_DAY_LABELS,
  WeekDay,
} from '../types/university';

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return '';
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function toLatinDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
}

export function formatShamsiToday(): string {
  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(new Date());
  } catch {
    return toPersianDigits(new Date().toLocaleDateString('fa-IR'));
  }
}

export function getCurrentShamsiYear(): number {
  try {
    const formatted = new Intl.DateTimeFormat('en-US-u-ca-persian', {
      year: 'numeric',
    }).format(new Date());
    const match = formatted.match(/\d{4}/);
    return match ? Number(match[0]) : 1405;
  } catch {
    return 1405;
  }
}

export function formatScore(score: number): string {
  if (score === UNGRADED_SCORE || score < 0) return '—';
  return toPersianDigits(score.toFixed(2).replace(/\.00$/, ''));
}

export function formatGpa(gpa: number | null): string {
  if (gpa === null || Number.isNaN(gpa)) return '—';
  return toPersianDigits(gpa.toFixed(2));
}

export function computeFinalScore(
  midterm: number,
  project: number,
  finalExam: number,
): number {
  const m = midterm >= 0 ? midterm : 0;
  const p = project >= 0 ? project : 0;
  const f = finalExam >= 0 ? finalExam : 0;
  if (midterm < 0 && project < 0 && finalExam < 0) return UNGRADED_SCORE;
  const total = Math.round((m + p + f) * 100) / 100;
  return Math.min(20, Math.max(0, total));
}

export function computeEnrollmentStatus(
  finalScore: number,
  currentStatus: EnrollmentStatus,
): EnrollmentStatus {
  if (currentStatus === EnrollmentStatus.WITHDRAWN) return EnrollmentStatus.WITHDRAWN;
  if (currentStatus === EnrollmentStatus.INCOMPLETE && finalScore < 0) {
    return EnrollmentStatus.INCOMPLETE;
  }
  if (finalScore < 0) return EnrollmentStatus.ENROLLED;
  return finalScore >= 10 ? EnrollmentStatus.PASSED : EnrollmentStatus.FAILED;
}

export function computeWeightedGpa(enrollments: Enrollment[]): {
  gpa: number | null;
  attemptedUnits: number;
  earnedUnits: number;
  standing: 'ممتاز' | 'عادی' | 'مشروط' | 'نامشخص';
} {
  let weightedSum = 0;
  let gradedUnits = 0;
  let earnedUnits = 0;
  let attemptedUnits = 0;

  for (const e of enrollments) {
    if (e.status === EnrollmentStatus.WITHDRAWN) continue;
    attemptedUnits += e.totalUnits;
    if (
      (e.status === EnrollmentStatus.PASSED ||
        e.status === EnrollmentStatus.FAILED) &&
      e.finalScore >= 0
    ) {
      weightedSum += e.finalScore * e.totalUnits;
      gradedUnits += e.totalUnits;
      if (e.status === EnrollmentStatus.PASSED) {
        earnedUnits += e.totalUnits;
      }
    }
  }

  if (gradedUnits === 0) {
    return { gpa: null, attemptedUnits, earnedUnits, standing: 'نامشخص' };
  }

  const gpa = Math.round((weightedSum / gradedUnits) * 100) / 100;
  const standing = gpa >= 17 ? 'ممتاز' : gpa < 12 ? 'مشروط' : 'عادی';
  return { gpa, attemptedUnits, earnedUnits, standing };
}

export function getAllowedMaxUnits(
  termMaxUnits: number,
  lastTermGpa: number | null,
  overrideUnits: number,
): number {
  if (overrideUnits > 0) return overrideUnits;
  if (lastTermGpa !== null) {
    if (lastTermGpa >= 17) return Math.max(termMaxUnits, 24);
    if (lastTermGpa < 12) return Math.min(termMaxUnits, 14);
  }
  return termMaxUnits;
}

export function timeToMinutes(hhmm: string): number {
  const clean = toLatinDigits(hhmm.trim());
  const parts = clean.split(':');
  if (parts.length !== 2) return 0;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function getOfferingDays(offering: Pick<CourseOffering, 'scheduleDay' | 'scheduleDay2'>): WeekDay[] {
  const days: WeekDay[] = [offering.scheduleDay];
  if (
    offering.scheduleDay2 &&
    offering.scheduleDay2 in WEEK_DAY_LABELS &&
    offering.scheduleDay2 !== offering.scheduleDay
  ) {
    days.push(offering.scheduleDay2 as WeekDay);
  }
  return days;
}

export function formatOfferingSchedule(
  offering: Pick<CourseOffering, 'scheduleDay' | 'scheduleDay2' | 'scheduleStart' | 'scheduleEnd'>,
): string {
  const days = getOfferingDays(offering)
    .map((d) => WEEK_DAY_LABELS[d] ?? d)
    .join(' و ');
  return `${days} · ${toPersianDigits(offering.scheduleStart)} تا ${toPersianDigits(offering.scheduleEnd)}`;
}

export function hasScheduleConflict(
  a: Pick<CourseOffering, 'scheduleDay' | 'scheduleDay2' | 'scheduleStart' | 'scheduleEnd'>,
  b: Pick<CourseOffering, 'scheduleDay' | 'scheduleDay2' | 'scheduleStart' | 'scheduleEnd'>,
): boolean {
  const daysA = getOfferingDays(a);
  const daysB = getOfferingDays(b);
  const sharesDay = daysA.some((d) => daysB.includes(d));
  if (!sharesDay) return false;
  const startA = timeToMinutes(a.scheduleStart);
  const endA = timeToMinutes(a.scheduleEnd);
  const startB = timeToMinutes(b.scheduleStart);
  const endB = timeToMinutes(b.scheduleEnd);
  return startA < endB && startB < endA;
}

export function makeSafeId(prefix: string): string {
  const rnd = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rnd}`;
}

export function clampStr(val: string, max: number): string {
  return val.trim().slice(0, max);
}

export function exportToCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][],
): void {
  const escapeCell = (v: string | number) => {
    const s = String(v ?? '');
    if (/[",\n\r]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const bom = '\uFEFF';
  const csv =
    bom +
    [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join(
      '\r\n',
    );
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
