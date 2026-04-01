// Lambda: /leaves — submit, approve, reject, delete leave records
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const {
  DynamoDBDocumentClient,
  ScanCommand, PutCommand, UpdateCommand, DeleteCommand
} = require("@aws-sdk/lib-dynamodb");

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE  = process.env.LEAVES_TABLE || "hr_leaves";

// Replace with your CloudFront URL
const CORS_ORIGIN = "YOUR_CLOUDFRONT_URL";

function decodeJwt(token) {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(Buffer.from(base64, "base64").toString("utf8"));
  } catch (e) { return {}; }
}

function getTokenClaims(event) {
  try {
    const auth = event.headers["authorization"] || event.headers["Authorization"] || "";
    const token = auth.replace(/^Bearer\s+/i, "");
    return decodeJwt(token);
  } catch (e) { return {}; }
}

function isHR(event) {
  const claims = getTokenClaims(event);
  const groups = claims["cognito:groups"];
  if (!groups) return false;
  if (Array.isArray(groups)) return groups.includes("hr-managers");
  return String(groups).includes("hr-managers");
}

function getCallerSub(event) {
  return getTokenClaims(event)["sub"] || null;
}

const corsHeaders = {
  "Access-Control-Allow-Origin":  CORS_ORIGIN,
  "Access-Control-Allow-Headers": "Authorization,Content-Type",
  "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS"
};

function resp(statusCode, body) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json", ...corsHeaders },
    body: JSON.stringify(body)
  };
}

exports.handler = async (event) => {
  const method = event.requestContext.http.method;

  if (method === "OPTIONS") {
    return { statusCode: 200, headers: corsHeaders, body: "" };
  }

  // ---- GET /leaves ----
  if (method === "GET") {
    const result = await client.send(new ScanCommand({ TableName: TABLE }));
    let items = result.Items || [];
    if (!isHR(event)) {
      const sub = getCallerSub(event);
      items = items.filter(r => r.submittedBySub === sub || r.employeeSub === sub);
    }
    items.sort((a, b) => (a.startDate > b.startDate ? 1 : -1));
    return resp(200, items);
  }

  const body = JSON.parse(event.body || "{}");

  // ---- POST /leaves (submit) ----
  if (method === "POST") {
    const required = ["employeeId", "employeeSub", "startDate", "endDate", "reason"];
    for (const f of required) {
      if (!body[f]) return resp(400, { message: f + " is required." });
    }
    const id = "leave_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
    const item = {
      id,
      employeeId:     body.employeeId,
      employeeSub:    body.employeeSub,
      startDate:      body.startDate,
      endDate:        body.endDate,
      reason:         body.reason,
      status:         "pending",
      submittedBySub: getCallerSub(event),
      submittedById:  body.submittedById || body.employeeId,
      createdAt:      new Date().toISOString()
    };
    await client.send(new PutCommand({ TableName: TABLE, Item: item }));
    return resp(201, item);
  }

  if (!isHR(event)) {
    return resp(403, { message: "HR Manager access required." });
  }

  // ---- PATCH /leaves (approve/reject) ----
  if (method === "PATCH") {
    if (!body.id || !body.status) return resp(400, { message: "id and status are required." });
    if (!["approved", "rejected"].includes(body.status))
      return resp(400, { message: "status must be approved or rejected." });
    await client.send(new UpdateCommand({
      TableName: TABLE,
      Key: { id: body.id },
      UpdateExpression: "SET #s = :s",
      ExpressionAttributeNames: { "#s": "status" },
      ExpressionAttributeValues: { ":s": body.status }
    }));
    return resp(200, { message: "Status updated." });
  }

  // ---- DELETE /leaves ----
  if (method === "DELETE") {
    if (!body.id) return resp(400, { message: "id is required." });
    await client.send(new DeleteCommand({ TableName: TABLE, Key: { id: body.id } }));
    return resp(200, { message: "Deleted." });
  }

  return resp(405, { message: "Method not allowed." });
};
