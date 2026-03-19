# CA Service Platform (React + Node.js)

This project includes:
- Frontend: React (Vite)
- Backend: Node.js + Express
- Database: SQLite

Theme is simple green and beige.

## Features

### Customer
- Profile (edit)
- Logout (top-right)
- Select CA process
- Popup showing required documents
- Upload multiple documents
- Track status/progress of submitted process
- View/download submitted and final documents

### Admin
- Profile (edit)
- Email records (custom email entries)
- Approve/reject requests
- Assign department and employee after approval
- Update progress/status and remarks
- Upload final output files for customers

### Employee
- Profile (edit)
- View assigned approved requests
- Upload completed documents to admin
- Rework flow supported through admin status/remarks updates

## Folder Structure

- `backend/` Express API + SQLite DB
- `frontend/` React app

## Run Backend

```powershell
cd "C:\Users\Dell\Documents\New project\backend"
npm install
npm run dev
```

Backend runs on: `http://localhost:8080`

## Run Frontend

```powershell
cd "C:\Users\Dell\Documents\New project\frontend"
npm install
npm run dev
```

Frontend runs on: `http://localhost:5173`

## Demo Users

- Admin: `admin@ca.com`
- Customers: `customer1@ca.com`, `customer2@ca.com`
- Employees: `neha.tax@ca.com`, `rohan.gst@ca.com`, `isha.audit@ca.com`

## Main API Endpoints

- `GET /api/login?email=...`
- `GET /api/users?role=CUSTOMER|ADMIN|EMPLOYEE`
- `PUT /api/users/:id`
- `GET /api/process-types`
- `POST /api/customer/requests` (multipart)
- `GET /api/customer/:customerId/requests`
- `GET /api/admin/requests`
- `GET /api/admin/requests/pending`
- `POST /api/admin/requests/:id/approve`
- `POST /api/admin/requests/:id/reject`
- `POST /api/admin/requests/:id/progress`
- `POST /api/admin/requests/:id/final-upload` (multipart)
- `GET /api/employee/:employeeId/requests`
- `POST /api/employee/requests/:id/upload` (multipart)
- `GET /api/documents/:id/download`
- `POST /api/admin/emails`
- `GET /api/admin/emails`
