// apply-leave.js — Leave application form, submits to API

var applyState = {
  selectedIds: [],
  employees:   [],
  formData:    null
};

function initApplyLeave() {
  if (!requireLogin()) return;

  var raw = sessionStorage.getItem("selected_employees");
  if (raw) applyState.selectedIds = JSON.parse(raw);

  // Use cached employee list if available, else fetch
  var cached = sessionStorage.getItem("cached_employees");
  if (cached) {
    applyState.employees = JSON.parse(cached);
    setupForm();
  } else {
    apiGetEmployees().then(function(emps) {
      applyState.employees = emps;
      setupForm();
    });
  }
}

function setupForm() {
  var forDiv = document.getElementById("applying-for");
  if (applyState.selectedIds.length === 0) {
    forDiv.innerHTML = '<span class="leave-tag none">No employees selected. <a href="employees.html">Go back</a></span>';
  } else {
    forDiv.innerHTML = applyState.selectedIds.map(function(id) {
      var emp = applyState.employees.find(function(e) { return e.id == id; });
      return emp ? '<span class="emp-chip">' + emp.emoji + ' ' + emp.name + '</span>' : '';
    }).join(" ");
  }

  // Populate reason dropdown
  var select = document.getElementById("leave-reason");
  select.innerHTML = '<option value="">-- Select a reason --</option>';
  LEAVE_REASONS.forEach(function(r) {
    var opt = document.createElement("option");
    opt.value = r; opt.textContent = r;
    select.appendChild(opt);
  });

  var today = todayStr();
  document.getElementById("start-date").min = today;
  document.getElementById("end-date").min   = today;

  document.getElementById("leave-form").addEventListener("submit", onFormSubmit);
  document.getElementById("btn-edit").addEventListener("click", backToForm);
  document.getElementById("btn-confirm").addEventListener("click", confirmSubmit);
}

function onFormSubmit(e) {
  e.preventDefault();
  var start  = document.getElementById("start-date").value;
  var end    = document.getElementById("end-date").value;
  var reason = document.getElementById("leave-reason").value;

  if (!start || !end || !reason)   { showToast("Please fill in all fields 🌸"); return; }
  if (end < start)                 { showToast("End date can't be before start date 😅"); return; }
  if (applyState.selectedIds.length === 0) { showToast("No employees selected!"); return; }

  applyState.formData = { start: start, end: end, reason: reason };
  showReview();
}

function showReview() {
  document.getElementById("step-form").style.display   = "none";
  document.getElementById("step-review").style.display = "block";

  var fd = applyState.formData;
  var empList = applyState.selectedIds.map(function(id) {
    var emp = applyState.employees.find(function(e) { return e.id == id; });
    return emp ? '<li>' + emp.emoji + ' ' + emp.name + ' (' + emp.dept + ')</li>' : '';
  }).join("");

  document.getElementById("review-content").innerHTML =
    '<div class="review-card">' +
      '<p><strong>Employee(s):</strong></p><ul>' + empList + '</ul>' +
      '<p><strong>From:</strong> ' + formatDate(fd.start) + '</p>' +
      '<p><strong>To:</strong> '   + formatDate(fd.end)   + '</p>' +
      '<p><strong>Reason:</strong> ' + fd.reason + '</p>' +
    '</div>';
}

function backToForm() {
  document.getElementById("step-form").style.display   = "block";
  document.getElementById("step-review").style.display = "none";
}

function confirmSubmit() {
  var fd = applyState.formData;
  var caller = getCurrentUser(); // from api.js
  var callerSub = caller ? caller.sub : "";

  var promises = applyState.selectedIds.map(function(id) {
    var emp = applyState.employees.find(function(e) { return e.id == id; });
    var empSub = (emp && emp.cognitoSub) ? emp.cognitoSub : String(id);
    return apiSubmitLeave(id, empSub, fd.start, fd.end, fd.reason, id);
  });

  Promise.all(promises)
    .then(function() {
      sessionStorage.removeItem("selected_employees");
      sessionStorage.removeItem("cached_employees");
      document.getElementById("step-review").style.display = "none";
      document.getElementById("step-done").style.display   = "block";
    })
    .catch(function(err) {
      console.error(err);
      showToast("Submission failed. Please try again ❌");
    });
}

function showToast(msg) {
  var t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(function() { t.classList.remove("show"); }, 3000);
}

window.addEventListener("DOMContentLoaded", initApplyLeave);
