export type Role = 'admin' | 'teacher' | 'parent';
export type School = {
  schoolCode: string;
  schoolName: string;
  address: string;
  phone: string;
  logoBase64: string;
  academicYear: string;
  isActive?: boolean;
  localOverrides?: boolean;
};
export type Teacher = { id: string; fullName: string; phone: string; assignedClass: string; pin: string };
export type Student = {
  id: string;
  fullName: string;
  className: string;
  section: string;
  rollNo: string;
  gender: 'Boy' | 'Girl';
  guardianName: string;
  guardianPhone: string;
  parentPin: string;
  monthlyFee: number;
};
export type Session = {
  role: Role;
  phone: string;
  displayName: string;
  schoolCode: string;
  authSource?: 'preview' | 'api';
};
type User = { role: Role; phone: string; pin: string; displayName: string };
type Store = { school: School; users: User[]; teachers: Teacher[]; students: Student[] };

const DEFAULT_CODE = 'HIMALAYA01';
const STORE_PREFIX = 'sikshasetu.preview.v1:';
const SESSION_KEY = 'sikshasetu.preview.session.v1';
const classes = ['Nursery', 'LKG', 'UKG', 'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10'];
export { classes };

const seedSchool: School = {
  schoolCode: DEFAULT_CODE,
  schoolName: 'Himalaya English Boarding School',
  address: 'Boudha, Kathmandu, Nepal',
  phone: '01-4912345',
  logoBase64: '',
  academicYear: '2083 B.S.',
  isActive: true,
};
const seedTeachers: Teacher[] = [
  { id: 't-1', fullName: 'Aarav Gurung', phone: '9800000002', assignedClass: 'Grade 5', pin: '2345' },
  { id: 't-2', fullName: 'Nisha Tamang', phone: '9800000003', assignedClass: 'Grade 3', pin: '3456' },
  { id: 't-3', fullName: 'Prakash Rai', phone: '9800000004', assignedClass: 'Grade 8', pin: '4567' },
];
const seedStudents: Student[] = [
  { id: 's-1', fullName: 'Aayush Karki', className: 'Grade 5', section: 'A', rollNo: '05', gender: 'Boy', guardianName: 'Mina Karki', guardianPhone: '9811111111', parentPin: '1111', monthlyFee: 4500 },
  { id: 's-2', fullName: 'Anisha Adhikari', className: 'Grade 3', section: 'A', rollNo: '12', gender: 'Girl', guardianName: 'Bikash Adhikari', guardianPhone: '9822222222', parentPin: '2222', monthlyFee: 4200 },
  { id: 's-3', fullName: 'Bibek Thapa', className: 'Grade 8', section: 'B', rollNo: '08', gender: 'Boy', guardianName: 'Sita Thapa', guardianPhone: '9833333333', parentPin: '3333', monthlyFee: 5200 },
  { id: 's-4', fullName: 'Prakriti Lama', className: 'Grade 1', section: 'A', rollNo: '17', gender: 'Girl', guardianName: 'Ramesh Lama', guardianPhone: '9844444444', parentPin: '4444', monthlyFee: 3800 },
  { id: 's-5', fullName: 'Suman Shahi', className: 'Grade 6', section: 'B', rollNo: '03', gender: 'Boy', guardianName: 'Anu Shahi', guardianPhone: '9855555555', parentPin: '5555', monthlyFee: 4800 },
];
const seedUsers: User[] = [
  { role: 'admin', phone: '9800000001', pin: '1234', displayName: 'Saraswati Shrestha' },
  ...seedTeachers.map((teacher) => ({ role: 'teacher' as const, phone: teacher.phone, pin: teacher.pin, displayName: teacher.fullName })),
  ...seedStudents.map((student) => ({ role: 'parent' as const, phone: student.guardianPhone, pin: student.parentPin, displayName: student.guardianName })),
];
const memoryStores = new Map<string, Store>();
let memorySession: Session | null = null;
let storageAvailable = true;

function normalizeCode(code?: string): string {
  return (code || DEFAULT_CODE).trim().toUpperCase() || DEFAULT_CODE;
}

function storageKey(code: string): string {
  return `${STORE_PREFIX}${normalizeCode(code)}`;
}

function initialStore(code: string, school?: School): Store {
  const normalized = normalizeCode(code);
  if (normalized === DEFAULT_CODE) {
    return {
      school: { ...seedSchool, ...(school || {}) },
      users: structuredClone(seedUsers),
      teachers: structuredClone(seedTeachers),
      students: structuredClone(seedStudents),
    };
  }
  return {
    school: school || { ...seedSchool, schoolCode: normalized, schoolName: 'School', address: '', phone: '', logoBase64: '', isActive: true },
    users: [],
    teachers: [],
    students: [],
  };
}

function persist(state: Store): void {
  const code = normalizeCode(state.school.schoolCode);
  const copy = structuredClone(state);
  memoryStores.set(code, copy);
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(storageKey(code), JSON.stringify(copy));
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }
}

function load(code: string, create = true, school?: School): Store | null {
  const normalized = normalizeCode(code);
  if (typeof window === 'undefined') {
    const cached = memoryStores.get(normalized);
    if (cached) return structuredClone(cached);
    if (!create) return null;
    const fresh = initialStore(normalized, school);
    memoryStores.set(normalized, structuredClone(fresh));
    return fresh;
  }
  try {
    const raw = localStorage.getItem(storageKey(normalized));
    if (raw) {
      const saved = JSON.parse(raw) as Store;
      if (saved.school?.schoolCode === normalized && Array.isArray(saved.users) && Array.isArray(saved.teachers) && Array.isArray(saved.students)) {
        memoryStores.set(normalized, saved);
        storageAvailable = true;
        return structuredClone(saved);
      }
    } else if (memoryStores.has(normalized)) {
      return structuredClone(memoryStores.get(normalized)!);
    }
  } catch {
    storageAvailable = false;
    const cached = memoryStores.get(normalized);
    if (cached) return structuredClone(cached);
  }
  if (!create) return null;
  const fresh = initialStore(normalized, school);
  persist(fresh);
  return structuredClone(fresh);
}

function saveSession(session: Session | null): void {
  memorySession = session ? structuredClone(session) : null;
  if (typeof window === 'undefined') return;
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }
}

function getSession(): Session | null {
  if (typeof window === 'undefined') return memorySession ? structuredClone(memorySession) : null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) {
      memorySession = JSON.parse(raw) as Session;
      return structuredClone(memorySession);
    }
  } catch {
    storageAvailable = false;
  }
  return memorySession ? structuredClone(memorySession) : null;
}

function rebuildParentUsers(state: Store): void {
  const guardians = new Map<string, Student>();
  for (const student of state.students) guardians.set(student.guardianPhone, student);
  state.users = state.users.filter((user) => user.role !== 'parent');
  for (const student of guardians.values()) {
    state.users.push({
      role: 'parent',
      phone: student.guardianPhone,
      pin: student.parentPin,
      displayName: student.guardianName,
    });
  }
}

export const previewStore = {
  get(schoolCode = DEFAULT_CODE, school?: School): Store {
    return load(schoolCode, true, school)!;
  },
  school(code: string): School | null {
    const normalized = normalizeCode(code);
    const store = load(normalized, normalized === DEFAULT_CODE);
    return store?.school.schoolCode === normalized ? store.school : null;
  },
  ensureSchool(school: School): Store {
    const state = load(school.schoolCode, true, school)!;
    if (!state.school.localOverrides) state.school = { ...state.school, ...school };
    persist(state);
    return state;
  },
  login(role: Role, phone: string, pin: string, schoolCode = DEFAULT_CODE): Session | null {
    const state = load(schoolCode, normalizeCode(schoolCode) === DEFAULT_CODE);
    const user = state?.users.find((item) => item.role === role && item.phone === phone && item.pin === pin);
    if (!user || !state) return null;
    const session: Session = { role, phone, displayName: user.displayName, schoolCode: state.school.schoolCode, authSource: 'preview' };
    saveSession(session);
    return session;
  },
  session(): Session | null {
    return getSession();
  },
  establish(session: Session): void {
    saveSession(session);
  },
  logout(): void {
    saveSession(null);
  },
  isPersistent(): boolean {
    return storageAvailable;
  },
  saveSchool(school: School, schoolCode = school.schoolCode): void {
    const state = load(schoolCode)!;
    state.school = { ...school, localOverrides: true };
    persist(state);
  },
  saveTeacher(teacher: Teacher, schoolCode = DEFAULT_CODE): void {
    const state = load(schoolCode)!;
    const index = state.teachers.findIndex((item) => item.id === teacher.id);
    const previousPhone = index >= 0 ? state.teachers[index].phone : null;
    if (index >= 0) state.teachers[index] = teacher;
    else state.teachers.push(teacher);
    const touchedPhones = new Set([previousPhone, teacher.phone]);
    state.users = state.users.filter((user) => user.role !== 'teacher' || !touchedPhones.has(user.phone));
    state.users.push({ role: 'teacher', phone: teacher.phone, pin: teacher.pin, displayName: teacher.fullName });
    persist(state);
  },
  deleteTeacher(id: string, schoolCode = DEFAULT_CODE): void {
    const state = load(schoolCode)!;
    const teacher = state.teachers.find((item) => item.id === id);
    state.teachers = state.teachers.filter((item) => item.id !== id);
    if (teacher) state.users = state.users.filter((user) => user.role !== 'teacher' || user.phone !== teacher.phone);
    persist(state);
  },
  saveStudent(student: Student, schoolCode = DEFAULT_CODE): void {
    const state = load(schoolCode)!;
    const index = state.students.findIndex((item) => item.id === student.id);
    if (index >= 0) state.students[index] = student;
    else state.students.push(student);
    rebuildParentUsers(state);
    persist(state);
  },
  deleteStudent(id: string, schoolCode = DEFAULT_CODE): void {
    const state = load(schoolCode)!;
    state.students = state.students.filter((item) => item.id !== id);
    rebuildParentUsers(state);
    persist(state);
  },
};
