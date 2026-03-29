const http = require("http");

const TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI2OWM3YTAxZDNmOWExMzIwNGYxMzc0ZTIiLCJwaG9uZSI6Iis5MTk5OTk5OTk5OTkiLCJyb2xlIjoiam9ic2Vla2VyIiwiaWF0IjoxNzc0ODA4MzU0LCJleHAiOjE3NzU0MTMxNTR9.O_1wJ4LuZyrSU3_63zbrkrrbJi2ec3LHRhF2UKpX4ho";

let createdDocId = null;
let passed = 0;
let failed = 0;

function request(method, path, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const options = {
      hostname: "localhost",
      port: 4000,
      path,
      method,
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${TOKEN}`,
        ...(data && { "Content-Length": Buffer.byteLength(data) })
      }
    };
    const req = http.request(options, res => {
      let raw = "";
      res.on("data", chunk => raw += chunk);
      res.on("end", () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(raw) }); }
        catch { resolve({ status: res.statusCode, body: raw }); }
      });
    });
    req.on("error", reject);
    if (data) req.write(data);
    req.end();
  });
}

function check(testName, condition, response) {
  if (condition) {
    console.log(`✅ PASS — ${testName}`);
    passed++;
  } else {
    console.log(`❌ FAIL — ${testName}`);
    console.log("   Response:", JSON.stringify(response, null, 2));
    failed++;
  }
}

async function runTests() {
  console.log("\n🧪 Sprint 5 — Documents API Tests");
  console.log("══════════════════════════════════\n");

  // Test 1 — Upload a document
  console.log("Test 1: POST /api/documents/upload");
  const t1 = await request("POST", "/api/documents/upload", {
    type: "disability_certificate",
    url: "https://example.com/test-certificate.pdf",
    fileName: "disability_cert_nithin.pdf",
    fileSize: 102400,
    mimeType: "application/pdf",
    expiryDate: "2027-01-01"
  });
  check("Upload document → 201 Created", t1.status === 201 && t1.body.success === true, t1.body);
  if (t1.body.document) createdDocId = t1.body.document._id;
  console.log("   Doc ID:", createdDocId, "\n");

  // Test 2 — Get my documents
  console.log("Test 2: GET /api/documents/me");
  const t2 = await request("GET", "/api/documents/me");
  check("Get my documents → 200 OK", t2.status === 200 && t2.body.success === true, t2.body);
  console.log("   Total docs:", t2.body.count, "\n");

  // Test 3 — Get document stats
  console.log("Test 3: GET /api/documents/stats");
  const t3 = await request("GET", "/api/documents/stats");
  check("Get stats → 200 OK", t3.status === 200 && t3.body.success === true, t3.body);
  console.log("   Stats:", JSON.stringify(t3.body.stats), "\n");

  // Test 4 — Get document by ID
  console.log("Test 4: GET /api/documents/:id");
  const t4 = await request("GET", `/api/documents/${createdDocId}`);
  check("Get document by ID → 200 OK", t4.status === 200 && t4.body.success === true, t4.body);
  console.log("   File name:", t4.body.document?.fileName, "\n");

  // Test 5 — Upload second document (photo)
  console.log("Test 5: POST /api/documents/upload (photograph)");
  const t5 = await request("POST", "/api/documents/upload", {
    type: "photograph",
    url: "https://example.com/photo.jpg",
    fileName: "passport_photo.jpg",
    fileSize: 51200,
    mimeType: "image/jpeg"
  });
  check("Upload photograph → 201 Created", t5.status === 201 && t5.body.success === true, t5.body);
  console.log("");

  // Test 6 — Delete document
  console.log("Test 6: DELETE /api/documents/:id");
  const t6 = await request("DELETE", `/api/documents/${createdDocId}`);
  check("Delete document → 200 OK", t6.status === 200 && t6.body.success === true, t6.body);
  console.log("");

  // Test 7 — Verify deleted doc returns 404
  console.log("Test 7: GET /api/documents/:id (after delete)");
  const t7 = await request("GET", `/api/documents/${createdDocId}`);
  check("Deleted doc returns 404", t7.status === 404, t7.body);
  console.log("");

  // Summary
  console.log("══════════════════════════════════");
  console.log(`✅ Passed: ${passed}`);
  console.log(`❌ Failed: ${failed}`);
  console.log(`📊 Total:  ${passed + failed}`);
  if (failed === 0) {
    console.log("\n🎉 All tests passed! Sprint 5 Part A is complete!");
  } else {
    console.log("\n⚠️  Some tests failed. Paste the output above and I will fix it.");
  }
}

runTests().catch(console.error);