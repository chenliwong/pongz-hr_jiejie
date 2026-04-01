// ============================================================
// app.js — Shared application logic (CRUD, helpers)
// ============================================================

// ---------- Storage helpers ----------
function saveLeaves() {
  localStorage.setItem("hr_leaves", JSON.stringify(LEAVE_RECORDS));
  localStorage.setItem("hr_leave_next_id", String(_nextLeaveId));
}

function loadLeaves() {
  var stored = localStorage.getItem("hr_leaves");
  if (stored) {
    var parsed = JSON.parse(stored);
    LEAVE_RECORDS.length = 0;
    parsed.forEach(function(r) { LEAVE_RECORDS.push(r); });
  }
  var nid = localStorage.getItem("hr_leave_next_id");
  if (nid) { _nextLeaveId = parseInt(nid, 10); }
}

function saveEmployees() {
  localStorage.setItem("hr_employees", JSON.stringify(EMPLOYEES));
  localStorage.setItem("hr_emp_next_id", String(_nextEmpId));
}

function loadEmployees() {
  var stored = localStorage.getItem("hr_employees");
  if (stored) {
    var parsed = JSON.parse(stored);
    EMPLOYEES.length = 0;
    parsed.forEach(function(e) { EMPLOYEES.push(e); });
  }
  var nid = localStorage.getItem("hr_emp_next_id");
  if (nid) { _nextEmpId = parseInt(nid, 10); }
}

// ---------- Date helpers ----------
function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function formatDate(dateStr) {
  var d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-SG", { day: "2-digit", month: "short", year: "numeric" });
}

function isDateInRange(dateStr, startStr, endStr) {
  return dateStr >= startStr && dateStr <= endStr;
}

// ---------- Employee helpers ----------
function getEmployee(id) {
  return EMPLOYEES.find(function(e) { return e.id === id; });
}

// Employee CRUD
function addEmployee(name, dept, emoji) {
  var emp = { id: _nextEmpId++, name: name, dept: dept, emoji: emoji };
  EMPLOYEES.push(emp);
  saveEmployees();
  return emp;
}

function updateEmployee(id, name, dept, emoji) {
  var emp = getEmployee(id);
  if (emp) {
    emp.name = name;
    emp.dept = dept;
    emp.emoji = emoji;
    saveEmployees();
  }
}

function deleteEmployee(id) {
  var idx = EMPLOYEES.findIndex(function(e) { return e.id === id; });
  if (idx !== -1) {
    EMPLOYEES.splice(idx, 1);
    saveEmployees();
  }
}

// ---------- Leave CRUD ----------
function addLeave(employeeId, startDate, endDate, reason, submittedBy) {
  var record = {
    id: getNextLeaveId(),
    employeeId: parseInt(employeeId, 10),
    startDate: startDate,
    endDate: endDate,
    reason: reason,
    status: "pending",
    submittedBy: parseInt(submittedBy, 10)
  };
  LEAVE_RECORDS.push(record);
  saveLeaves();
  return record;
}

function updateLeaveStatus(leaveId, status) {
  var record = LEAVE_RECORDS.find(function(r) { return r.id === leaveId; });
  if (record) {
    record.status = status;
    saveLeaves();
  }
}

function deleteLeave(leaveId) {
  var idx = LEAVE_RECORDS.findIndex(function(r) { return r.id === leaveId; });
  if (idx !== -1) {
    LEAVE_RECORDS.splice(idx, 1);
    saveLeaves();
  }
}

function getLeavesForEmployee(employeeId) {
  return LEAVE_RECORDS.filter(function(r) { return r.employeeId === employeeId; });
}

// Returns approved leaves that cover today
function getActiveLeaveToday(employeeId) {
  var today = todayStr();
  return LEAVE_RECORDS.find(function(r) {
    return r.employeeId === employeeId &&
           r.status === "approved" &&
           isDateInRange(today, r.startDate, r.endDate);
  });
}

// Returns upcoming approved/pending leaves (start date > today)
function getUpcomingLeaves(employeeId) {
  var today = todayStr();
  return LEAVE_RECORDS.filter(function(r) {
    return r.employeeId === employeeId &&
           r.status !== "rejected" &&
           r.startDate > today;
  });
}

// ---------- Status badge ----------
function statusBadge(status) {
  var map = {
    pending:  { label: "Pending ⏳",  cls: "badge-pending" },
    approved: { label: "Approved ✅", cls: "badge-approved" },
    rejected: { label: "Rejected ❌", cls: "badge-rejected" }
  };
  var s = map[status] || { label: status, cls: "" };
  return '<span class="badge ' + s.cls + '">' + s.label + '</span>';
}

// ---------- HR password ----------
var HR_PASSWORD = "12345";

function checkHRPassword(input) {
  return input === HR_PASSWORD;
}
