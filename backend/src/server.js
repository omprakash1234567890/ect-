import express from "express";
import cors from "cors";
import multer from "multer";
import path from "path";
import fs from "fs";
import { all, get, initDb, run } from "./db.js";

const app = express();
const PORT = 8080;
const uploadDir = path.resolve(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}-${file.originalname}`);
  }
});
const upload = multer({ storage });

app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());
app.use("/uploads", express.static(uploadDir));

function now() {
  return new Date().toISOString();
}

async function requestDetails(requestId) {
  const request = await get(`
    SELECT r.*, 
      c.id as customer_id, c.name as customer_name, c.email as customer_email,
      p.id as process_id, p.name as process_name, p.description as process_description, p.required_docs,
      e.id as employee_id, e.name as employee_name, e.email as employee_email, e.department as employee_department
    FROM service_requests r
    JOIN users c ON c.id = r.customer_id
    JOIN process_types p ON p.id = r.process_type_id
    LEFT JOIN users e ON e.id = r.assigned_employee_id
    WHERE r.id = ?
  `, [requestId]);

  if (!request) return null;

  const documents = await all(`
    SELECT d.id, d.file_name as fileName, d.mime_type as mimeType, d.document_role as documentRole,
           d.created_at as uploadedAt, u.name as uploadedBy
    FROM documents d
    JOIN users u ON u.id = d.uploaded_by
    WHERE d.request_id = ?
    ORDER BY d.created_at ASC
  `, [requestId]);

  return {
    id: request.id,
    status: request.status,
    progress: request.progress,
    notes: request.notes,
    adminRemarks: request.admin_remarks,
    assignedDepartment: request.assigned_department,
    createdAt: request.created_at,
    updatedAt: request.updated_at,
    customer: {
      id: request.customer_id,
      name: request.customer_name,
      email: request.customer_email
    },
    processType: {
      id: request.process_id,
      name: request.process_name,
      description: request.process_description,
      requiredDocs: request.required_docs
    },
    assignedEmployee: request.employee_id ? {
      id: request.employee_id,
      name: request.employee_name,
      email: request.employee_email,
      department: request.employee_department
    } : null,
    documents
  };
}

async function listDetailedRequests(whereClause = "", params = []) {
  const rows = await all(`SELECT id FROM service_requests ${whereClause} ORDER BY updated_at DESC`, params);
  const detailed = [];
  for (const row of rows) {
    const item = await requestDetails(row.id);
    if (item) detailed.push(item);
  }
  return detailed;
}

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.get("/api/users", async (req, res) => {
  const { role } = req.query;
  const rows = role
    ? await all(`SELECT * FROM users WHERE role = ? ORDER BY name`, [role])
    : await all(`SELECT * FROM users ORDER BY role, name`);
  res.json(rows);
});

app.get("/api/login", async (req, res) => {
  const user = await get(`SELECT * FROM users WHERE lower(email) = lower(?)`, [req.query.email || ""]);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json(user);
});

app.get("/api/users/:id", async (req, res) => {
  const user = await get(`SELECT * FROM users WHERE id = ?`, [req.params.id]);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json(user);
});

app.put("/api/users/:id", async (req, res) => {
  const { name, phone, address } = req.body;
  await run(`UPDATE users SET name = ?, phone = ?, address = ? WHERE id = ?`, [name, phone, address, req.params.id]);
  const updated = await get(`SELECT * FROM users WHERE id = ?`, [req.params.id]);
  res.json(updated);
});

app.get("/api/process-types", async (_req, res) => {
  const rows = await all(`SELECT * FROM process_types ORDER BY name`);
  res.json(rows);
});

app.post("/api/customer/requests", upload.array("files"), async (req, res) => {
  const { customerId, processTypeId, notes } = req.body;
  const timestamp = now();

  const create = await run(
    `INSERT INTO service_requests (customer_id, process_type_id, status, progress, notes, created_at, updated_at)
     VALUES (?, ?, 'SUBMITTED', 0, ?, ?, ?)`,
    [customerId, processTypeId, notes || "", timestamp, timestamp]
  );

  for (const file of req.files || []) {
    await run(
      `INSERT INTO documents (request_id, uploaded_by, document_role, file_name, file_path, mime_type, created_at)
       VALUES (?, ?, 'CUSTOMER_UPLOAD', ?, ?, ?, ?)`,
      [create.id, customerId, file.originalname, file.path, file.mimetype || "application/octet-stream", now()]
    );
  }

  res.json(await requestDetails(create.id));
});

app.get("/api/customer/:customerId/requests", async (req, res) => {
  const items = await listDetailedRequests(`WHERE customer_id = ?`, [req.params.customerId]);
  res.json(items);
});

app.get("/api/admin/requests", async (_req, res) => {
  res.json(await listDetailedRequests());
});

app.get("/api/admin/requests/pending", async (_req, res) => {
  res.json(await listDetailedRequests(`WHERE status = 'SUBMITTED'`));
});

app.get("/api/employees", async (req, res) => {
  const department = req.query.department;
  const rows = department
    ? await all(`SELECT * FROM users WHERE role = 'EMPLOYEE' AND department = ? ORDER BY name`, [department])
    : await all(`SELECT * FROM users WHERE role = 'EMPLOYEE' ORDER BY name`);
  res.json(rows);
});

app.post("/api/admin/requests/:id/approve", async (req, res) => {
  const { department, employeeId } = req.query;
  await run(
    `UPDATE service_requests
     SET status = 'APPROVED', progress = CASE WHEN progress < 10 THEN 10 ELSE progress END,
         assigned_department = ?, assigned_employee_id = ?, updated_at = ?
     WHERE id = ?`,
    [department || null, employeeId || null, now(), req.params.id]
  );
  res.json(await requestDetails(req.params.id));
});

app.post("/api/admin/requests/:id/reject", async (req, res) => {
  const remarks = req.query.remarks || "Rejected by admin";
  await run(`UPDATE service_requests SET status = 'REJECTED', admin_remarks = ?, updated_at = ? WHERE id = ?`, [remarks, now(), req.params.id]);
  res.json(await requestDetails(req.params.id));
});

app.post("/api/admin/requests/:id/progress", async (req, res) => {
  const { progress, status, remarks } = req.query;
  await run(
    `UPDATE service_requests
     SET progress = COALESCE(?, progress), status = COALESCE(?, status), admin_remarks = COALESCE(?, admin_remarks), updated_at = ?
     WHERE id = ?`,
    [progress ? Number(progress) : null, status || null, remarks || null, now(), req.params.id]
  );
  res.json(await requestDetails(req.params.id));
});

app.post("/api/admin/requests/:id/final-upload", upload.array("files"), async (req, res) => {
  const adminId = Number(req.body.adminId);
  for (const file of req.files || []) {
    await run(
      `INSERT INTO documents (request_id, uploaded_by, document_role, file_name, file_path, mime_type, created_at)
       VALUES (?, ?, 'ADMIN_FINAL', ?, ?, ?, ?)`,
      [req.params.id, adminId, file.originalname, file.path, file.mimetype || "application/octet-stream", now()]
    );
  }
  await run(`UPDATE service_requests SET status = 'CLOSED', progress = 100, updated_at = ? WHERE id = ?`, [now(), req.params.id]);
  res.json(await requestDetails(req.params.id));
});

app.get("/api/employee/:employeeId/requests", async (req, res) => {
  const items = await listDetailedRequests(`WHERE assigned_employee_id = ?`, [req.params.employeeId]);
  res.json(items);
});

app.post("/api/employee/requests/:id/upload", upload.array("files"), async (req, res) => {
  const employeeId = Number(req.body.employeeId);
  const remarks = req.body.remarks || "Work submitted by employee";

  for (const file of req.files || []) {
    await run(
      `INSERT INTO documents (request_id, uploaded_by, document_role, file_name, file_path, mime_type, created_at)
       VALUES (?, ?, 'EMPLOYEE_SUBMISSION', ?, ?, ?, ?)`,
      [req.params.id, employeeId, file.originalname, file.path, file.mimetype || "application/octet-stream", now()]
    );
  }

  await run(
    `UPDATE service_requests SET status = 'COMPLETED', progress = 90, admin_remarks = ?, updated_at = ? WHERE id = ?`,
    [remarks, now(), req.params.id]
  );

  res.json(await requestDetails(req.params.id));
});

app.get("/api/documents/:id/download", async (req, res) => {
  const doc = await get(`SELECT * FROM documents WHERE id = ?`, [req.params.id]);
  if (!doc) return res.status(404).json({ error: "Document not found" });
  res.download(path.resolve(doc.file_path), doc.file_name);
});

app.post("/api/admin/emails", async (req, res) => {
  const { toEmail, subject, body } = req.body;
  const inserted = await run(
    `INSERT INTO email_records (to_email, subject, body, created_at) VALUES (?, ?, ?, ?)`,
    [toEmail, subject, body, now()]
  );
  const row = await get(`SELECT * FROM email_records WHERE id = ?`, [inserted.id]);
  res.json(row);
});

app.get("/api/admin/emails", async (_req, res) => {
  const rows = await all(`SELECT * FROM email_records ORDER BY created_at DESC`);
  res.json(rows);
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

await initDb();
app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
