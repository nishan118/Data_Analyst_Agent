const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const candidateCliPaths = [
  path.resolve(__dirname, "..", "node_modules", "prisma", "build", "index.js"),
  path.resolve(__dirname, "..", "backend", "node_modules", "prisma", "build", "index.js")
];

const prismaCliPath = candidateCliPaths.find((candidate) => fs.existsSync(candidate));

if (!prismaCliPath) {
  console.error("Unable to locate the Prisma CLI in node_modules.");
  process.exit(1);
}

const result = spawnSync(process.execPath, [prismaCliPath, ...process.argv.slice(2)], {
  stdio: "inherit"
});

if (result.error) {
  throw result.error;
}

process.exit(result.status ?? 1);
