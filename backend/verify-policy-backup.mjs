const fs = await import("node:fs");

const backup = JSON.parse(
  fs.readFileSync("D:/OneService/policy-documents-backup.json", "utf8")
);

console.log("\nCURRENT DOCUMENTS");
console.table(
  backup.currentDocuments.map(d => ({
    category: d.partner_type,
    type: d.document_type,
    title: d.title,
    characters: (d.content || "").length,
    words: (d.content || "").trim().split(/\s+/).filter(Boolean).length
  }))
);

console.log("\nPUBLISHED VERSIONS");
console.table(
  backup.publishedVersions.map(d => ({
    category: d.partner_type,
    type: d.document_type,
    version: d.version_number,
    characters: (d.content || "").length,
    words: (d.content || "").trim().split(/\s+/).filter(Boolean).length
  }))
);
