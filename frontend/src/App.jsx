import { useEffect, useMemo, useState } from "react";

const API = "http://localhost:8080/api";

async function apiFetch(path, options = {}) {
  const response = await fetch(`${API}${path}`, options);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || "Request failed");
  }
  const contentType = response.headers.get("content-type") || "";
  return contentType.includes("application/json") ? response.json() : response.text();
}

function Icon({ type }) {
  const paths = {
    profile: "M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm0 2c-3.3 0-6 2-6 4.5V20h12v-1.5C18 16 15.3 14 12 14Z",
    process: "M4 4h16v4H4zm0 8h16v8H4z",
    progress: "M4 18h3V9H4zm6 0h3V5h-3zm6 0h3v-7h-3z",
    email: "M4 6h16v12H4zm1 1 7 5 7-5",
    approve: "m8 12 3 3 5-6",
    employee: "M5 19h14M12 5v8",
    login: "M10 17 5 12l5-5M5 12h10M15 5h4v14h-4"
  };
  return (
    <span className="icon-wrap" aria-hidden="true">
      <svg viewBox="0 0 24 24" className="icon">
        <path d={paths[type] || paths.profile} />
      </svg>
    </span>
  );
}

function Header({ user, onLogout }) {
  return (
    <div className="header">
      <div>
        <p className="eyebrow">Dashboard</p>
        <h1 className="title-row"><Icon type="process" /> CA Service Platform</h1>
      </div>
      <div className="header-user">
        <span className="pill role-pill">{user.role}</span>
        <span>{user.name}</span>
        <button onClick={onLogout} className="secondary logout-btn">
          Logout
        </button>
      </div>
    </div>
  );
}

function ProfileCard({ user, setUser }) {
  const [form, setForm] = useState({ name: user.name || "", phone: user.phone || "", address: user.address || "" });
  const [msg, setMsg] = useState("");

  useEffect(() => {
    setForm({ name: user.name || "", phone: user.phone || "", address: user.address || "" });
  }, [user]);

  const save = async () => {
    const updated = await apiFetch(`/users/${user.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form })
    });
    setUser(updated);
    setMsg("Profile updated");
  };

  return (
    <div className="card">
      <h2 className="section-title"><Icon type="profile" /> Profile</h2>
      <label>Name</label>
      <input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
      <label>Email</label>
      <input value={user.email} disabled />
      <label>Phone</label>
      <input value={form.phone || ""} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} />
      <label>Address</label>
      <input value={form.address || ""} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} />
      <button onClick={save}>Save Profile</button>
      {msg ? <p className="small">{msg}</p> : null}
    </div>
  );
}

function RequestCard({ item }) {
  const statusClass = `pill status-${String(item.status || "").toLowerCase()}`;
  return (
    <div className="request-item">
      <div className="row">
        <div>
          <strong>{item.processType.name}</strong>
        </div>
        <div style={{ textAlign: "right" }}>
          <span className={statusClass}>{item.status}</span>
        </div>
      </div>
      <p className="small">Customer: {item.customer.name}</p>
      <p className="small">Department: {item.assignedDepartment || "-"}</p>
      <p className="small">Employee: {item.assignedEmployee?.name || "-"}</p>
      <p className="small">Admin Remarks: {item.adminRemarks || "-"}</p>
      <div className="progress">
        <div className="progress-bar" style={{ width: `${item.progress || 0}%` }} />
      </div>
      <p className="small">Progress: {item.progress || 0}%</p>
      <p className="small">Documents:</p>
      {item.documents?.length ? (
        item.documents.map((doc) => (
          <div key={doc.id}>
            <a className="file-link" href={`${API}/documents/${doc.id}/download`} target="_blank" rel="noreferrer">
              {doc.fileName}
            </a>
            <span className="small"> ({doc.documentRole} by {doc.uploadedBy})</span>
          </div>
        ))
      ) : (
        <p className="small">No documents yet</p>
      )}
    </div>
  );
}

function CustomerPage({ user, setUser }) {
  const [processTypes, setProcessTypes] = useState([]);
  const [selected, setSelected] = useState("");
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState([]);
  const [showDocsModal, setShowDocsModal] = useState(false);
  const [requests, setRequests] = useState([]);

  const chosenProcess = useMemo(() => processTypes.find((p) => String(p.id) === selected), [processTypes, selected]);

  const load = async () => {
    const [types, reqs] = await Promise.all([apiFetch("/process-types"), apiFetch(`/customer/${user.id}/requests`)]);
    setProcessTypes(types);
    setRequests(reqs);
  };

  useEffect(() => { load(); }, []);

  const submit = async () => {
    if (!selected) return;
    const formData = new FormData();
    formData.append("customerId", user.id);
    formData.append("processTypeId", selected);
    formData.append("notes", notes);
    for (const file of files) formData.append("files", file);
    await apiFetch("/customer/requests", { method: "POST", body: formData });
    setNotes("");
    setFiles([]);
    await load();
  };

  return (
    <>
      <Header user={user} onLogout={() => window.location.reload()} />
      <div className="main-grid">
        <ProfileCard user={user} setUser={setUser} />
        <div className="card">
          <h2 className="section-title"><Icon type="process" /> Start New Process</h2>
          <p className="small">Choose a CA service, review required documents, then upload files.</p>
          <label>Select Process</label>
          <select value={selected} onChange={(e) => setSelected(e.target.value)}>
            <option value="">Choose one</option>
            {processTypes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button className="secondary" onClick={() => chosenProcess && setShowDocsModal(true)} disabled={!chosenProcess}>View Required Documents</button>
          <label>Notes</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
          <label>Upload Documents (Multiple)</label>
          <input type="file" multiple onChange={(e) => setFiles(Array.from(e.target.files || []))} />
          <button onClick={submit}>Submit Process Request</button>
          <p className="small">Selected files: {files.map((f) => f.name).join(", ") || "None"}</p>
        </div>

        <div className="card" style={{ gridColumn: "1 / -1" }}>
          <h2 className="section-title"><Icon type="progress" /> My Process Progress</h2>
          <p className="small">Track approvals, progress, and all submitted documents.</p>
          {requests.length ? requests.map((item) => <RequestCard key={item.id} item={item} />) : <p>No requests yet.</p>}
        </div>
      </div>

      {showDocsModal && chosenProcess ? (
        <div className="modal-overlay">
          <div className="modal">
            <h3>{chosenProcess.name} - Required Documents</h3>
            <p>{chosenProcess.required_docs}</p>
            <button onClick={() => setShowDocsModal(false)}>Close</button>
          </div>
        </div>
      ) : null}
    </>
  );
}

function AdminPage({ user, setUser }) {
  const [pending, setPending] = useState([]);
  const [allRequests, setAllRequests] = useState([]);
  const [emails, setEmails] = useState([]);
  const [departments] = useState(["Tax", "GST", "Audit", "Compliance"]);
  const [employeeMap, setEmployeeMap] = useState({});
  const [assignment, setAssignment] = useState({});
  const [emailForm, setEmailForm] = useState({ toEmail: "", subject: "", body: "" });
  const [progressMap, setProgressMap] = useState({});

  const load = async () => {
    const [p, allReq, em] = await Promise.all([apiFetch("/admin/requests/pending"), apiFetch("/admin/requests"), apiFetch("/admin/emails")]);
    setPending(p);
    setAllRequests(allReq);
    setEmails(em);
  };

  useEffect(() => { load(); }, []);

  const loadEmployeesForDept = async (dept) => {
    const data = await apiFetch(`/employees?department=${encodeURIComponent(dept)}`);
    setEmployeeMap((m) => ({ ...m, [dept]: data }));
  };

  const approve = async (reqId) => {
    const entry = assignment[reqId];
    if (!entry?.department || !entry?.employeeId) return;
    await apiFetch(`/admin/requests/${reqId}/approve?department=${encodeURIComponent(entry.department)}&employeeId=${entry.employeeId}`, { method: "POST" });
    await load();
  };

  const reject = async (reqId) => {
    await apiFetch(`/admin/requests/${reqId}/reject?remarks=${encodeURIComponent("Rejected by admin")}`, { method: "POST" });
    await load();
  };

  const saveProgress = async (reqId) => {
    const p = progressMap[reqId] || {};
    const params = new URLSearchParams();
    if (p.progress !== undefined && p.progress !== "") params.set("progress", p.progress);
    if (p.status) params.set("status", p.status);
    if (p.remarks) params.set("remarks", p.remarks);
    await apiFetch(`/admin/requests/${reqId}/progress?${params.toString()}`, { method: "POST" });
    await load();
  };

  const sendMail = async () => {
    await apiFetch("/admin/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(emailForm)
    });
    setEmailForm({ toEmail: "", subject: "", body: "" });
    await load();
  };

  const finalUpload = async (reqId, files) => {
    if (!files.length) return;
    const formData = new FormData();
    formData.append("adminId", user.id);
    files.forEach((f) => formData.append("files", f));
    await apiFetch(`/admin/requests/${reqId}/final-upload`, { method: "POST", body: formData });
    await load();
  };

  return (
    <>
      <Header user={user} onLogout={() => window.location.reload()} />
      <div className="main-grid">
        <ProfileCard user={user} setUser={setUser} />
        <div className="card">
          <h2 className="section-title"><Icon type="email" /> Email Records</h2>
          <p className="small">Log and send customer communication updates.</p>
          <label>To</label>
          <input value={emailForm.toEmail} onChange={(e) => setEmailForm((p) => ({ ...p, toEmail: e.target.value }))} />
          <label>Subject</label>
          <input value={emailForm.subject} onChange={(e) => setEmailForm((p) => ({ ...p, subject: e.target.value }))} />
          <label>Body</label>
          <textarea rows={3} value={emailForm.body} onChange={(e) => setEmailForm((p) => ({ ...p, body: e.target.value }))} />
          <button onClick={sendMail}>Save / Send Mail Record</button>
          <h3>History</h3>
          {emails.map((e) => (
            <div className="request-item" key={e.id}>
              <div><strong>{e.to_email}</strong></div>
              <div className="small">{e.subject}</div>
              <div className="small">{e.body}</div>
            </div>
          ))}
        </div>

        <div className="card" style={{ gridColumn: "1 / -1" }}>
          <h2 className="section-title"><Icon type="approve" /> Approve / Reject Requests</h2>
          <p className="small">Approve requests and assign department + employee for execution.</p>
          {pending.length ? pending.map((r) => (
            <div key={r.id} className="request-item">
              <div><strong>#{r.id} - {r.processType.name}</strong> ({r.customer.name})</div>
              <div className="small">Required Docs: {r.processType.requiredDocs}</div>
              <div className="row">
                <div>
                  <label>Department</label>
                  <select
                    value={assignment[r.id]?.department || ""}
                    onChange={async (e) => {
                      const department = e.target.value;
                      setAssignment((p) => ({ ...p, [r.id]: { ...p[r.id], department } }));
                      await loadEmployeesForDept(department);
                    }}
                  >
                    <option value="">Choose</option>
                    {departments.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label>Employee</label>
                  <select
                    value={assignment[r.id]?.employeeId || ""}
                    onChange={(e) => setAssignment((p) => ({ ...p, [r.id]: { ...p[r.id], employeeId: e.target.value } }))}
                  >
                    <option value="">Choose</option>
                    {(employeeMap[assignment[r.id]?.department] || []).map((emp) => (
                      <option key={emp.id} value={emp.id}>{emp.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="row">
                <button onClick={() => approve(r.id)}>Approve & Assign</button>
                <button className="warning" onClick={() => reject(r.id)}>Reject</button>
              </div>
            </div>
          )) : <p>No pending requests.</p>}
        </div>

        <div className="card" style={{ gridColumn: "1 / -1" }}>
          <h2 className="section-title"><Icon type="progress" /> Progress and Completion</h2>
          <p className="small">Update live progress and upload final documents for customers.</p>
          {allRequests.map((r) => (
            <div key={r.id} className="request-item">
              <RequestCard item={r} />
              <div className="row">
                <input
                  type="number"
                  min="0"
                  max="100"
                  placeholder="Progress %"
                  value={progressMap[r.id]?.progress || ""}
                  onChange={(e) => setProgressMap((p) => ({ ...p, [r.id]: { ...p[r.id], progress: e.target.value } }))}
                />
                <select
                  value={progressMap[r.id]?.status || ""}
                  onChange={(e) => setProgressMap((p) => ({ ...p, [r.id]: { ...p[r.id], status: e.target.value } }))}
                >
                  <option value="">Status</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
                <input
                  placeholder="Admin remarks"
                  value={progressMap[r.id]?.remarks || ""}
                  onChange={(e) => setProgressMap((p) => ({ ...p, [r.id]: { ...p[r.id], remarks: e.target.value } }))}
                />
              </div>
              <button onClick={() => saveProgress(r.id)}>Update Progress</button>
              <label>Upload final documents for customer</label>
              <input type="file" multiple onChange={(e) => finalUpload(r.id, Array.from(e.target.files || []))} />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function EmployeePage({ user, setUser }) {
  const [requests, setRequests] = useState([]);
  const [remarks, setRemarks] = useState({});

  const load = async () => {
    const data = await apiFetch(`/employee/${user.id}/requests`);
    setRequests(data);
  };

  useEffect(() => { load(); }, []);

  const submitWork = async (requestId, files) => {
    if (!files.length) return;
    const formData = new FormData();
    formData.append("employeeId", user.id);
    formData.append("remarks", remarks[requestId] || "Work submitted");
    files.forEach((f) => formData.append("files", f));
    await apiFetch(`/employee/requests/${requestId}/upload`, { method: "POST", body: formData });
    await load();
  };

  return (
    <>
      <Header user={user} onLogout={() => window.location.reload()} />
      <div className="main-grid">
        <ProfileCard user={user} setUser={setUser} />

        <div className="card" style={{ gridColumn: "1 / -1" }}>
          <h2 className="section-title"><Icon type="employee" /> Assigned Processes</h2>
          <p className="small">Work on assigned processes and upload completed files to admin.</p>
          {requests.length ? requests.map((r) => (
            <div key={r.id} className="request-item">
              <RequestCard item={r} />
              <label>Employee Work Notes</label>
              <input value={remarks[r.id] || ""} onChange={(e) => setRemarks((p) => ({ ...p, [r.id]: e.target.value }))} />
              <label>Upload completed documents to Admin</label>
              <input type="file" multiple onChange={(e) => submitWork(r.id, Array.from(e.target.files || []))} />
            </div>
          )) : <p>No requests assigned yet.</p>}
        </div>
      </div>
    </>
  );
}

function Login({ onLogin }) {
  const [role, setRole] = useState("CUSTOMER");
  const [users, setUsers] = useState([]);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const loadUsers = async () => {
      const data = await apiFetch(`/users?role=${role}`);
      setUsers(data);
      setEmail(data[0]?.email || "");
    };
    loadUsers();
  }, [role]);

  const login = async () => {
    try {
      setError("");
      const user = await apiFetch(`/login?email=${encodeURIComponent(email)}`);
      onLogin(user);
    } catch {
      setError("Unable to login with selected user.");
    }
  };

  return (
    <div className="app-shell login-wrap">
      <div className="card">
        <p className="eyebrow">Welcome</p>
        <h2 className="section-title"><Icon type="login" /> Login</h2>
        <p className="small">Select role and user to enter the CA platform.</p>
        <label>Select Role</label>
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="CUSTOMER">Customer</option>
          <option value="ADMIN">Admin</option>
          <option value="EMPLOYEE">Employee</option>
        </select>
        <label>Select User Email</label>
        <select value={email} onChange={(e) => setEmail(e.target.value)}>
          {users.map((u) => <option key={u.id} value={u.email}>{u.name} ({u.email})</option>)}
        </select>
        <button onClick={login}>Enter Platform</button>
        {error ? <p className="small" style={{ color: "#a43d3d" }}>{error}</p> : null}
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);

  if (!user) return <Login onLogin={setUser} />;

  return (
    <div className="app-shell">
      {user.role === "CUSTOMER" && <CustomerPage user={user} setUser={setUser} />}
      {user.role === "ADMIN" && <AdminPage user={user} setUser={setUser} />}
      {user.role === "EMPLOYEE" && <EmployeePage user={user} setUser={setUser} />}
    </div>
  );
}
