// data.js — runtime arrays, populated from API (no hardcoded seed data)

var EMPLOYEES    = [];
var LEAVE_RECORDS = [];
var _nextLeaveId  = 1;
var _nextEmpId    = 1;

function getNextLeaveId() { return _nextLeaveId++; }

var LEAVE_REASONS = [
  "Annual Leave",
  "Overseas",
  "Medical Leave",
  "Hospitalisation Leave",
  "Maternity Leave",
  "Paternity Leave",
  "Childcare Leave",
  "I'm tired of work",
  "Family Emergency",
  "Personal Matters",
  "I am working but remotely. Haha"
];

var REMOTE_WORK_REASON = "I am working but remotely. Haha";
