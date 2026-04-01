// employees.js — Employee list page, loads from API

var selectedEmployeeIds = [];
var _empList = [];

function renderEmployeeList(employees, leaves) {
  _empList = employees;
  var list = document.getElementById("employee-checklist");
  list.innerHTML = "";

  if (employees.length === 0) {
    list.innerHTML = '<li style="color:var(--text-light);padding:1rem;">No employees found. HR can add them via the dashboard.</li>';
    return;
  }

  var todayISO = todayStr();
  employees.forEach(function(emp) {
    var activeLeave = leaves.find(function(r) {
      return r.employeeId == emp.id &&
             r.status === "approved" &&
             todayISO >= r.startDate && todayISO <= r.endDate;
    });

    var statusLabel = (activeLeave && activeLeave.reason !== REMOTE_WORK_REASON)
      ? '<span class="status-pill status-leave">On Leave 🏖️</span>'
      : '<span class="status-pill status-work">At Work 💼</span>';

    var li = document.createElement("li");
    li.className = "emp-check-item";
    li.innerHTML =
      '<label class="emp-check-label">' +
        '<input type="checkbox" class="emp-checkbox" value="' + emp.id + '" onchange="onCheckChange()">' +
        '<span class="emp-check-emoji">' + emp.emoji + '</span>' +
        '<span class="emp-check-name">' + emp.name + '</span>' +
        '<span class="emp-check-dept">(' + emp.dept + ')</span>' +
        statusLabel +
      '</label>';
    list.appendChild(li);
  });
}

function onCheckChange() {
  var checkboxes = document.querySelectorAll(".emp-checkbox:checked");
  selectedEmployeeIds = Array.prototype.map.call(checkboxes, function(cb) {
    return parseInt(cb.value, 10);
  });

  var btn = document.getElementById("kitkat-btn");
  var hint = document.getElementById("selection-hint");
  if (selectedEmployeeIds.length > 0) {
    btn.disabled = false;
    var names = selectedEmployeeIds.map(function(id) {
      var emp = _empList.find(function(e) { return e.id == id; });
      return emp ? emp.emoji + " " + emp.name : id;
    }).join(", ");
    hint.textContent = "Selected: " + names;
  } else {
    btn.disabled = true;
    hint.textContent = "Select at least one employee to apply leave for.";
  }
}

function goApplyLeave() {
  if (selectedEmployeeIds.length === 0) return;
  sessionStorage.setItem("selected_employees", JSON.stringify(selectedEmployeeIds));
  // Also cache the employee list so apply-leave page can use it without another API call
  sessionStorage.setItem("cached_employees", JSON.stringify(_empList));
  window.location.href = "apply-leave.html";
}

window.addEventListener("DOMContentLoaded", function() {
  if (!requireLogin()) return;

  Promise.all([apiGetEmployees(), apiGetLeaves()])
    .then(function(results) {
      renderEmployeeList(results[0], results[1]);
      document.getElementById("kitkat-btn").addEventListener("click", goApplyLeave);
    })
    .catch(function(err) {
      console.error(err);
      document.getElementById("employee-checklist").innerHTML =
        '<li style="color:var(--text-light);padding:1rem;">Failed to load employees ❌</li>';
    });
});
