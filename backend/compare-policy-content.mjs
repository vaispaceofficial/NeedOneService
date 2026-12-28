import fs from "node:fs";
import crypto from "node:crypto";

const data = JSON.parse(
  fs.readFileSync("D:/OneService/policy-documents-backup.json", "utf8")
);

for (const type of ["Terms & Conditions", "Privacy Policy"]) {
  const docs = data.currentDocuments.filter(d => d.document_type === type);
  const groups = new Map();

  for (const doc of docs) {
    const hash = crypto.createHash("sha256")
      .update(doc.content || "")
      .digest("hex");

    if (!groups.has(hash)) groups.set(hash, []);
    groups.get(hash).push(doc.partner_type);
  }

  console.log("\n" + type);
  console.log("Different wording versions:", groups.size);

  for (const categories of groups.values()) {
    console.log("Identical wording used by:", categories.join(", "));
  }
}
