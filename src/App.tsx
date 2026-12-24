import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  BookMarked,
  BookOpen,
  BookPlus,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  FileText,
  LayoutDashboard,
  MessageSquareWarning,
  Users,
} from 'lucide-react';
import {
  Course,
  CourseOffering,
  Department,
  Enrollment,
  EnrollmentStatus,
  GradeObjection,
  ObjectionStatus,
  Professor,
  RegistrationRequest,
  Student,
  Term,
  UserAccount,
  UserRole,
} from './types/university';
import { auth, googleProvider } from './lib/firebase';
import {
  fetchAllEnrollments,
  fetchAllObjections,
  fetchAllProfessors,
  fetchAllRegistrationRequests,
  fetchAllStudents,
  fetchCourses,
  fetchDepartments,
  fetchMyRegistrationRequest,
  fetchOfferings,
  fetchProfessorEnrollments,
  fetchProfessorObjections,
  fetchStudentEnrollments,
  fetchStudentObjections,
  fetchTerms,
  resolveUserSession,
  seedInitialUniversityData,
} from './lib/db';
import {
  EmptyState,
  ErrorBoundary,
  SkeletonTable,
  ToastProvider,
  useToast,
} from './components/ui/Primitives';
import {
  EmailVerificationView,
  LoginView,
  PendingRegistrationView,
} from './components/auth/LoginView';
import { AppShell, NavItem } from './components/layout/AppShell';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { AdminStudents } from './components/admin/AdminStudents';
import { AdminProfessors } from './components/admin/AdminProfessors';
import { AdminAcademics } from './components/admin/AdminAcademics';
import { AdminOfferings } from './components/admin/AdminOfferings';
import { AdminRegistrations } from './components/admin/AdminRegistrations';
import {
  ProfessorDashboard,
  ProfessorGrading,
  ProfessorObjections,
} from './components/professor/ProfessorViews';
import { StudentDashboard } from './components/student/StudentDashboard';
import { StudentRegistration } from './components/student/StudentRegistration';
import { StudentTranscript } from './components/student/StudentTranscript';
import { WeeklyTimetable } from './components/shared/WeeklyTimetable';

function mapAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'ایمیل یا رمز عبور واردشده نادرست است.';
    case 'auth/email-already-in-use':
      return 'این ایمیل قبلاً ثبت‌نام شده است. از تب «ورود» استفاده کنید.';
    case 'auth/weak-password':
      return 'رمز عبور ضعیف است. لطفاً حداقل ۶ کاراکتر انتخاب کنید.';
    case 'auth/invalid-email':
      return 'قالب نشانی ایمیل نامعتبر است.';
    case 'auth/too-many-requests':
      return 'تعداد تلاش‌های ناموفق بیش از حد مجاز بوده است. دقایقی دیگر تلاش کنید.';
    case 'auth/operation-not-allowed':
      return 'ورود با ایمیل و رمز عبور هنوز در کنسول Firebase فعال نشده است. لطفاً از بخش Authentication → Sign-in method گزینه Email/Password را فعال کنید.';
    case 'auth/popup-closed-by-user':
      return '';
    default:
      return 'خطا در ارتباط با سرویس احراز هویت. لطفاً دوباره تلاش کنید.';
  }
}

function UniversityApp() {
  const { showToast } = useToast();

  // Auth & Session state
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [checkingVerify, setCheckingVerify] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);

  const [account, setAccount] = useState<UserAccount | null>(null);
  const [myProfessor, setMyProfessor] = useState<Professor | null>(null);
  const [myStudent, setMyStudent] = useState<Student | null>(null);
  const [myRequest, setMyRequest] = useState<RegistrationRequest | null>(null);

  // Admin preview mode
  const [previewRole, setPreviewRole] = useState<UserRole>(UserRole.ADMIN);
  const [previewProfId, setPreviewProfId] = useState<string>('');
  const [previewStudentId, setPreviewStudentId] = useState<string>('');

  // Navigation state
  const [adminTab, setAdminTab] = useState('dashboard');
  const [profTab, setProfTab] = useState('dashboard');
  const [profSelectedOfferingId, setProfSelectedOfferingId] = useState<string | undefined>(undefined);
  const [studentTab, setStudentTab] = useState('dashboard');

  // Data stores
  const [loadingData, setLoadingData] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [terms, setTerms] = useState<Term[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [professors, setProfessors] = useState<Professor[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [offerings, setOfferings] = useState<CourseOffering[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [requests, setRequests] = useState<RegistrationRequest[]>([]);
  const [objections, setObjections] = useState<GradeObjection[]>([]);

  const hydrateSession = useCallback(async (user: User) => {
    setLoadingData(true);
    try {
      const res = await resolveUserSession(
        user.uid,
        user.email || '',
        user.displayName || '',
      );
      setAccount(res.account);
      setMyProfessor(res.professor || null);
      setMyStudent(res.student || null);
      setPreviewRole(res.account.role);

      if (res.account.role === UserRole.PENDING) {
        const [depts, existingReq] = await Promise.all([
          fetchDepartments(),
          fetchMyRegistrationRequest(user.uid),
        ]);
        setDepartments(depts);
        setMyRequest(existingReq);
      }
    } catch {
      setAuthError('خطا در احراز هویت و بازیابی نقش کاربری. لطفاً دوباره تلاش کنید.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  // Subscribe to Firebase Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      setAuthError(null);
      if (!user) {
        setAccount(null);
        setMyProfessor(null);
        setMyStudent(null);
        setMyRequest(null);
        setAuthReady(true);
        return;
      }
      if (!user.emailVerified || !user.email) {
        setAccount(null);
        setAuthReady(true);
        return;
      }
      await hydrateSession(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, [hydrateSession]);

  // Load workspace data based on verified role
  const loadWorkspaceData = useCallback(async () => {
    if (!account) return;
    setLoadingData(true);
    try {
      if (account.role === UserRole.ADMIN) {
        const [d, t, c, p, s, o, e, r, obj] = await Promise.all([
          fetchDepartments(),
          fetchTerms(),
          fetchCourses(),
          fetchAllProfessors(),
          fetchAllStudents(),
          fetchOfferings(),
          fetchAllEnrollments(),
          fetchAllRegistrationRequests(),
          fetchAllObjections(),
        ]);
        setDepartments(d);
        setTerms(t);
        setCourses(c);
        setProfessors(p);
        setStudents(s);
        setOfferings(o);
        setEnrollments(e);
        setRequests(r);
        setObjections(obj);
        if (p.length > 0) setPreviewProfId((prev) => prev || p[0].id);
        if (s.length > 0) setPreviewStudentId((prev) => prev || s[0].id);
      } else if (account.role === UserRole.PROFESSOR && myProfessor) {
        const [d, t, o, e, obj] = await Promise.all([
          fetchDepartments(),
          fetchTerms(),
          fetchOfferings(),
          fetchProfessorEnrollments(myProfessor.id),
          fetchProfessorObjections(myProfessor.id),
        ]);
        setDepartments(d);
        setTerms(t);
        setOfferings(o);
        setEnrollments(e);
        setObjections(obj);
      } else if (account.role === UserRole.STUDENT && myStudent) {
        const [d, t, o, e, obj] = await Promise.all([
          fetchDepartments(),
          fetchTerms(),
          fetchOfferings(),
          fetchStudentEnrollments(myStudent.id),
          fetchStudentObjections(myStudent.id),
        ]);
        setDepartments(d);
        setTerms(t);
        setOfferings(o);
        setEnrollments(e);
        setObjections(obj);
      }
    } catch {
      showToast('خطا در بارگذاری اطلاعات از پایگاه داده.', 'error');
    } finally {
      setLoadingData(false);
    }
  }, [account, myProfessor, myStudent, showToast]);

  useEffect(() => {
    if (account && account.role !== UserRole.PENDING) {
      void loadWorkspaceData();
    }
  }, [account, loadWorkspaceData]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = mapAuthError(err);
      if (msg) setAuthError(msg);
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setSigningIn(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailSignUp = async (
    name: string,
    email: string,
    password: string,
  ) => {
    setSigningIn(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      await sendEmailVerification(cred.user);
      setAuthNotice('ایمیل تایید به نشانی شما ارسال شد. لطفاً صندوق ورودی خود را بررسی کنید.');
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handlePasswordReset = async (email: string) => {
    setSigningIn(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await sendPasswordResetEmail(auth, email);
      setAuthNotice('لینک بازنشانی رمز عبور به ایمیل شما ارسال شد.');
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleCheckVerification = async () => {
    if (!auth.currentUser) return;
    setCheckingVerify(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      if (auth.currentUser.emailVerified) {
        setFbUser(auth.currentUser);
        await hydrateSession(auth.currentUser);
      } else {
        setAuthError('ایمیل شما هنوز تایید نشده است. لطفاً لینک ارسال‌شده در ایمیل را باز کنید.');
      }
    } catch {
      setAuthError('خطا در بررسی وضعیت تایید ایمیل.');
    } finally {
      setCheckingVerify(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setResendingVerify(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setAuthNotice('ایمیل تایید مجدداً ارسال شد.');
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setResendingVerify(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setAuthError(null);
    setAuthNotice(null);
    setAdminTab('dashboard');
    setProfTab('dashboard');
    setStudentTab('dashboard');
  };

  const handleSeedSample = async () => {
    setSeeding(true);
    try {
      await seedInitialUniversityData();
      showToast('داده‌های نمونه اولیه دانشگاه با موفقیت ایجاد شدند.');
      await loadWorkspaceData();
    } catch {
      showToast('خطا در ایجاد داده‌های نمونه اولیه.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  // Effective role & entities (supports Admin preview switching)
  const isRealAdmin = account?.role === UserRole.ADMIN;
  const activeRole = isRealAdmin ? previewRole : account?.role || UserRole.PENDING;

  const activeProfessor: Professor | null = useMemo(() => {
    if (!isRealAdmin) return myProfessor;
    return professors.find((p) => p.id === previewProfId) || professors[0] || null;
  }, [isRealAdmin, myProfessor, professors, previewProfId]);

  const activeStudent: Student | null = useMemo(() => {
    if (!isRealAdmin) return myStudent;
    return students.find((s) => s.id === previewStudentId) || students[0] || null;
  }, [isRealAdmin, myStudent, students, previewStudentId]);

  const profOfferings = useMemo(
    () =>
      activeProfessor
        ? offerings.filter((o) => o.professorId === activeProfessor.id)
        : [],
    [offerings, activeProfessor],
  );
  const profEnrollments = useMemo(
    () =>
      activeProfessor
        ? enrollments.filter((e) => e.professorId === activeProfessor.id)
        : [],
    [enrollments, activeProfessor],
  );
  const profObjections = useMemo(
    () =>
      activeProfessor
        ? objections.filter((o) => o.professorId === activeProfessor.id)
        : [],
    [objections, activeProfessor],
  );

  const studentEnrollments = useMemo(
    () =>
      activeStudent
        ? enrollments.filter((e) => e.studentId === activeStudent.id)
        : [],
    [enrollments, activeStudent],
  );
  const studentObjections = useMemo(
    () =>
      activeStudent
        ? objections.filter((o) => o.studentId === activeStudent.id)
        : [],
    [objections, activeStudent],
  );
  const studentActiveOfferings = useMemo(() => {
    const activeTerm =
      terms.find((t) => t.status === 'registration' || t.status === 'active') || terms[0];
    if (!activeTerm) return [];
    const activeIds = new Set(
      studentEnrollments
        .filter((e) => e.termId === activeTerm.id && e.status !== EnrollmentStatus.WITHDRAWN)
        .map((e) => e.offeringId),
    );
    return offerings.filter((o) => activeIds.has(o.id));
  }, [terms, studentEnrollments, offerings]);

  // ---------- Render Guards ----------

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="text-sm text-[#64748B]">در حال آماده‌سازی سامانه دانشگاه...</div>
      </div>
    );
  }

  if (!fbUser) {
    return (
      <LoginView
        onGoogleSignIn={handleGoogleSignIn}
        onEmailSignIn={handleEmailSignIn}
        onEmailSignUp={handleEmailSignUp}
        onPasswordReset={handlePasswordReset}
        signingIn={signingIn}
        error={authError}
        notice={authNotice}
        onClearMessages={() => {
          setAuthError(null);
          setAuthNotice(null);
        }}
      />
    );
  }

  if (!fbUser.emailVerified) {
    return (
      <EmailVerificationView
        email={fbUser.email || ''}
        onCheckVerified={handleCheckVerification}
        onResend={handleResendVerification}
        onSignOut={handleSignOut}
        checking={checkingVerify}
        resending={resendingVerify}
        error={authError}
        notice={authNotice}
      />
    );
  }

  if (!account) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="text-sm text-[#64748B]">در حال بازیابی نقش کاربری...</div>
      </div>
    );
  }

  if (account.role === UserRole.PENDING) {
    return (
      <PendingRegistrationView
        uid={fbUser.uid}
        email={fbUser.email || account.email}
        displayName={fbUser.displayName || account.displayName}
        departments={departments}
        existingRequest={myRequest}
        onSubmitted={(req) => setMyRequest(req)}
        onSignOut={handleSignOut}
      />
    );
  }

  // ---------- Navigation Definitions ----------

  const pendingReqCount = requests.filter((r) => r.status === 'pending').length;
  const pendingObjCount = objections.filter((o) => o.status === ObjectionStatus.PENDING).length;
  const profOpenObjCount = profObjections.filter((o) => o.status === ObjectionStatus.PENDING).length;

  const adminNav: NavItem[] = [
    { key: 'dashboard', label: 'داشبورد آموزش', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'students', label: 'ثبت‌نام و دانشجویان', icon: <Users className="w-4 h-4" />, badge: pendingReqCount },
    { key: 'professors', label: 'اساتید و هیئت علمی', icon: <BookOpen className="w-4 h-4" /> },
    { key: 'academics', label: 'ترم، دروس و دانشکده', icon: <BookMarked className="w-4 h-4" /> },
    { key: 'offerings', label: 'ارائه دروس در ترم', icon: <CalendarClock className="w-4 h-4" /> },
    { key: 'registrations', label: 'انتخاب واحد و نمرات', icon: <ClipboardList className="w-4 h-4" />, badge: pendingObjCount },
  ];

  const profNav: NavItem[] = [
    { key: 'dashboard', label: 'میز کار تدریس', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'grading', label: 'لیست کلاس و ثبت نمرات', icon: <ClipboardCheck className="w-4 h-4" /> },
    { key: 'objections', label: 'اعتراضات نمرات', icon: <MessageSquareWarning className="w-4 h-4" />, badge: profOpenObjCount },
    { key: 'schedule', label: 'برنامه هفتگی تدریس', icon: <CalendarDays className="w-4 h-4" /> },
  ];

  const stuNav: NavItem[] = [
    { key: 'dashboard', label: 'داشبورد تحصیلی', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'register', label: 'انتخاب واحد', icon: <BookPlus className="w-4 h-4" /> },
    { key: 'schedule', label: 'برنامه هفتگی', icon: <CalendarDays className="w-4 h-4" /> },
    { key: 'transcript', label: 'نمرات و کارنامه', icon: <FileText className="w-4 h-4" /> },
  ];

  const navItems =
    activeRole === UserRole.ADMIN
      ? adminNav
      : activeRole === UserRole.PROFESSOR
        ? profNav
        : stuNav;

  const activeKey =
    activeRole === UserRole.ADMIN
      ? adminTab
      : activeRole === UserRole.PROFESSOR
        ? profTab
        : studentTab;

  const pageTitle =
    navItems.find((n) => n.key === activeKey)?.label || 'داشبورد';

  const onSelectNav = (key: string) => {
    if (activeRole === UserRole.ADMIN) setAdminTab(key);
    else if (activeRole === UserRole.PROFESSOR) setProfTab(key);
    else setStudentTab(key);
  };

  // Optional record selector inside header when Admin previews Professor/Student
  const headerAction =
    isRealAdmin && activeRole === UserRole.PROFESSOR && professors.length > 0 ? (
      <select
        value={activeProfessor?.id || ''}
        onChange={(e) => setPreviewProfId(e.target.value)}
        className="h-9 px-2.5 text-xs bg-white border border-[#E2E8F0] rounded-lg max-w-[180px]"
        aria-label="انتخاب استاد برای پیش‌نمایش"
      >
        {professors.map((p) => (
          <option key={p.id} value={p.id}>
            {p.fullName}
          </option>
        ))}
      </select>
    ) : isRealAdmin && activeRole === UserRole.STUDENT && students.length > 0 ? (
      <select
        value={activeStudent?.id || ''}
        onChange={(e) => setPreviewStudentId(e.target.value)}
        className="h-9 px-2.5 text-xs bg-white border border-[#E2E8F0] rounded-lg max-w-[180px]"
        aria-label="انتخاب دانشجو برای پیش‌نمایش"
      >
        {students.map((s) => (
          <option key={s.id} value={s.id}>
            {s.fullName}
          </option>
        ))}
      </select>
    ) : undefined;

  return (
    <AppShell
      brandRole={activeRole}
      userDisplayName={
        activeRole === UserRole.PROFESSOR && activeProfessor
          ? activeProfessor.fullName
          : activeRole === UserRole.STUDENT && activeStudent
            ? activeStudent.fullName
            : account.displayName
      }
      userSubtitle={account.email}
      navItems={navItems}
      activeKey={activeKey}
      onSelectNav={onSelectNav}
      pageTitle={pageTitle}
      onSignOut={handleSignOut}
      isRealAdmin={isRealAdmin}
      previewRole={previewRole}
      onChangePreviewRole={(role) => setPreviewRole(role)}
      headerAction={headerAction}
    >
      {loadingData ? (
        <div className="space-y-4">
          <SkeletonTable rows={5} cols={5} />
        </div>
      ) : activeRole === UserRole.ADMIN ? (
        <>
          {adminTab === 'dashboard' && (
            <AdminDashboard
              departments={departments}
              terms={terms}
              courses={courses}
              professors={professors}
              students={students}
              offerings={offerings}
              enrollments={enrollments}
              requests={requests}
              objections={objections}
              onNavigate={setAdminTab}
              onSeedSample={handleSeedSample}
              seeding={seeding}
            />
          )}
          {adminTab === 'students' && (
            <AdminStudents
              students={students}
              departments={departments}
              professors={professors}
              requests={requests}
              enrollments={enrollments}
              terms={terms}
              onReload={loadWorkspaceData}
            />
          )}
          {adminTab === 'professors' && (
            <AdminProfessors
              professors={professors}
              departments={departments}
              offerings={offerings}
              onReload={loadWorkspaceData}
            />
          )}
          {adminTab === 'academics' && (
            <AdminAcademics
              departments={departments}
              terms={terms}
              courses={courses}
              onReload={loadWorkspaceData}
            />
          )}
          {adminTab === 'offerings' && (
            <AdminOfferings
              offerings={offerings}
              terms={terms}
              courses={courses}
              professors={professors}
              enrollments={enrollments}
              onReload={loadWorkspaceData}
            />
          )}
          {adminTab === 'registrations' && (
            <AdminRegistrations
              students={students}
              terms={terms}
              offerings={offerings}
              enrollments={enrollments}
              objections={objections}
              onReload={loadWorkspaceData}
            />
          )}
        </>
      ) : activeRole === UserRole.PROFESSOR ? (
        !activeProfessor ? (
          <EmptyState
            icon={<BookOpen className="w-6 h-6" />}
            title="پرونده استادی برای پیش‌نمایش یافت نشد"
            description="ابتدا از پنل مدیریت آموزش حداقل یک استاد تعریف کنید یا داده‌های نمونه را بارگذاری نمایید."
          />
        ) : (
          <>
            {profTab === 'dashboard' && (
              <ProfessorDashboard
                professor={activeProfessor}
                offerings={profOfferings}
                enrollments={profEnrollments}
                objections={profObjections}
                onSelectOfferingForGrading={(offeringId) => {
                  setProfSelectedOfferingId(offeringId);
                  setProfTab('grading');
                }}
              />
            )}
            {profTab === 'grading' && (
              <ProfessorGrading
                offerings={profOfferings}
                enrollments={profEnrollments}
                initialOfferingId={profSelectedOfferingId}
                onReload={loadWorkspaceData}
              />
            )}
            {profTab === 'objections' && (
              <ProfessorObjections
                objections={profObjections}
                enrollments={profEnrollments}
                onReload={loadWorkspaceData}
              />
            )}
            {profTab === 'schedule' && (
              <WeeklyTimetable
                offerings={profOfferings}
                subtitle="برنامه هفتگی تدریس"
              />
            )}
          </>
        )
      ) : !activeStudent ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title="پرونده دانشجویی برای پیش‌نمایش یافت نشد"
          description="ابتدا از پنل مدیریت آموزش حداقل یک دانشجو ثبت کنید یا داده‌های نمونه را بارگذاری نمایید."
        />
      ) : (
        <>
          {studentTab === 'dashboard' && (
            <StudentDashboard
              student={activeStudent}
              terms={terms}
              offerings={offerings}
              enrollments={studentEnrollments}
              onNavigate={setStudentTab}
            />
          )}
          {studentTab === 'register' && (
            <StudentRegistration
              student={activeStudent}
              terms={terms}
              departments={departments}
              offerings={offerings}
              enrollments={studentEnrollments}
              isAdminPreview={isRealAdmin}
              onReload={loadWorkspaceData}
            />
          )}
          {studentTab === 'schedule' && (
            <WeeklyTimetable
              offerings={studentActiveOfferings}
              subtitle="برنامه هفتگی دروس اخذشده در ترم جاری"
            />
          )}
          {studentTab === 'transcript' && (
            <StudentTranscript
              student={activeStudent}
              studentUid={activeStudent.uid || fbUser.uid}
              enrollments={studentEnrollments}
              terms={terms}
              objections={studentObjections}
              onReload={loadWorkspaceData}
            />
          )}
        </>
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <UniversityApp />
      </ToastProvider>
    </ErrorBoundary>
  );
}
