// ============================================================
// api.js — All backend API calls + Cognito auth
// VERSION: 6
// ============================================================

// ---- CONFIGURATION ----
var API_BASE_URL      = "https://lpwfx8a4hc.execute-api.ap-southeast-1.amazonaws.com";
var COGNITO_DOMAIN    = "ap-southeast-1jmzhgztri.auth.ap-southeast-1.amazoncognito.com";
var COGNITO_CLIENT_ID = "6b5k33vka6tjvatk9d4drfgu1v";
var REDIRECT_URI      = "https://d27p7mop3ls4m1.cloudfront.net";

// ---- TOKEN HELPERS ----
function getToken() {
  // id_token has aud claim that matches the API Gateway JWT authorizer audience
  return sessionStorage.getItem("id_token");
}

function saveTokenFromHash() {
  // Cognito redirects back with #id_token=...&access_token=...
  var hash = window.location.hash.substring(1);
  if (!hash) return false;
  var params = {};
  hash.split("&").forEach(function(part) {
    var kv = part.split("=");
    params[kv[0]] = decodeURIComponent(kv[1] || "");
  });
  if (params.id_token) {
    sessionStorage.setItem("id_token", params.id_token);
    sessionStorage.setItem("access_token", params.access_token || "");
    // Clean the URL so the token isn't visible
    history.replaceState(null, "", window.location.pathname);
    return true;
  }
  return false;
}

function parseJwt(token) {
  try {
    var base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(base64));
  } catch (e) { return {}; }
}

function getCurrentUser() {
  var token = getToken();
  if (!token) return null;
  return parseJwt(token);
}

function isHRManager() {
  var user = getCurrentUser();
  if (!user) return false;
  var groups = user["cognito:groups"];
  if (!groups) return false;
  return groups.includes("hr-managers");
}

function requireLogin() {
  saveTokenFromHash();
  if (!getToken()) {
    // Strip any accidental https:// prefix from COGNITO_DOMAIN
    var domain = COGNITO_DOMAIN.replace(/^https?:\/\//, "");
    var loginUrl =
      "https://" + domain + "/login" +
      "?client_id=" + COGNITO_CLIENT_ID +
      "&response_type=token" +
      "&scope=openid+email" +
      "&redirect_uri=" + encodeURIComponent(REDIRECT_URI);
    window.location.href = loginUrl;
    return false;
  }
  return true;
}

function logout() {
  sessionStorage.removeItem("id_token");
  sessionStorage.removeItem("access_token");
  var domain = COGNITO_DOMAIN.replace(/^https?:\/\//, "");
  var logoutUrl =
    "https://" + domain + "/logout" +
    "?client_id=" + COGNITO_CLIENT_ID +
    "&logout_uri=" + encodeURIComponent(REDIRECT_URI);
  window.location.href = logoutUrl;
}

// ---- BASE FETCH ----
function apiFetch(path, options) {
  var token = getToken();
  var headers = Object.assign({ "Content-Type": "application/json" }, (options || {}).headers || {});
  if (token) headers["Authorization"] = "Bearer " + token;

  return fetch(API_BASE_URL + path, Object.assign({}, options, { headers: headers }))
    .then(function(res) {
      if (res.status === 401) {
        // Only redirect on 401 (truly unauthenticated), not 403 (forbidden/wrong token)
        sessionStorage.removeItem("id_token");
        sessionStorage.removeItem("access_token");
        requireLogin();
        return Promise.reject(new Error("Unauthorized"));
      }
      return res.json();
    });
}

// ---- EMPLOYEES API ----
function apiGetEmployees() {
  return apiFetch("/employees");
}

function apiAddEmployee(name, dept, emoji) {
  return apiFetch("/employees", {
    method: "POST",
    body: JSON.stringify({ name: name, dept: dept, emoji: emoji })
  });
}

function apiUpdateEmployee(id, name, dept, emoji) {
  return apiFetch("/employees", {
    method: "PUT",
    body: JSON.stringify({ id: id, name: name, dept: dept, emoji: emoji })
  });
}

function apiDeleteEmployee(id) {
  return apiFetch("/employees", {
    method: "DELETE",
    body: JSON.stringify({ id: id })
  });
}

// ---- LEAVES API ----
function apiGetLeaves() {
  return apiFetch("/leaves");
}

function apiSubmitLeave(employeeId, employeeSub, startDate, endDate, reason, submittedById) {
  var caller = getCurrentUser();
  return apiFetch("/leaves", {
    method: "POST",
    body: JSON.stringify({
      employeeId:    employeeId,
      employeeSub:   employeeSub,
      startDate:     startDate,
      endDate:       endDate,
      reason:        reason,
      submittedById: submittedById || employeeId
    })
  });
}

function apiUpdateLeaveStatus(leaveId, status) {
  return apiFetch("/leaves", {
    method: "PATCH",
    body: JSON.stringify({ id: leaveId, status: status })
  });
}

function apiDeleteLeave(leaveId) {
  return apiFetch("/leaves", {
    method: "DELETE",
    body: JSON.stringify({ id: leaveId })
  });
}
