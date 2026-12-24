import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AcademicRank,
  BOOTSTRAP_ADMIN_EMAIL,
  Course,
  CourseOffering,
  CourseType,
  DegreeLevel,
  Department,
  Enrollment,
  EnrollmentStatus,
  GradeObjection,
  ObjectionStatus,
  OperationType,
  Professor,
  RegistrationRequest,
  Student,
  StudentStatus,
  Term,
  TermStatus,
  UNGRADED_SCORE,
  UserAccount,
  UserRole,
  WeekDay,
} from '../types/university';
import { auth, db, handleFirestoreError } from './firebase';
import {
  clampStr,
  computeEnrollmentStatus,
  computeFinalScore,
  makeSafeId,
} from './shamsi';

function mapDocs<T>(docs: { id: string; data: () => Record<string, unknown> }[]): T[] {
  return docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
}

// ---------- Auth & Role Resolution ----------

export async function resolveUserSession(
  uid: string,
  rawEmail: string,
  displayName: string,
): Promise<{
  account: UserAccount;
  professor?: Professor;
  student?: Student;
}> {
  const email = rawEmail.trim().toLowerCase();
  const safeName = clampStr(displayName || email.split('@')[0] || 'کاربر', 120);

  // 1. Check Admin (bootstrap email or admins/{uid})
  let isAdminUser = email === BOOTSTRAP_ADMIN_EMAIL;
  if (!isAdminUser) {
    try {
      const adminSnap = await getDoc(doc(db, 'admins', uid));
      isAdminUser = adminSnap.exists();
    } catch {
      isAdminUser = false;
    }
  }

  if (isAdminUser) {
    const account = await upsertUserAccount(uid, email, safeName, UserRole.ADMIN, uid);
    return { account };
  }

  // 2. Check Professor by verified email
  try {
    const profQ = query(
      collection(db, 'professors'),
      where('email', '==', email),
      limit(1),
    );
    const profSnap = await getDocs(profQ);
    if (!profSnap.empty) {
      const profDoc = profSnap.docs[0];
      const professor = { id: profDoc.id, ...profDoc.data() } as Professor;
      if (!professor.uid) {
        try {
          await updateDoc(doc(db, 'professors', professor.id), {
            uid,
            updatedAt: serverTimestamp(),
          });
          professor.uid = uid;
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `professors/${professor.id}`);
        }
      }
      const account = await upsertUserAccount(
        uid,
        email,
        professor.fullName || safeName,
        UserRole.PROFESSOR,
        professor.id,
      );
      return { account, professor };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'professors');
  }

  // 3. Check Student by verified email
  try {
    const stuQ = query(
      collection(db, 'students'),
      where('email', '==', email),
      limit(1),
    );
    const stuSnap = await getDocs(stuQ);
    if (!stuSnap.empty) {
      const stuDoc = stuSnap.docs[0];
      const student = { id: stuDoc.id, ...stuDoc.data() } as Student;
      if (!student.uid) {
        try {
          await updateDoc(doc(db, 'students', student.id), {
            uid,
            updatedAt: serverTimestamp(),
          });
          student.uid = uid;
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `students/${student.id}`);
        }
      }
      const account = await upsertUserAccount(
        uid,
        email,
        student.fullName || safeName,
        UserRole.STUDENT,
        student.id,
      );
      return { account, student };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'students');
  }

  // 4. Fallback: Pending user (can submit student registration request)
  const account = await upsertUserAccount(uid, email, safeName, UserRole.PENDING, '');
  return { account };
}

async function upsertUserAccount(
  uid: string,
  email: string,
  displayName: string,
  role: UserRole,
  profileId: string,
): Promise<UserAccount> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const prev = existingSnap.data() as Omit<UserAccount, 'id'>;
      if (prev.role !== role || prev.profileId !== profileId || prev.displayName !== displayName) {
        await updateDoc(ref, {
          displayName: clampStr(displayName, 120),
          role,
          profileId: clampStr(profileId, 128),
          updatedAt: serverTimestamp(),
        });
      }
      return {
        id: uid,
        ...prev,
        displayName: clampStr(displayName, 120),
        role,
        profileId: clampStr(profileId, 128),
      };
    }
    const payload = {
      uid,
      email: clampStr(email.toLowerCase(), 160),
      displayName: clampStr(displayName, 120),
      role,
      profileId: clampStr(profileId, 128),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      id: uid,
      uid,
      email: payload.email,
      displayName: payload.displayName,
      role,
      profileId: payload.profileId,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---------- Catalog Reads ----------

export async function fetchDepartments(): Promise<Department[]> {
  try {
    const q = query(
      collection(db, 'departments'),
      where('isActive', '==', true),
      limit(100),
    );
    const snap = await getDocs(q);
    return mapDocs<Department>(snap.docs).sort((a, b) => a.code.localeCompare(b.code, 'fa'));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'departments');
  }
}

export async function fetchTerms(): Promise<Term[]> {
  try {
    const q = query(
      collection(db, 'terms'),
      where('isActive', '==', true),
      limit(50),
    );
    const snap = await getDocs(q);
    return mapDocs<Term>(snap.docs).sort((a, b) => b.code.localeCompare(a.code));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'terms');
  }
}

export async function fetchCourses(): Promise<Course[]> {
  try {
    const q = query(
      collection(db, 'courses'),
      where('isActive', '==', true),
      limit(200),
    );
    const snap = await getDocs(q);
    return mapDocs<Course>(snap.docs).sort((a, b) => a.code.localeCompare(b.code));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'courses');
  }
}

export async function fetchOfferings(termId?: string): Promise<CourseOffering[]> {
  try {
    const constraints = termId
      ? [where('isActive', '==', true), where('termId', '==', termId), limit(200)]
      : [where('isActive', '==', true), limit(250)];
    const q = query(collection(db, 'courseOfferings'), ...constraints);
    const snap = await getDocs(q);
    return mapDocs<CourseOffering>(snap.docs).sort((a, b) =>
      a.courseCode.localeCompare(b.courseCode),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'courseOfferings');
  }
}

// ---------- Admin Reads ----------

export async function fetchAllStudents(): Promise<Student[]> {
  try {
    const q = query(collection(db, 'students'), limit(250));
    const snap = await getDocs(q);
    return mapDocs<Student>(snap.docs).sort((a, b) =>
      a.studentCode.localeCompare(b.studentCode),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'students');
  }
}

export async function fetchAllProfessors(): Promise<Professor[]> {
  try {
    const q = query(collection(db, 'professors'), limit(150));
    const snap = await getDocs(q);
    return mapDocs<Professor>(snap.docs).sort((a, b) =>
      a.professorCode.localeCompare(b.professorCode),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'professors');
  }
}

export async function fetchAllRegistrationRequests(): Promise<RegistrationRequest[]> {
  try {
    const q = query(collection(db, 'registrationRequests'), limit(100));
    const snap = await getDocs(q);
    return mapDocs<RegistrationRequest>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'registrationRequests');
  }
}

export async function fetchMyRegistrationRequest(uid: string): Promise<RegistrationRequest | null> {
  try {
    const q = query(
      collection(db, 'registrationRequests'),
      where('requesterUid', '==', uid),
      limit(1),
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return { id: snap.docs[0].id, ...snap.docs[0].data() } as RegistrationRequest;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'registrationRequests');
  }
}

export async function fetchAllEnrollments(): Promise<Enrollment[]> {
  try {
    const q = query(collection(db, 'enrollments'), limit(500));
    const snap = await getDocs(q);
    return mapDocs<Enrollment>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'enrollments');
  }
}

export async function fetchStudentEnrollments(studentId: string): Promise<Enrollment[]> {
  try {
    const q = query(
      collection(db, 'enrollments'),
      where('studentId', '==', studentId),
      limit(200),
    );
    const snap = await getDocs(q);
    return mapDocs<Enrollment>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'enrollments');
  }
}

export async function fetchProfessorEnrollments(professorId: string): Promise<Enrollment[]> {
  try {
    const q = query(
      collection(db, 'enrollments'),
      where('professorId', '==', professorId),
      limit(300),
    );
    const snap = await getDocs(q);
    return mapDocs<Enrollment>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'enrollments');
  }
}

export async function fetchAllObjections(): Promise<GradeObjection[]> {
  try {
    const q = query(collection(db, 'gradeObjections'), limit(200));
    const snap = await getDocs(q);
    return mapDocs<GradeObjection>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'gradeObjections');
  }
}

export async function fetchStudentObjections(studentId: string): Promise<GradeObjection[]> {
  try {
    const q = query(
      collection(db, 'gradeObjections'),
      where('studentId', '==', studentId),
      limit(100),
    );
    const snap = await getDocs(q);
    return mapDocs<GradeObjection>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'gradeObjections');
  }
}

export async function fetchProfessorObjections(professorId: string): Promise<GradeObjection[]> {
  try {
    const q = query(
      collection(db, 'gradeObjections'),
      where('professorId', '==', professorId),
      limit(150),
    );
    const snap = await getDocs(q);
    return mapDocs<GradeObjection>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'gradeObjections');
  }
}

// ---------- Department CRUD ----------

export async function saveDepartment(
  data: Omit<Department, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || makeSafeId('dept');
  const path = `departments/${id}`;
  try {
    if (existingId) {
      await updateDoc(doc(db, 'departments', id), {
        code: clampStr(data.code, 32),
        name: clampStr(data.name, 120),
        headName: clampStr(data.headName, 120),
        building: clampStr(data.building, 120),
        isActive: Boolean(data.isActive),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'departments', id), {
        code: clampStr(data.code, 32),
        name: clampStr(data.name, 120),
        headName: clampStr(data.headName, 120),
        building: clampStr(data.building, 120),
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteDepartment(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'departments', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `departments/${id}`);
  }
}

// ---------- Term CRUD ----------

export async function saveTerm(
  data: Omit<Term, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || makeSafeId('term');
  const path = `terms/${id}`;
  const clean = {
    code: clampStr(data.code, 32),
    title: clampStr(data.title, 120),
    academicYear: clampStr(data.academicYear, 32),
    startDate: clampStr(data.startDate, 20),
    endDate: clampStr(data.endDate, 20),
    regStartDate: clampStr(data.regStartDate, 20),
    regEndDate: clampStr(data.regEndDate, 20),
    status: data.status,
    minUnits: Math.min(30, Math.max(0, Number(data.minUnits) || 0)),
    maxUnits: Math.min(30, Math.max(1, Number(data.maxUnits) || 20)),
    isActive: true,
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'terms', id), {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'terms', id), {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteTerm(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'terms', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `terms/${id}`);
  }
}

// ---------- Course CRUD ----------

export async function saveCourse(
  data: Omit<Course, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || makeSafeId('crs');
  const path = `courses/${id}`;
  const theory = Math.min(10, Math.max(0, Number(data.theoryUnits) || 0));
  const practical = Math.min(10, Math.max(0, Number(data.practicalUnits) || 0));
  const total = Math.min(12, Math.max(1, theory + practical || Number(data.totalUnits) || 1));
  const prereqs = data.prerequisiteCodes
    .map((s) => clampStr(s, 32))
    .filter(Boolean)
    .slice(0, 8);

  const clean = {
    code: clampStr(data.code, 32),
    title: clampStr(data.title, 140),
    departmentId: clampStr(data.departmentId, 128),
    departmentName: clampStr(data.departmentName, 120),
    theoryUnits: theory,
    practicalUnits: practical,
    totalUnits: total,
    courseType: data.courseType,
    prerequisiteCodes: prereqs,
    description: clampStr(data.description, 500),
    isActive: true,
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'courses', id), { ...clean, updatedAt: serverTimestamp() });
    } else {
      await setDoc(doc(db, 'courses', id), {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteCourse(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'courses', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `courses/${id}`);
  }
}

// ---------- Professor CRUD ----------

export async function saveProfessor(
  data: Omit<Professor, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || makeSafeId('prof');
  const path = `professors/${id}`;
  const clean = {
    professorCode: clampStr(data.professorCode, 32),
    fullName: clampStr(data.fullName, 120),
    email: clampStr(data.email.toLowerCase(), 160),
    uid: clampStr(data.uid || '', 128),
    rank: data.rank,
    departmentId: clampStr(data.departmentId, 128),
    departmentName: clampStr(data.departmentName, 120),
    specialization: clampStr(data.specialization, 140),
    phone: clampStr(data.phone, 30),
    office: clampStr(data.office, 80),
    isActive: true,
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'professors', id), { ...clean, updatedAt: serverTimestamp() });
    } else {
      await setDoc(doc(db, 'professors', id), {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteProfessor(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'professors', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `professors/${id}`);
  }
}

// ---------- Student CRUD ----------

export async function saveStudent(
  data: Omit<Student, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || makeSafeId('stu');
  const path = `students/${id}`;
  const clean = {
    studentCode: clampStr(data.studentCode, 32),
    fullName: clampStr(data.fullName, 120),
    nationalId: clampStr(data.nationalId, 20),
    email: clampStr(data.email.toLowerCase(), 160),
    uid: clampStr(data.uid || '', 128),
    phone: clampStr(data.phone, 30),
    departmentId: clampStr(data.departmentId, 128),
    departmentName: clampStr(data.departmentName, 120),
    major: clampStr(data.major, 120),
    degree: data.degree,
    entryYear: clampStr(data.entryYear, 10),
    advisorName: clampStr(data.advisorName, 120),
    status: data.status,
    maxUnitsOverride: Math.min(30, Math.max(0, Number(data.maxUnitsOverride) || 0)),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'students', id), { ...clean, updatedAt: serverTimestamp() });
    } else {
      await setDoc(doc(db, 'students', id), {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteStudent(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'students', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `students/${id}`);
  }
}

// ---------- Registration Requests ----------

export async function submitRegistrationRequest(data: {
  requesterUid: string;
  email: string;
  fullName: string;
  nationalId: string;
  phone: string;
  departmentId: string;
  departmentName: string;
  major: string;
  degree: DegreeLevel;
}): Promise<string> {
  const id = makeSafeId('req');
  try {
    await setDoc(doc(db, 'registrationRequests', id), {
      requesterUid: data.requesterUid,
      email: clampStr(data.email.toLowerCase(), 160),
      fullName: clampStr(data.fullName, 120),
      nationalId: clampStr(data.nationalId, 20),
      phone: clampStr(data.phone, 30),
      departmentId: clampStr(data.departmentId, 128),
      departmentName: clampStr(data.departmentName, 120),
      major: clampStr(data.major, 120),
      degree: data.degree,
      status: 'pending',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `registrationRequests/${id}`);
  }
}

export async function approveRegistrationRequest(
  req: RegistrationRequest,
  studentCode: string,
  entryYear: string,
  advisorName: string,
): Promise<string> {
  const studentId = makeSafeId('stu');
  const batch = writeBatch(db);
  batch.set(doc(db, 'students', studentId), {
    studentCode: clampStr(studentCode, 32),
    fullName: clampStr(req.fullName, 120),
    nationalId: clampStr(req.nationalId, 20),
    email: clampStr(req.email.toLowerCase(), 160),
    uid: req.requesterUid,
    phone: clampStr(req.phone, 30),
    departmentId: clampStr(req.departmentId, 128),
    departmentName: clampStr(req.departmentName, 120),
    major: clampStr(req.major, 120),
    degree: req.degree,
    entryYear: clampStr(entryYear, 10),
    advisorName: clampStr(advisorName, 120),
    status: StudentStatus.ACTIVE,
    maxUnitsOverride: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'registrationRequests', req.id), {
    status: 'approved',
    adminNote: `تایید شده با شماره دانشجویی ${clampStr(studentCode, 32)}`,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
    return studentId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `registrationRequests/${req.id}`);
  }
}

export async function rejectRegistrationRequest(
  reqId: string,
  adminNote: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'registrationRequests', reqId), {
      status: 'rejected',
      adminNote: clampStr(adminNote || 'مدارک نیازمند بررسی مجدد است.', 400),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `registrationRequests/${reqId}`);
  }
}

// ---------- Course Offerings CRUD ----------

export async function saveOffering(
  data: Omit<CourseOffering, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || makeSafeId('off');
  const path = `courseOfferings/${id}`;
  const clean = {
    termId: clampStr(data.termId, 128),
    termTitle: clampStr(data.termTitle, 120),
    courseId: clampStr(data.courseId, 128),
    courseCode: clampStr(data.courseCode, 32),
    courseTitle: clampStr(data.courseTitle, 140),
    groupNumber: clampStr(data.groupNumber || '01', 16),
    departmentId: clampStr(data.departmentId, 128),
    departmentName: clampStr(data.departmentName, 120),
    totalUnits: Math.min(12, Math.max(1, Number(data.totalUnits) || 1)),
    prerequisiteCodes: data.prerequisiteCodes.slice(0, 8),
    professorId: clampStr(data.professorId, 128),
    professorName: clampStr(data.professorName, 120),
    capacity: Math.min(500, Math.max(1, Number(data.capacity) || 30)),
    enrolledCount: Math.min(500, Math.max(0, Number(data.enrolledCount) || 0)),
    scheduleDay: data.scheduleDay,
    scheduleDay2: clampStr(data.scheduleDay2 || '', 10),
    scheduleStart: clampStr(data.scheduleStart, 10),
    scheduleEnd: clampStr(data.scheduleEnd, 10),
    classroom: clampStr(data.classroom, 80),
    examDate: clampStr(data.examDate, 20),
    examTime: clampStr(data.examTime, 16),
    gradesLocked: Boolean(data.gradesLocked),
    isActive: true,
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'courseOfferings', id), {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'courseOfferings', id), {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteOffering(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'courseOfferings', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `courseOfferings/${id}`);
  }
}

// ---------- Enrollment (Atomic Batch) ----------

export async function enrollStudentInOffering(
  student: Student,
  offering: CourseOffering,
): Promise<string> {
  const enrollmentId = `${student.id}_${offering.id}`;
  const batch = writeBatch(db);
  const effectiveUid = student.uid || auth.currentUser?.uid || '';

  batch.set(doc(db, 'enrollments', enrollmentId), {
    offeringId: offering.id,
    termId: offering.termId,
    termTitle: clampStr(offering.termTitle, 120),
    courseId: offering.courseId,
    courseCode: clampStr(offering.courseCode, 32),
    courseTitle: clampStr(offering.courseTitle, 140),
    groupNumber: clampStr(offering.groupNumber, 16),
    totalUnits: offering.totalUnits,
    studentId: student.id,
    studentCode: clampStr(student.studentCode, 32),
    studentName: clampStr(student.fullName, 120),
    studentUid: effectiveUid,
    professorId: offering.professorId,
    professorName: clampStr(offering.professorName, 120),
    midtermScore: UNGRADED_SCORE,
    projectScore: UNGRADED_SCORE,
    finalExamScore: UNGRADED_SCORE,
    finalScore: UNGRADED_SCORE,
    status: EnrollmentStatus.ENROLLED,
    isLocked: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'courseOfferings', offering.id), {
    enrolledCount: offering.enrolledCount + 1,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return enrollmentId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `enrollments/${enrollmentId}`);
  }
}

export async function dropStudentEnrollment(
  enrollment: Enrollment,
  currentEnrolledCount: number,
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'enrollments', enrollment.id));
  batch.update(doc(db, 'courseOfferings', enrollment.offeringId), {
    enrolledCount: Math.max(0, currentEnrolledCount - 1),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `enrollments/${enrollment.id}`);
  }
}

// ---------- Grading & Locking ----------

export interface GradeDraftRow {
  enrollmentId: string;
  midtermScore: number;
  projectScore: number;
  finalExamScore: number;
  status: EnrollmentStatus;
}

export async function saveGradesBatch(
  rows: GradeDraftRow[],
  lockAfterSave: boolean,
  offeringId?: string,
): Promise<void> {
  const batch = writeBatch(db);
  for (const row of rows) {
    const finalScore = computeFinalScore(
      row.midtermScore,
      row.projectScore,
      row.finalExamScore,
    );
    const status = computeEnrollmentStatus(finalScore, row.status);
    batch.update(doc(db, 'enrollments', row.enrollmentId), {
      midtermScore: row.midtermScore,
      projectScore: row.projectScore,
      finalExamScore: row.finalExamScore,
      finalScore,
      status,
      isLocked: lockAfterSave,
      updatedAt: serverTimestamp(),
    });
  }
  if (lockAfterSave && offeringId) {
    batch.update(doc(db, 'courseOfferings', offeringId), {
      gradesLocked: true,
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'enrollments');
  }
}

export async function adminUnlockOffering(
  offeringId: string,
  enrollments: Enrollment[],
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'courseOfferings', offeringId), {
    gradesLocked: false,
    updatedAt: serverTimestamp(),
  });
  for (const e of enrollments) {
    batch.update(doc(db, 'enrollments', e.id), {
      isLocked: false,
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `courseOfferings/${offeringId}`);
  }
}

// ---------- Grade Objections ----------

export async function submitGradeObjection(
  enrollment: Enrollment,
  studentUid: string,
  reason: string,
): Promise<string> {
  const id = makeSafeId('obj');
  try {
    await setDoc(doc(db, 'gradeObjections', id), {
      enrollmentId: enrollment.id,
      offeringId: enrollment.offeringId,
      termId: enrollment.termId,
      courseCode: enrollment.courseCode,
      courseTitle: enrollment.courseTitle,
      studentId: enrollment.studentId,
      studentName: enrollment.studentName,
      studentUid,
      professorId: enrollment.professorId,
      professorName: enrollment.professorName,
      currentScore: enrollment.finalScore,
      revisedScore: UNGRADED_SCORE,
      reason: clampStr(reason, 800),
      response: '',
      status: ObjectionStatus.PENDING,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `gradeObjections/${id}`);
  }
}

export async function resolveGradeObjection(
  objection: GradeObjection,
  decision: ObjectionStatus.ACCEPTED | ObjectionStatus.REJECTED,
  revisedScore: number,
  responseText: string,
  applyDirectlyToEnrollment: boolean,
): Promise<void> {
  const batch = writeBatch(db);
  const safeRevised =
    decision === ObjectionStatus.ACCEPTED ? Math.min(20, Math.max(0, revisedScore)) : UNGRADED_SCORE;

  batch.update(doc(db, 'gradeObjections', objection.id), {
    status: decision,
    revisedScore: safeRevised,
    response: clampStr(responseText, 800),
    updatedAt: serverTimestamp(),
  });

  if (applyDirectlyToEnrollment && decision === ObjectionStatus.ACCEPTED && safeRevised >= 0) {
    batch.update(doc(db, 'enrollments', objection.enrollmentId), {
      finalScore: safeRevised,
      status: safeRevised >= 10 ? EnrollmentStatus.PASSED : EnrollmentStatus.FAILED,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `gradeObjections/${objection.id}`);
  }
}

// ---------- Guarded Initial Sample Data Seed (Explicit Admin Click Only) ----------

export async function seedInitialUniversityData(): Promise<void> {
  const batch = writeBatch(db);

  // Departments (2)
  const deptEngId = 'dept_computer_eng';
  const deptMathId = 'dept_applied_math';
  batch.set(doc(db, 'departments', deptEngId), {
    code: 'CE',
    name: 'مهندسی کامپیوتر',
    headName: 'دکتر حمیدرضا کریمی',
    building: 'ساختمان خوارزمی',
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'departments', deptMathId), {
    code: 'MATH',
    name: 'علوم ریاضی و آمار',
    headName: 'دکتر مریم رضایی',
    building: 'ساختمان ابن‌سینا',
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Term (1 active registration term + 1 closed term for transcript history)
  const termPrevId = 'term_1404_2';
  const termCurrId = 'term_1405_1';
  batch.set(doc(db, 'terms', termPrevId), {
    code: '14042',
    title: 'نیم‌سال دوم ۱۴۰۴-۱۴۰۵',
    academicYear: '۱۴۰۴-۱۴۰۵',
    startDate: '1404/11/18',
    endDate: '1405/04/10',
    regStartDate: '1404/11/05',
    regEndDate: '1404/11/15',
    status: TermStatus.CLOSED,
    minUnits: 12,
    maxUnits: 20,
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'terms', termCurrId), {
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
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Professors (2)
  const prof1Id = 'prof_karimi';
  const prof2Id = 'prof_rezaei';
  batch.set(doc(db, 'professors', prof1Id), {
    professorCode: 'P-4012',
    fullName: 'دکتر حمیدرضا کریمی',
    email: 'h.karimi@university.ir',
    uid: '',
    rank: AcademicRank.ASSOCIATE,
    departmentId: deptEngId,
    departmentName: 'مهندسی کامپیوتر',
    specialization: 'پایگاه داده و سیستم‌های توزیع‌شده',
    phone: '09121112233',
    office: 'اتاق ۳۰۴ خوارزمی',
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'professors', prof2Id), {
    professorCode: 'P-4025',
    fullName: 'دکتر مریم رضایی',
    email: 'm.rezaei@university.ir',
    uid: '',
    rank: AcademicRank.ASSISTANT,
    departmentId: deptMathId,
    departmentName: 'علوم ریاضی و آمار',
    specialization: 'ریاضیات گسسته و الگوریتم',
    phone: '09123334455',
    office: 'اتاق ۲۰۹ ابن‌سینا',
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Courses (4)
  const c1 = 'crs_bp_101';
  const c2 = 'crs_ds_201';
  const c3 = 'crs_db_301';
  const c4 = 'crs_dm_102';
  batch.set(doc(db, 'courses', c1), {
    code: 'CE101',
    title: 'مبانی برنامه‌نویسی',
    departmentId: deptEngId,
    departmentName: 'مهندسی کامپیوتر',
    theoryUnits: 3,
    practicalUnits: 0,
    totalUnits: 3,
    courseType: CourseType.CORE,
    prerequisiteCodes: [],
    description: 'آشنایی با الگوریتم‌سازی، ساختارهای کنترلی و برنامه‌نویسی ساخت‌یافته.',
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'courses', c2), {
    code: 'CE201',
    title: 'ساختمان داده‌ها و الگوریتم‌ها',
    departmentId: deptEngId,
    departmentName: 'مهندسی کامپیوتر',
    theoryUnits: 3,
    practicalUnits: 0,
    totalUnits: 3,
    courseType: CourseType.SPECIALIZED,
    prerequisiteCodes: ['CE101'],
    description: 'تحلیل پیچیدگی زمانی، درخت‌ها، گراف‌ها و روش‌های مرتب‌سازی.',
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'courses', c3), {
    code: 'CE301',
    title: 'طراحی پایگاه داده‌ها',
    departmentId: deptEngId,
    departmentName: 'مهندسی کامپیوتر',
    theoryUnits: 3,
    practicalUnits: 0,
    totalUnits: 3,
    courseType: CourseType.SPECIALIZED,
    prerequisiteCodes: ['CE201'],
    description: 'مدل رابطه‌ای، نرمال‌سازی، SQL و طراحی سیستم‌های پایگاه داده.',
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'courses', c4), {
    code: 'MA102',
    title: 'ساختارهای گسسته',
    departmentId: deptMathId,
    departmentName: 'علوم ریاضی و آمار',
    theoryUnits: 3,
    practicalUnits: 0,
    totalUnits: 3,
    courseType: CourseType.CORE,
    prerequisiteCodes: [],
    description: 'منطق گزاره‌ها، نظریه مجموعه‌ها، روابط بازگشتی و نظریه گراف.',
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Students (2)
  const stu1Id = 'stu_403101';
  const stu2Id = 'stu_403102';
  batch.set(doc(db, 'students', stu1Id), {
    studentCode: '40310124',
    fullName: 'سارا محمدی',
    nationalId: '0023456789',
    email: 'sara.mohammadi@university.ir',
    uid: '',
    phone: '09125551010',
    departmentId: deptEngId,
    departmentName: 'مهندسی کامپیوتر',
    major: 'مهندسی نرم‌افزار',
    degree: DegreeLevel.BACHELOR,
    entryYear: '1403',
    advisorName: 'دکتر حمیدرضا کریمی',
    status: StudentStatus.ACTIVE,
    maxUnitsOverride: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'students', stu2Id), {
    studentCode: '40310185',
    fullName: 'امیرحسین نادری',
    nationalId: '0029876543',
    email: 'amir.naderi@university.ir',
    uid: '',
    phone: '09126662020',
    departmentId: deptEngId,
    departmentName: 'مهندسی کامپیوتر',
    major: 'هوش مصنوعی',
    degree: DegreeLevel.BACHELOR,
    entryYear: '1403',
    advisorName: 'دکتر مریم رضایی',
    status: StudentStatus.ACTIVE,
    maxUnitsOverride: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seed_part1');
  }

  // Second compact batch (offerings + sample graded enrollments)
  const batch2 = writeBatch(db);
  const offPrev1 = 'off_14042_ce101';
  const offCurr1 = 'off_14051_ce201';
  const offCurr2 = 'off_14051_ce301';
  const offCurr3 = 'off_14051_ma102';

  batch2.set(doc(db, 'courseOfferings', offPrev1), {
    termId: termPrevId,
    termTitle: 'نیم‌سال دوم ۱۴۰۴-۱۴۰۵',
    courseId: c1,
    courseCode: 'CE101',
    courseTitle: 'مبانی برنامه‌نویسی',
    groupNumber: '01',
    departmentId: deptEngId,
    departmentName: 'مهندسی کامپیوتر',
    totalUnits: 3,
    prerequisiteCodes: [],
    professorId: prof1Id,
    professorName: 'دکتر حمیدرضا کریمی',
    capacity: 35,
    enrolledCount: 2,
    scheduleDay: WeekDay.SAT,
    scheduleDay2: WeekDay.MON,
    scheduleStart: '08:00',
    scheduleEnd: '09:30',
    classroom: 'تالار ۱۰۲ خوارزمی',
    examDate: '1405/03/24',
    examTime: '09:00',
    gradesLocked: true,
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch2.set(doc(db, 'courseOfferings', offCurr1), {
    termId: termCurrId,
    termTitle: 'نیم‌سال اول ۱۴۰۵-۱۴۰۶',
    courseId: c2,
    courseCode: 'CE201',
    courseTitle: 'ساختمان داده‌ها و الگوریتم‌ها',
    groupNumber: '01',
    departmentId: deptEngId,
    departmentName: 'مهندسی کامپیوتر',
    totalUnits: 3,
    prerequisiteCodes: ['CE101'],
    professorId: prof1Id,
    professorName: 'دکتر حمیدرضا کریمی',
    capacity: 30,
    enrolledCount: 1,
    scheduleDay: WeekDay.SAT,
    scheduleDay2: WeekDay.MON,
    scheduleStart: '10:00',
    scheduleEnd: '11:30',
    classroom: 'کلاس ۲۰۳ خوارزمی',
    examDate: '1405/10/18',
    examTime: '10:00',
    gradesLocked: false,
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch2.set(doc(db, 'courseOfferings', offCurr2), {
    termId: termCurrId,
    termTitle: 'نیم‌سال اول ۱۴۰۵-۱۴۰۶',
    courseId: c3,
    courseCode: 'CE301',
    courseTitle: 'طراحی پایگاه داده‌ها',
    groupNumber: '01',
    departmentId: deptEngId,
    departmentName: 'مهندسی کامپیوتر',
    totalUnits: 3,
    prerequisiteCodes: ['CE201'],
    professorId: prof1Id,
    professorName: 'دکتر حمیدرضا کریمی',
    capacity: 25,
    enrolledCount: 0,
    scheduleDay: WeekDay.SUN,
    scheduleDay2: WeekDay.TUE,
    scheduleStart: '10:00',
    scheduleEnd: '11:30',
    classroom: 'کلاس ۳۰۵ خوارزمی',
    examDate: '1405/10/22',
    examTime: '10:00',
    gradesLocked: false,
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch2.set(doc(db, 'courseOfferings', offCurr3), {
    termId: termCurrId,
    termTitle: 'نیم‌سال اول ۱۴۰۵-۱۴۰۶',
    courseId: c4,
    courseCode: 'MA102',
    courseTitle: 'ساختارهای گسسته',
    groupNumber: '01',
    departmentId: deptMathId,
    departmentName: 'علوم ریاضی و آمار',
    totalUnits: 3,
    prerequisiteCodes: [],
    professorId: prof2Id,
    professorName: 'دکتر مریم رضایی',
    capacity: 35,
    enrolledCount: 1,
    scheduleDay: WeekDay.SUN,
    scheduleDay2: WeekDay.TUE,
    scheduleStart: '14:00',
    scheduleEnd: '15:30',
    classroom: 'کلاس ۱۱۴ ابن‌سینا',
    examDate: '1405/10/25',
    examTime: '14:00',
    gradesLocked: false,
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Historical graded enrollments + current enrollments
  batch2.set(doc(db, 'enrollments', `${stu1Id}_${offPrev1}`), {
    offeringId: offPrev1,
    termId: termPrevId,
    termTitle: 'نیم‌سال دوم ۱۴۰۴-۱۴۰۵',
    courseId: c1,
    courseCode: 'CE101',
    courseTitle: 'مبانی برنامه‌نویسی',
    groupNumber: '01',
    totalUnits: 3,
    studentId: stu1Id,
    studentCode: '40310124',
    studentName: 'سارا محمدی',
    studentUid: '',
    professorId: prof1Id,
    professorName: 'دکتر حمیدرضا کریمی',
    midtermScore: 5.5,
    projectScore: 3,
    finalExamScore: 10,
    finalScore: 18.5,
    status: EnrollmentStatus.PASSED,
    isLocked: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch2.set(doc(db, 'enrollments', `${stu2Id}_${offPrev1}`), {
    offeringId: offPrev1,
    termId: termPrevId,
    termTitle: 'نیم‌سال دوم ۱۴۰۴-۱۴۰۵',
    courseId: c1,
    courseCode: 'CE101',
    courseTitle: 'مبانی برنامه‌نویسی',
    groupNumber: '01',
    totalUnits: 3,
    studentId: stu2Id,
    studentCode: '40310185',
    studentName: 'امیرحسین نادری',
    studentUid: '',
    professorId: prof1Id,
    professorName: 'دکتر حمیدرضا کریمی',
    midtermScore: 4,
    projectScore: 2,
    finalExamScore: 8.5,
    finalScore: 14.5,
    status: EnrollmentStatus.PASSED,
    isLocked: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch2.set(doc(db, 'enrollments', `${stu1Id}_${offCurr1}`), {
    offeringId: offCurr1,
    termId: termCurrId,
    termTitle: 'نیم‌سال اول ۱۴۰۵-۱۴۰۶',
    courseId: c2,
    courseCode: 'CE201',
    courseTitle: 'ساختمان داده‌ها و الگوریتم‌ها',
    groupNumber: '01',
    totalUnits: 3,
    studentId: stu1Id,
    studentCode: '40310124',
    studentName: 'سارا محمدی',
    studentUid: '',
    professorId: prof1Id,
    professorName: 'دکتر حمیدرضا کریمی',
    midtermScore: 5,
    projectScore: 2.5,
    finalExamScore: UNGRADED_SCORE,
    finalScore: UNGRADED_SCORE,
    status: EnrollmentStatus.ENROLLED,
    isLocked: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch2.set(doc(db, 'enrollments', `${stu1Id}_${offCurr3}`), {
    offeringId: offCurr3,
    termId: termCurrId,
    termTitle: 'نیم‌سال اول ۱۴۰۵-۱۴۰۶',
    courseId: c4,
    courseCode: 'MA102',
    courseTitle: 'ساختارهای گسسته',
    groupNumber: '01',
    totalUnits: 3,
    studentId: stu1Id,
    studentCode: '40310124',
    studentName: 'سارا محمدی',
    studentUid: '',
    professorId: prof2Id,
    professorName: 'دکتر مریم رضایی',
    midtermScore: UNGRADED_SCORE,
    projectScore: UNGRADED_SCORE,
    finalExamScore: UNGRADED_SCORE,
    finalScore: UNGRADED_SCORE,
    status: EnrollmentStatus.ENROLLED,
    isLocked: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch2.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seed_part2');
  }
}
