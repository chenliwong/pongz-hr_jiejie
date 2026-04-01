// ============================================================
// hr-dashboard.js — HR Manager dashboard (uses real API)
// ============================================================

var EMOJI_OPTIONS = [
  "🌸","🦊","🌈","🐻","🌻","🦋","🍀","🐨","🌺","🦄",
  "🍭","🐸","🌷","🦁","🍬","🐙","🌙","🎈","🦩","🍩",
  "🐼","🦀","🌴","🎀","🍓","🐬","🌊","🎸","🦚","🍋"
];

var empEditId = null;
// Local cache of data fetched from API
var _employees = [];
var _leaves    = [];

function initDashboard() {
  // Check login — if no token, Cognito will redirect
  if (!requireLogin()) return;

  // HR dashboard: only HR managers should see the full dashboard
  // Non-HR users get a friendly message
  if (!isHRManager()) {
    document.getElementById("login-section").style.display = "none";
    document.getElementById("not-hr-msg").style.display = "block";
    return;
  }

  // Already authenticated via Cognito — skip the password form
  document.getElementById("login-section").style.display = "none";
  document.getElementById("dashboard-section").style.display = "block";
  loadAllData();
}

function loadAllData() {
  showDashToast("Loading data... ⏳");
  Promise.all([apiGetEmployees(), apiGetLeaves()])
    .then(function(results) {
      _employees = results[0];
      _leaves    = results[1];
      // Sync into the global EMPLOYEES array so shared helpers (getEmployee etc.) still work
      EMPLOYEES.length = 0;
      _employees.forEach(function(e) { EMPLOYEES.push(e); });
      LEAVE_RECORDS.length = 0;
      _leaves.forEach(function(r) { LEAVE_RECORDS.push(r); });

      renderDashboard();
      renderEmployeeManager();
    })
    .catch(function(err) {
      showDashToast("Failed to load data. Check your API config. ❌");
      console.error(err);
    });
}

// ---- Leave dashboard ----
function renderDashboard() {
  var pending  = _leaves.filter(function(r) { return r.status === "pending"; });
  var approved = _leaves.filter(function(r) { return r.status === "approved"; });
  var rejected = _leaves.filter(function(r) { return r.status === "rejected"; });

  document.getElementById("count-pending").textContent  = pending.length;
  document.getElementById("count-approved").textContent = approved.length;
  document.getElementById("count-rejected").textContent = rejected.length;

  renderLeaveTable("pending-table-body",  pending,  true);
  renderLeaveTable("approved-table-body", approved, false);
  renderLeaveTable("rejected-table-body", rejected, false);
}

function renderLeaveTable(tbodyId, records, showActions) {
  var tbody = document.getElementById(tbodyId);
  tbody.innerHTML = "";

  if (records.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-row">Nothing here yet ☀️</td></tr>';
    return;
  }

  records.forEach(function(r) {
    var emp = _employees.find(function(e) { return e.id == r.employeeId; });
    if (!emp) return;
    var submitter = _employees.find(function(e) { return e.id == r.submittedById; });
    var submittedByText = r.submittedById == r.employeeId
      ? "Self"
      : (submitter ? submitter.emoji + " " + submitter.name : "—");

    var actions = showActions
      ? '<button class="btn-approve" onclick="doApprove(\'' + r.id + '\')">Approve ✅</button> ' +
        '<button class="btn-reject"  onclick="doReject(\''  + r.id + '\')">Reject ❌</button>'
      : statusBadge(r.status) +
        ' <button class="btn-del-emp" onclick="doDeleteLeave(\'' + r.id + '\')" title="Delete record">🗑️</button>';

    var tr = document.createElement("tr");
    tr.id = "row-" + r.id;
    tr.innerHTML =
      '<td>' + emp.emoji + ' ' + emp.name + '</td>' +
      '<td>' + emp.dept + '</td>' +
      '<td>' + formatDate(r.startDate) + '</td>' +
      '<td>' + formatDate(r.endDate) + '</td>' +
      '<td>' + r.reason + '</td>' +
      '<td>' + submittedByText + '</td>' +
      '<td>' + actions + '</td>';
    tbody.appendChild(tr);
  });
}

function doApprove(leaveId) {
  apiUpdateLeaveStatus(leaveId, "approved")
    .then(function() {
      showDashToast("Leave approved! ✅");
      loadAllData();
    })
    .catch(function() { showDashToast("Error approving leave ❌"); });
}

function doReject(leaveId) {
  apiUpdateLeaveStatus(leaveId, "rejected")
    .then(function() {
      showDashToast("Leave rejected ❌");
      loadAllData();
    })
    .catch(function() { showDashToast("Error rejecting leave ❌"); });
}

function doDeleteLeave(leaveId) {
  if (confirm("Delete this leave record? This cannot be undone.")) {
    apiDeleteLeave(leaveId)
      .then(function() {
        showDashToast("Record deleted 🗑️");
        loadAllData();
      })
      .catch(function() { showDashToast("Error deleting record ❌"); });
  }
}

// ---- Employee Manager ----
function renderEmployeeManager() {
  var tbody = document.getElementById("emp-mgr-tbody");
  tbody.innerHTML = "";

  if (_employees.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty-row">No employees yet. Add one! 🌻</td></tr>';
    return;
  }

  _employees.forEach(function(emp) {
    var tr = document.createElement("tr");
    tr.innerHTML =
      '<td class="emp-emoji">' + emp.emoji + '</td>' +
      '<td class="emp-name">' + emp.name + '</td>' +
      '<td class="emp-dept">' + emp.dept + '</td>' +
      '<td>' +
        '<button class="btn-edit-emp" onclick="openEditModal(' + emp.id + ')">✏️ Edit</button> ' +
        '<button class="btn-del-emp"  onclick="confirmDeleteEmp(' + emp.id + ')">🗑️ Delete</button>' +
      '</td>';
    tbody.appendChild(tr);
  });
}

function openAddModal() {
  empEditId = null;
  document.getElementById("emp-modal-title").textContent = "➕ Add New Employee";
  document.getElementById("emp-name-input").value = "";
  document.getElementById("emp-dept-input").value = "";
  setSelectedEmoji("🌸");
  document.getElementById("emp-modal").classList.add("open");
}

function openEditModal(id) {
  var emp = _employees.find(function(e) { return e.id == id; });
  if (!emp) return;
  empEditId = id;
  document.getElementById("emp-modal-title").textContent = "✏️ Edit Employee";
  document.getElementById("emp-name-input").value = emp.name;
  document.getElementById("emp-dept-input").value = emp.dept;
  setSelectedEmoji(emp.emoji);
  document.getElementById("emp-modal").classList.add("open");
}

function closeEmpModal() {
  document.getElementById("emp-modal").classList.remove("open");
}

function setSelectedEmoji(emoji) {
  document.querySelectorAll(".emoji-opt").forEach(function(el) {
    el.classList.toggle("selected", el.dataset.emoji === emoji);
  });
  document.getElementById("emp-emoji-val").value = emoji;
}

function onEmojiPick(el) {
  setSelectedEmoji(el.dataset.emoji);
}

function saveEmpModal() {
  var name  = document.getElementById("emp-name-input").value.trim();
  var dept  = document.getElementById("emp-dept-input").value.trim();
  var emoji = document.getElementById("emp-emoji-val").value || "🌸";

  if (!name || !dept) {
    showDashToast("Name and department are required 🌻");
    return;
  }

  var promise = (empEditId === null)
    ? apiAddEmployee(name, dept, emoji)
    : apiUpdateEmployee(empEditId, name, dept, emoji);

  promise
    .then(function() {
      showDashToast(empEditId === null ? "Employee added! 🎉" : "Employee updated! ✅");
      closeEmpModal();
      loadAllData();
    })
    .catch(function() { showDashToast("Error saving employee ❌"); });
}

function confirmDeleteEmp(id) {
  var emp = _employees.find(function(e) { return e.id == id; });
  if (!emp) return;
  if (confirm("Delete " + emp.emoji + " " + emp.name + "? This cannot be undone.")) {
    apiDeleteEmployee(id)
      .then(function() {
        showDashToast("Employee removed 🗑️");
        loadAllData();
      })
      .catch(function() { showDashToast("Error deleting employee ❌"); });
  }
}

function showDashToast(msg) {
  var t = document.getElementById("dash-toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(function() { t.classList.remove("show"); }, 3000);
}

window.addEventListener("DOMContentLoaded", initDashboard);
