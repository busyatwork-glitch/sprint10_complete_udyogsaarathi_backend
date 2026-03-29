const http = require("http");
const fs   = require("fs");
const path = require("path");

const TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI2OWM3YTAxZDNmOWExMzIwNGYxMzc0ZTIiLCJwaG9uZSI6Iis5MTk5OTk5OTk5OTkiLCJyb2xlIjoiam9ic2Vla2VyIiwiaWF0IjoxNzc0ODA4MzU0LCJleHAiOjE3NzU0MTMxNTR9.O_1wJ4LuZyrSU3_63zbrkrrbJi2ec3LHRhF2UKpX4ho";

let passed = 0;
let failed = 0;
let createdDocId = null;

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

function uploadFile(filePath, type, expiryDate) {
  return new Promise((resolve, reject) => {
    const fileBuffer = fs.readFileSync(filePath);
    const fileName   = path.basename(filePath);
    const boundary   = "----FormBoundary" + Date.now();

    // Build multipart form data manually
    let body = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="type"\r\n\r\n${type}\r\n`),
      expiryDate
        ? Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="expiryDate"\r\n\r\n${expiryDate}\r\n`)
        : Buffer.alloc(0),
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${fileName}"\r\nContent-Type: application/pdf\r\n\r\n`),
      fileBuffer,
      Buffer.from(`\r\n--${boundary}--\r\n`)
    ]);

    const options = {
      hostname: "localhost",
      port: 4000,
      path: "/api/documents/upload",
      method: "POST",
      headers: {
        "Authorization": `Bearer ${TOKEN}`,
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
        "Content-Length": body.length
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
    req.write(body);
    req.end();
  });
}

function request(method, path) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: "localhost",
      port: 4000,
      path,
      method,
      headers: { "Authorization": `Bearer ${TOKEN}` }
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
    req.end();
  });
}

async function runTests() {
  console.log("\n🧪 Sprint 5B — Cloudinary File Upload Tests");
  console.log("════════════════════════════════════════════\n");

  // Create a small test PDF file
  const testPdfPath = path.join(__dirname, "test-document.pdf");
  fs.writeFileSync(testPdfPath, "%PDF-1.4 test document for UdyogSaarthi upload");
  console.log("📄 Test PDF created:", testPdfPath, "\n");

  // Test 1 — Upload real file to Cloudinary
  console.log("Test 1: POST /api/documents/upload (real file)");
  const t1 = await uploadFile(testPdfPath, "disability_certificate", "2027-01-01");
  check("Upload file to Cloudinary → 201 Created", t1.status === 201 && t1.body.success === true, t1.body);
  if (t1.body.document) {
    createdDocId = t1.body.document._id;
    console.log("   Doc ID:  ", createdDocId);
    console.log("   File URL:", t1.body.document.url);
  }
  console.log("");

  // Test 2 — Get my documents (should show uploaded file)
  console.log("Test 2: GET /api/documents/me");
  const t2 = await request("GET", "/api/documents/me");
  check("Get my documents → 200 OK", t2.status === 200 && t2.body.count >= 1, t2.body);
  console.log("   Total docs:", t2.body.count, "\n");

  // Test 3 — Get stats
  console.log("Test 3: GET /api/documents/stats");
  const t3 = await request("GET", "/api/documents/stats");
  check("Get stats → 200 OK", t3.status === 200 && t3.body.success === true, t3.body);
  console.log("   Stats:", JSON.stringify(t3.body.stats), "\n");

  // Test 4 — Delete document (also deletes from Cloudinary)
  console.log("Test 4: DELETE /api/documents/:id");
  const t4 = await request("DELETE", `/api/documents/${createdDocId}`);
  check("Delete document → 200 OK", t4.status === 200 && t4.body.success === true, t4.body);
  console.log("");

  // Cleanup test file
  fs.unlinkSync(testPdfPath);

  // Summary
  console.log("════════════════════════════════════════════");
  console.log(`✅ Passed: ${passed}`);
  console.log(`❌ Failed: ${failed}`);
  console.log(`📊 Total:  ${passed + failed}`);
  if (failed === 0) {
    console.log("\n🎉 All tests passed! Sprint 5 Part B complete!");
    console.log("   Real files are uploading to Cloudinary ✅");
  } else {
    console.log("\n⚠️  Some tests failed. Paste the output above and I will fix it.");
  }
}

runTests().catch(console.error);