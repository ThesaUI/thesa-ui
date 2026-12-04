// Checks that every registry item matches the source files in this repository.
import { readdirSync, readFileSync } from "node:fs";

const problems = [];
const names = new Set(readdirSync("r").map((file) => file.replace(/\.json$/, "")));
for (const name of names) {
  const item = JSON.parse(readFileSync(`r/${name}.json`, "utf8"));
  if (item.name !== name) problems.push(`r/${name}.json: name is "${item.name}"`);
  for (const dep of item.registryDependencies ?? []) {
    if (!names.has(dep.replace("@thesa/", ""))) problems.push(`${name}: unknown dependency ${dep}`);
  }
  for (const file of item.files) {
    const path = (file.target ?? `lib/${file.path}`).replace(/^@ui\//, "components/ui/").replace(/^@lib\//, "lib/").replace(/^~\//, "");
    const source = readFileSync(path, "utf8").replace(/\r\n?/g, "\n").trimEnd();
    if (source !== file.content.trimEnd()) problems.push(`${name}: ${path} differs from the registry item`);
  }
}
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`${names.size} registry items match their sources`);
