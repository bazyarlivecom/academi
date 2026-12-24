import type { Timestamp } from 'firebase/firestore';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export enum UserRole {
  ADMIN = 'admin',
  PROFESSOR = 'professor',
  STUDENT = 'student',
  PENDING = 'pending',
}

export enum TermStatus {
  UPCOMING = 'upcoming',
  REGISTRATION = 'registration',
  ACTIVE = 'active',
  GRADING = 'grading',
  CLOSED = 'closed',
}

export enum DegreeLevel {
  ASSOCIATE = 'associate',
  BACHELOR = 'bachelor',
  MASTER = 'master',
  PHD = 'phd',
}

export enum AcademicRank {
  INSTRUCTOR = 'instructor',
  ASSISTANT = 'assistant',
  ASSOCIATE = 'associate',
  FULL = 'full',
}

export enum StudentStatus {
  ACTIVE = 'active',
  PROBATION = 'probation',
  LEAVE = 'leave',
  GRADUATED = 'graduated',
}

export enum CourseType {
  SPECIALIZED = 'specialized',
  CORE = 'core',
  GENERAL = 'general',
  ELECTIVE = 'elective',
}

export enum WeekDay {
  SAT = 'sat',
  SUN = 'sun',
  MON = 'mon',
  TUE = 'tue',
  WED = 'wed',
  THU = 'thu',
}

export enum EnrollmentStatus {
  ENROLLED = 'enrolled',
  PASSED = 'passed',
  FAILED = 'failed',
  WITHDRAWN = 'withdrawn',
  INCOMPLETE = 'incomplete',
}

export enum ObjectionStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  REJECTED = 'rejected',
}

export const BOOTSTRAP_ADMIN_EMAIL = 'ms.hakime@gmail.com';
export const UNGRADED_SCORE = -1;

export interface UserAccount {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  profileId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RegistrationRequest {
  id: string;
  requesterUid: string;
  email: string;
  fullName: string;
  nationalId: string;
  phone: string;
  departmentId: string;
  departmentName: string;
  major: string;
  degree: DegreeLevel;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  headName: string;
  building: string;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Term {
  id: string;
  code: string;
  title: string;
  academicYear: string;
  startDate: string;
  endDate: string;
  regStartDate: string;
  regEndDate: string;
  status: TermStatus;
  minUnits: number;
  maxUnits: number;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  departmentId: string;
  departmentName: string;
  theoryUnits: number;
  practicalUnits: number;
  totalUnits: number;
  courseType: CourseType;
  prerequisiteCodes: string[];
  description: string;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Professor {
  id: string;
  professorCode: string;
  fullName: string;
  email: string;
  uid: string;
  rank: AcademicRank;
  departmentId: string;
  departmentName: string;
  specialization: string;
  phone: string;
  office: string;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Student {
  id: string;
  studentCode: string;
  fullName: string;
  nationalId: string;
  email: string;
  uid: string;
  phone: string;
  departmentId: string;
  departmentName: string;
  major: string;
  degree: DegreeLevel;
  entryYear: string;
  advisorName: string;
  status: StudentStatus;
  maxUnitsOverride: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CourseOffering {
  id: string;
  termId: string;
  termTitle: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  groupNumber: string;
  departmentId: string;
  departmentName: string;
  totalUnits: number;
  prerequisiteCodes: string[];
  professorId: string;
  professorName: string;
  capacity: number;
  enrolledCount: number;
  scheduleDay: WeekDay;
  scheduleDay2: string;
  scheduleStart: string;
  scheduleEnd: string;
  classroom: string;
  examDate: string;
  examTime: string;
  gradesLocked: boolean;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Enrollment {
  id: string;
  offeringId: string;
  termId: string;
  termTitle: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  groupNumber: string;
  totalUnits: number;
  studentId: string;
  studentCode: string;
  studentName: string;
  studentUid: string;
  professorId: string;
  professorName: string;
  midtermScore: number;
  projectScore: number;
  finalExamScore: number;
  finalScore: number;
  status: EnrollmentStatus;
  isLocked: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface GradeObjection {
  id: string;
  enrollmentId: string;
  offeringId: string;
  termId: string;
  courseCode: string;
  courseTitle: string;
  studentId: string;
  studentName: string;
  studentUid: string;
  professorId: string;
  professorName: string;
  currentScore: number;
  revisedScore: number;
  reason: string;
  response: string;
  status: ObjectionStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const TERM_STATUS_LABELS: Record<TermStatus, string> = {
  [TermStatus.UPCOMING]: 'پیش‌رو',
  [TermStatus.REGISTRATION]: 'در حال انتخاب واحد',
  [TermStatus.ACTIVE]: 'جاری',
  [TermStatus.GRADING]: 'ثبت نمرات',
  [TermStatus.CLOSED]: 'مختومه',
};

export const DEGREE_LABELS: Record<DegreeLevel, string> = {
  [DegreeLevel.ASSOCIATE]: 'کاردانی',
  [DegreeLevel.BACHELOR]: 'کارشناسی',
  [DegreeLevel.MASTER]: 'کارشناسی ارشد',
  [DegreeLevel.PHD]: 'دکتری تخصصی',
};

export const RANK_LABELS: Record<AcademicRank, string> = {
  [AcademicRank.INSTRUCTOR]: 'مربی',
  [AcademicRank.ASSISTANT]: 'استادیار',
  [AcademicRank.ASSOCIATE]: 'دانشیار',
  [AcademicRank.FULL]: 'استاد تمام',
};

export const STUDENT_STATUS_LABELS: Record<StudentStatus, string> = {
  [StudentStatus.ACTIVE]: 'در حال تحصیل',
  [StudentStatus.PROBATION]: 'مشروط',
  [StudentStatus.LEAVE]: 'مرخصی تحصیلی',
  [StudentStatus.GRADUATED]: 'فارغ‌التحصیل',
};

export const COURSE_TYPE_LABELS: Record<CourseType, string> = {
  [CourseType.SPECIALIZED]: 'تخصصی',
  [CourseType.CORE]: 'اصلی / پایه',
  [CourseType.GENERAL]: 'عمومی',
  [CourseType.ELECTIVE]: 'اختیاری',
};

export const WEEK_DAY_LABELS: Record<WeekDay, string> = {
  [WeekDay.SAT]: 'شنبه',
  [WeekDay.SUN]: 'یکشنبه',
  [WeekDay.MON]: 'دوشنبه',
  [WeekDay.TUE]: 'سه‌شنبه',
  [WeekDay.WED]: 'چهارشنبه',
  [WeekDay.THU]: 'پنج‌شنبه',
};

export const WEEK_DAY_ORDER: WeekDay[] = [
  WeekDay.SAT,
  WeekDay.SUN,
  WeekDay.MON,
  WeekDay.TUE,
  WeekDay.WED,
  WeekDay.THU,
];

export const ENROLLMENT_STATUS_LABELS: Record<EnrollmentStatus, string> = {
  [EnrollmentStatus.ENROLLED]: 'اخذ شده',
  [EnrollmentStatus.PASSED]: 'قبول',
  [EnrollmentStatus.FAILED]: 'مردود',
  [EnrollmentStatus.WITHDRAWN]: 'حذف اضطراری',
  [EnrollmentStatus.INCOMPLETE]: 'ناتمام',
};

export const OBJECTION_STATUS_LABELS: Record<ObjectionStatus, string> = {
  [ObjectionStatus.PENDING]: 'در انتظار بررسی',
  [ObjectionStatus.ACCEPTED]: 'تایید و اصلاح‌شده',
  [ObjectionStatus.REJECTED]: 'رد شده',
};
