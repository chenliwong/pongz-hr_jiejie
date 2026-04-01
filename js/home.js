// home.js — Home page, loads data from API

function renderHome(employees, leaves) {
  var today = new Date();
  var options = { weekday: "long", year: "numeric", month: "long", day: "numeric" };
  document.getElementById("today-date").textContent = today.toLocaleDateString("en-SG", options);

  var todayISO = todayStr();
  var tbody = document.getElementById("employee-table-body");
  tbody.innerHTML = "";

  if (employees.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-row">No employees yet. HR can add them via the dashboard 🌻</td></tr>';
    return;
  }

  employees.forEach(function(emp) {
    // Find an approved leave covering today
    var activeLeave = leaves.find(function(r) {
      return r.employeeId == emp.id &&
             r.status === "approved" &&
             todayISO >= r.startDate && todayISO <= r.endDate;
    });

    // Upcoming approved/pending leaves
    var upcoming = leaves.filter(function(r) {
      return r.employeeId == emp.id &&
             r.status !== "rejected" &&
             r.startDate > todayISO;
    });

    var statusText, statusClass, remoteTag = "";
    if (activeLeave && activeLeave.reason === REMOTE_WORK_REASON) {
      statusText = "At Work 💼";
      statusClass = "status-work";
      remoteTag = '<br><span class="status-pill status-remote" style="margin-top:4px;">But remotely~ 😎</span>';
    } else if (activeLeave) {
      statusText = "On Leave 🏖️";
      statusClass = "status-leave";
    } else {
      statusText = "At Work 💼";
      statusClass = "status-work";
    }

    var leaveInfo = "";
    if (activeLeave && activeLeave.reason === REMOTE_WORK_REASON) {
      leaveInfo = '<span class="leave-tag current" style="background:#c8f0ec;color:#1a6a60;">Working remotely 😎 (' +
                  formatDate(activeLeave.startDate) + ' – ' + formatDate(activeLeave.endDate) + ')</span>';
    } else if (activeLeave) {
      leaveInfo = '<span class="leave-tag current">Now: ' + activeLeave.reason +
                  ' (' + formatDate(activeLeave.startDate) + ' – ' + formatDate(activeLeave.endDate) + ')</span>';
    }
    upcoming.forEach(function(u) {
      leaveInfo += '<span class="leave-tag upcoming">Upcoming: ' + u.reason +
                   ' (' + formatDate(u.startDate) + ' – ' + formatDate(u.endDate) + ')' +
                   (u.status === "pending" ? ' ⏳' : '') + '</span>';
    });
    if (!leaveInfo) {
      leaveInfo = '<span class="leave-tag none">No upcoming leave 🌟</span>';
    }

    var tr = document.createElement("tr");
    tr.innerHTML =
      '<td class="emp-emoji">' + emp.emoji + '</td>' +
      '<td class="emp-name">' + emp.name + '</td>' +
      '<td class="emp-dept">' + emp.dept + '</td>' +
      '<td><span class="status-pill ' + statusClass + '">' + statusText + '</span>' + remoteTag + '</td>' +
      '<td class="leave-info-cell">' + leaveInfo + '</td>';
    tbody.appendChild(tr);
  });
}

window.addEventListener("DOMContentLoaded", function() {
  if (!requireLogin()) return;

  Promise.all([apiGetEmployees(), apiGetLeaves()])
    .then(function(results) {
      renderHome(results[0], results[1]);
    })
    .catch(function(err) {
      console.error(err);
      document.getElementById("employee-table-body").innerHTML =
        '<tr><td colspan="5" class="empty-row">Failed to load data ❌ Check console for details.</td></tr>';
    });
});
