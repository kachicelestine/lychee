// Rebuilds src/i18n/catalog.json, the interface text that gets translated. Run after changing
// what screens say: pnpm i18n:extract (a test fails while the catalog is out of date).
import { writeFileSync } from "node:fs";
import { extractCatalog } from "../src/lib/i18n/extract";

const catalog = extractCatalog();
writeFileSync("src/i18n/catalog.json", JSON.stringify(catalog, null, 1) + "\n");
console.log(`${catalog.strings.length} strings, version ${catalog.version}`);
