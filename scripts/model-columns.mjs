// Prints the columns of a data model, as the lab user sees it, so prompts can
// map their fields to real column names instead of guessing.
// Usage: node scripts/model-columns.mjs ["Banking"]   (reads .env.local)

process.loadEnvFile(".env.local");

const MODEL_NAME = process.argv[2] ?? "Banking";

function env(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing ${name} in .env.local`);
  return value;
}

async function getToken() {
  const params = new URLSearchParams({ instance: env("TS_INSTANCE"), username: env("TS_USERNAME"), ttl: "600" });
  if (process.env.TS_ORG?.trim()) params.set("org", process.env.TS_ORG.trim());
  const response = await fetch(`${new URL(env("TOKEN_SERVICE_URL")).origin}/api/token?${params}`, {
    headers: { Authorization: `Bearer ${env("TOKEN_SERVICE_API_KEY")}` },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Token service returned ${response.status}`);
  return (await response.json()).token;
}

const host = new URL(env("NEXT_PUBLIC_THOUGHTSPOT_HOST")).origin;
const token = await getToken();
const response = await fetch(`${host}/api/rest/2.0/metadata/search`, {
  method: "POST",
  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
  body: JSON.stringify({
    metadata: [{ type: "LOGICAL_TABLE", name_pattern: MODEL_NAME }],
    include_details: true,
    record_size: 10,
  }),
  signal: AbortSignal.timeout(30_000),
});
if (!response.ok) throw new Error(`searchMetadata returned ${response.status}`);
const results = await response.json();
const model = results.find((item) => item.metadata_name === MODEL_NAME);
if (!model) {
  console.error(`No model named exactly "${MODEL_NAME}". Close matches: ${results.map((r) => r.metadata_name).join(", ") || "none"}`);
  process.exit(1);
}

const columns = model.metadata_detail?.columns ?? [];
console.log(`${MODEL_NAME} (${model.metadata_id}): ${columns.length} columns\n`);
console.log(["Column", "Type", "Data type", "Default aggregation", "Formula"].join(" | "));
for (const column of columns) {
  const header = column.header ?? {};
  const aggregation = column.type === "MEASURE" ? column.defaultAggrType : "";
  const formula = column.optionalType === "FORMULA" ? "yes" : "";
  console.log([header.name ?? column.name, column.type, column.dataType, aggregation, formula].map((v) => v ?? "").join(" | "));
}
