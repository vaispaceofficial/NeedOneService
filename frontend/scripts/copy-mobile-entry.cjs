const fs = require("node:fs");

fs.copyFileSync(
  "mobile-dist/mobile.html",
  "mobile-dist/index.html"
);

console.log("Mobile entry copied to mobile-dist/index.html");
