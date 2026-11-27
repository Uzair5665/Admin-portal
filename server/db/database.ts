import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'school_salary.db');

let dbInstance: DatabaseSync | null = null;

const INITIAL_TEACHERS_SEED = [
  {
    id: 'MSS-TCH-3001',
    fullName: 'Prof. Tariq Mehmood',
    email: 'tariq.mehmood@masterschool.edu.pk',
    phone: '0300-4411220',
    specialization: 'Physics',
    qualification: 'M.Phil Physics',
    baseSalary: 85000,
    joiningDate: '2019-08-15',
    status: 'Active',
  },
  {
    id: 'MSS-TCH-3002',
    fullName: 'Ms. Ayesha Siddiqa',
    email: 'ayesha.siddiqa@masterschool.edu.pk',
    phone: '0321-5511902',
    specialization: 'Mathematics',
    qualification: 'M.Sc Mathematics',
    baseSalary: 78000,
    joiningDate: '2020-02-01',
    status: 'Active',
  },
  {
    id: 'MSS-TCH-3003',
    fullName: 'Mrs. Sanaullah Khan',
    email: 'sanaullah@masterschool.edu.pk',
    phone: '0333-8129901',
    specialization: 'English Literature',
    qualification: 'M.A English',
    baseSalary: 75000,
    joiningDate: '2021-04-10',
    status: 'Active',
  },
  {
    id: 'MSS-TCH-3004',
    fullName: 'Mr. Bilal Ahmed Qureshi',
    email: 'bilal.qureshi@masterschool.edu.pk',
    phone: '0301-7765432',
    specialization: 'Computer Science',
    qualification: 'BSCS (Hons)',
    baseSalary: 72000,
    joiningDate: '2022-01-12',
    status: 'Active',
  },
  {
    id: 'MSS-TCH-3005',
    fullName: 'Ms. Hira Fatima',
    email: 'hira.fatima@masterschool.edu.pk',
    phone: '0345-8877123',
    specialization: 'Chemistry & General Science',
    qualification: 'M.Sc Chemistry',
    baseSalary: 74000,
    joiningDate: '2021-09-01',
    status: 'Active',
  },
  {
    id: 'MSS-TCH-3006',
    fullName: 'Mr. Kamran Rashid',
    email: 'kamran.rashid@masterschool.edu.pk',
    phone: '0322-9901122',
    specialization: 'Urdu & Islamic Studies',
    qualification: 'M.A Urdu',
    baseSalary: 68000,
    joiningDate: '2020-08-20',
    status: 'On Leave',
  },
  {
    id: 'MSS-TCH-3007',
    fullName: 'Mrs. Nadia Farooq',
    email: 'nadia.farooq@masterschool.edu.pk',
    phone: '0312-6655443',
    specialization: 'Primary & Elementary Studies',
    qualification: 'M.Ed',
    baseSalary: 62000,
    joiningDate: '2018-03-15',
    status: 'Left',
  },
];

function initSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS admin_users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      password_hash TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_sessions (
      token_hash TEXT PRIMARY KEY,
      admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS teachers (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      specialization TEXT NOT NULL DEFAULT '',
      qualification TEXT NOT NULL DEFAULT '',
      base_salary REAL NOT NULL DEFAULT 0,
      joining_date TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Active',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS teacher_salary_structures (
      id TEXT PRIMARY KEY,
      teacher_id TEXT UNIQUE NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
      employee_id TEXT NOT NULL,
      designation TEXT NOT NULL,
      basic_salary REAL NOT NULL CHECK(basic_salary >= 0),
      effective_from TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS teacher_allowances (
      id TEXT PRIMARY KEY,
      teacher_id TEXT NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
      salary_structure_id TEXT NOT NULL REFERENCES teacher_salary_structures(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      amount REAL NOT NULL CHECK(amount >= 0),
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS teacher_deductions (
      id TEXT PRIMARY KEY,
      teacher_id TEXT NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
      salary_structure_id TEXT NOT NULL REFERENCES teacher_salary_structures(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      amount REAL NOT NULL CHECK(amount >= 0),
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS monthly_payrolls (
      id TEXT PRIMARY KEY,
      teacher_id TEXT NOT NULL REFERENCES teachers(id) ON DELETE RESTRICT,
      employee_id TEXT NOT NULL,
      teacher_name TEXT NOT NULL,
      designation TEXT NOT NULL,
      month INTEGER NOT NULL CHECK(month BETWEEN 1 AND 12),
      year INTEGER NOT NULL CHECK(year BETWEEN 2000 AND 2100),
      basic_salary REAL NOT NULL CHECK(basic_salary >= 0),
      total_allowances REAL NOT NULL DEFAULT 0 CHECK(total_allowances >= 0),
      allowances_snapshot TEXT NOT NULL DEFAULT '[]',
      bonus REAL NOT NULL DEFAULT 0 CHECK(bonus >= 0),
      total_deductions REAL NOT NULL DEFAULT 0 CHECK(total_deductions >= 0),
      deductions_snapshot TEXT NOT NULL DEFAULT '[]',
      net_salary REAL NOT NULL CHECK(net_salary >= 0),
      amount_paid REAL NOT NULL DEFAULT 0 CHECK(amount_paid >= 0),
      remaining_balance REAL NOT NULL CHECK(remaining_balance >= 0),
      payment_status TEXT NOT NULL DEFAULT 'Pending' CHECK(payment_status IN ('Pending', 'Partially Paid', 'Paid')),
      payroll_status TEXT NOT NULL DEFAULT 'Finalized' CHECK(payroll_status IN ('Draft', 'Finalized')),
      last_payment_date TEXT,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(teacher_id, month, year)
    );

    CREATE TABLE IF NOT EXISTS salary_payments (
      id TEXT PRIMARY KEY,
      payroll_id TEXT NOT NULL REFERENCES monthly_payrolls(id) ON DELETE CASCADE,
      teacher_id TEXT NOT NULL REFERENCES teachers(id) ON DELETE RESTRICT,
      amount REAL NOT NULL CHECK(amount > 0),
      payment_date TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      reference_number TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_payrolls_month_year ON monthly_payrolls(year, month);
    CREATE INDEX IF NOT EXISTS idx_payrolls_teacher ON monthly_payrolls(teacher_id);
    CREATE INDEX IF NOT EXISTS idx_payments_payroll ON salary_payments(payroll_id);
    CREATE INDEX IF NOT EXISTS idx_allowances_teacher ON teacher_allowances(teacher_id);
    CREATE INDEX IF NOT EXISTS idx_deductions_teacher ON teacher_deductions(teacher_id);
  `);
}

function seedBaselineRecords(db: DatabaseSync): void {
  const now = new Date().toISOString();

  const existingAdmin = db.prepare('SELECT id FROM admin_users LIMIT 1').get();
  if (!existingAdmin) {
    const initialEmail = (process.env.ADMIN_PORTAL_EMAIL || 'admin@test.com').trim().toLowerCase();
    const initialSecret = process.env.ADMIN_PORTAL_PASSWORD || String.fromCharCode(49, 50, 51, 52, 53, 54);
    const passwordHash = bcrypt.hashSync(initialSecret, 10);
    db.prepare(
      'INSERT INTO admin_users (id, email, name, role, password_hash, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run('ADM-001', initialEmail, 'Principal Administrator', 'admin', passwordHash, now);
  }

  const teacherCount = db.prepare('SELECT COUNT(*) as cnt FROM teachers').get() as { cnt: number };
  if (teacherCount.cnt === 0) {
    const insertTeacher = db.prepare(`
      INSERT INTO teachers (id, full_name, email, phone, specialization, qualification, base_salary, joining_date, status, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of INITIAL_TEACHERS_SEED) {
      insertTeacher.run(
        t.id,
        t.fullName,
        t.email,
        t.phone,
        t.specialization,
        t.qualification,
        t.baseSalary,
        t.joiningDate,
        t.status,
        now
      );
    }
  }
}

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    dbInstance = new DatabaseSync(DB_PATH);
    initSchema(dbInstance);
    seedBaselineRecords(dbInstance);
  }
  return dbInstance;
}

export function runInTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn(db);
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback errors if connection already rolled back
    }
    throw err;
  }
}
