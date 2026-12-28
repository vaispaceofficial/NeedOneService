const fs = await import("node:fs");

const data = JSON.parse(
  fs.readFileSync("D:/OneService/policy-documents-backup.json", "utf8")
);

for (const type of ["Terms & Conditions", "Privacy Policy"]) {
  const doc = data.currentDocuments.find(
    d => d.partner_type === "Customer" && d.document_type === type
  );

  console.log("\n========================================");
  console.log(type);
  console.log("========================================\n");
  console.log(doc.content);
}
