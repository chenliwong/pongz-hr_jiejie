// Lambda: /employees — CRUD for employees
// HR Manager only for write operations (POST, PUT, DELETE)
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const {
  DynamoDBDocumentClient,
  ScanCommand, PutCommand, UpdateCommand, DeleteCommand
} = require("@aws-sdk/lib-dynamodb");

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE  = process.env.EMPLOYEES_TABLE || "hr_employees";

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

  // ---- GET /employees ----
  if (method === "GET") {
    const result = await client.send(new ScanCommand({ TableName: TABLE }));
    const items = (result.Items || []).sort((a, b) => a.id - b.id);
    return resp(200, items);
  }

  if (!isHR(event)) {
    return resp(403, { message: "HR Manager access required." });
  }

  const body = JSON.parse(event.body || "{}");

  // ---- POST /employees ----
  if (method === "POST") {
    if (!body.name || !body.dept || !body.emoji)
      return resp(400, { message: "name, dept and emoji are required." });
    const id = Date.now();
    const item = { id, name: body.name, dept: body.dept, emoji: body.emoji };
    await client.send(new PutCommand({ TableName: TABLE, Item: item }));
    return resp(201, item);
  }

  // ---- PUT /employees ----
  if (method === "PUT") {
    if (!body.id) return resp(400, { message: "id is required." });
    await client.send(new UpdateCommand({
      TableName: TABLE,
      Key: { id: body.id },
      UpdateExpression: "SET #n = :n, dept = :d, emoji = :e",
      ExpressionAttributeNames: { "#n": "name" },
      ExpressionAttributeValues: { ":n": body.name, ":d": body.dept, ":e": body.emoji }
    }));
    return resp(200, { message: "Updated." });
  }

  // ---- DELETE /employees ----
  if (method === "DELETE") {
    if (!body.id) return resp(400, { message: "id is required." });
    await client.send(new DeleteCommand({ TableName: TABLE, Key: { id: body.id } }));
    return resp(200, { message: "Deleted." });
  }

  return resp(405, { message: "Method not allowed." });
};
