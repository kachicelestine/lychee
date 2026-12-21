// Checks an Easyship token can quote rates for the site: one sample parcel, Hong Kong to
// Lagos. Prints which carriers answered and their prices; never the token.
// Run: pnpm tsx scripts/easyship-check.mts   (reads EASYSHIP_API_KEY from .env)
import { existsSync } from "node:fs";
import { EasyshipRates } from "../src/modules/delivery/infrastructure/easyship-rates";

if (existsSync(".env")) process.loadEnvFile(".env");
const token = process.env.EASYSHIP_API_KEY;
if (!token) {
  console.log("EASYSHIP_API_KEY isn't set. Add the Production access token to .env (or your shell) and run this again.");
  process.exit(1);
}

const country = process.argv[2]?.toUpperCase() ?? "NG";
try {
  const rates = await new EasyshipRates({ token }).quote({ country, parcels: [800], valueCents: 4000, category: "electronics" });
  if (!rates.size) {
    console.log(`The token works, but Easyship returned no DHL, FedEx, UPS, Aramex or SF rates from Hong Kong to ${country}.`);
    console.log("Check the account can ship from Hong Kong, then try again. Checkout will use the rate cards meanwhile.");
  } else {
    console.log(`Live rates from Hong Kong to ${country} for a 0.8 kg parcel:`);
    for (const [carrier, r] of rates) console.log(`  ${carrier}: $${(r.price / 100).toFixed(2)}, ${r.days[0]}-${r.days[1]} days`);
    console.log("Easyship is set up. Put the same token in Vercel as EASYSHIP_API_KEY.");
  }
} catch (e) {
  const message = e instanceof Error ? e.message : String(e);
  console.log(`Easyship refused the request: ${message}`);
  if (/401|403/.test(message)) console.log("The token is wrong, or the connection lacks the Rates scope (public.rate:read) under Advanced API Endpoint Scopes.");
  process.exit(1);
}
