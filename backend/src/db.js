import sqlite3 from "sqlite3";
import path from "path";
import fs from "fs";

const dataDir = path.resolve(process.cwd(), "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, "ca_platform.db");
export const db = new sqlite3.Database(dbPath);

export function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
}

export function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

export function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

export async function initDb() {
  await run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL,
    phone TEXT,
    address TEXT,
    department TEXT
  )`);

  await run(`CREATE TABLE IF NOT EXISTS process_types (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    required_docs TEXT NOT NULL
  )`);

  await run(`CREATE TABLE IF NOT EXISTS service_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL,
    process_type_id INTEGER NOT NULL,
    status TEXT NOT NULL,
    progress INTEGER NOT NULL DEFAULT 0,
    notes TEXT,
    admin_remarks TEXT,
    assigned_department TEXT,
    assigned_employee_id INTEGER,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY(customer_id) REFERENCES users(id),
    FOREIGN KEY(process_type_id) REFERENCES process_types(id),
    FOREIGN KEY(assigned_employee_id) REFERENCES users(id)
  )`);

  await run(`CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id INTEGER NOT NULL,
    uploaded_by INTEGER NOT NULL,
    document_role TEXT NOT NULL,
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY(request_id) REFERENCES service_requests(id),
    FOREIGN KEY(uploaded_by) REFERENCES users(id)
  )`);

  await run(`CREATE TABLE IF NOT EXISTS email_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    to_email TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`);

  const userCount = await get(`SELECT COUNT(*) as count FROM users`);
  if (!userCount || userCount.count === 0) {
    await run(`INSERT INTO users (name, email, role, phone, address, department) VALUES
      ('Riya Sharma', 'customer1@ca.com', 'CUSTOMER', '9876543210', 'Mumbai', NULL),
      ('Arjun Verma', 'customer2@ca.com', 'CUSTOMER', '9898989898', 'Pune', NULL),
      ('Admin CA', 'admin@ca.com', 'ADMIN', '9000000000', 'Head Office', NULL),
      ('Neha Tax', 'neha.tax@ca.com', 'EMPLOYEE', '9111111111', 'Delhi', 'Tax'),
      ('Rohan GST', 'rohan.gst@ca.com', 'EMPLOYEE', '9222222222', 'Bengaluru', 'GST'),
      ('Isha Audit', 'isha.audit@ca.com', 'EMPLOYEE', '9333333333', 'Chennai', 'Audit')`);
  }

  const processCount = await get(`SELECT COUNT(*) as count FROM process_types`);
  if (!processCount || processCount.count === 0) {
    await run(`INSERT INTO process_types (name, description, required_docs) VALUES
      ('IT Return Filing', 'Annual income tax return filing', 'PAN Card, Aadhaar Card, Form 16, Bank Statement, Investment Proofs'),
      ('GST Registration', 'New GST registration for business', 'PAN Card, Aadhaar, Address Proof, Business Registration Proof, Bank Details'),
      ('Company Incorporation', 'Private limited company setup', 'PAN/Aadhaar of directors, Address proof, NOC, Utility bill, Proposed company details'),
      ('Audit & Compliance', 'Financial statement audit and compliance', 'Financial statements, Ledger, Invoices, Previous audit reports, Tax filings')`);
  }
}
