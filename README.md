# ☀️ HR Jiejie Portal

A fun, pastel-themed HR leave management portal built for small teams.

---

## What it does
- **Home page** — shows today's date and all employees with their live attendance/leave status
- **Employees page** — select one or more employees and apply leave on their behalf
- **Apply Leave** — 3-step form (fill → review → confirm) with leave reason dropdown
- **HR Dashboard** — password-protected (Cognito) dashboard to approve/reject leaves and manage the employee directory (add/edit/delete)

---

## Project Structure
```
hr-jiejie/
├── hr-portal/                  # Frontend (hosted on S3 + CloudFront)
│   ├── index.html              # Home page
│   ├── employees.html          # Employee directory + leave selector
│   ├── apply-leave.html        # Leave application form
│   ├── hr-dashboard.html       # HR Manager dashboard
│   ├── css/
│   │   └── style.css           # Butter yellow → cyan theme
│   └── js/
│       ├── data.js             # Runtime arrays (no hardcoded data)
│       ├── app.js              # Shared helpers (date, localStorage utils)
│       ├── api.js              # All API calls + Cognito auth logic
│       ├── home.js             # Home page logic
│       ├── employees.js        # Employee list + leave selection
│       ├── apply-leave.js      # Leave form logic
│       └── hr-dashboard.js     # HR dashboard logic
│
└── hr-portal-backend/          # Backend (AWS Lambda + DynamoDB)
    ├── lambda/
    │   ├── employees.js        # Lambda: CRUD for employees
    │   ├── leaves.js           # Lambda: CRUD for leave records
    │   └── package.json        # AWS SDK dependency
    ├── CSS template.css        # Cognito Hosted UI custom styles
    └── AWS_SETUP_GUIDE.md      # Detailed original setup notes
```

---

## Architecture
```
Browser (CloudFront URL)
        │
        │  HTTPS + Bearer token (Cognito id_token)
        ▼
API Gateway (HTTP API)
        │
        ├── ANY /employees  ──►  Lambda: hr-portal-employees  ──►  DynamoDB: hr_employees
        └── ANY /leaves     ──►  Lambda: hr-portal-leaves     ──►  DynamoDB: hr_leaves

Auth:   AWS Cognito User Pool (Hosted UI)
Host:   S3 (private) + CloudFront (HTTPS)
```
