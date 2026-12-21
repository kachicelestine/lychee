import { TEST_ADDRESS } from "./test-address";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CopyEncoder } from "@/modules/content/infrastructure/copy-encoder";
import type { CheckoutRequest } from "@/modules/ordering";
import { SimulatedNetwork } from "@/modules/payments/infrastructure/networks";
import { journals } from "@/modules/payments/infrastructure/schema";
import { migrateServer, openDatabase, type Database } from "@/shared/infrastructure/database";
import { OutboxDispatcher, OutboxEventLog } from "@/shared/infrastructure/outbox";
import { LocalStorage } from "@/shared/infrastructure/storage/local-storage";
import { money, newId } from "@/shared/kernel";
import { wire } from "./container";
import { seedAll } from "./seed";

/**
 * The guarantees that only hold if Postgres enforces them, tested where requests really overlap.
 * The other integration tests run on in-memory PGlite: one connection, one query at a time, so
 * nothing can race there. These open a pool on a real server and fire the same request many
 * times at once. Set RACE_DATABASE_URL to a server this test may create and drop databases on
 * (CI does); without it the suite is skipped.
 */
const server = process.env.RACE_DATABASE_URL;
const AT_ONCE = 12;

describe.skipIf(!server)("races, on a real Postgres", () => {
  const name = `lychee_race_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  let admin: postgres.Sql;
  let db: Database;
  let dir: string;
  let storage: LocalStorage;
  let network: SimulatedNetwork;
  const now = new Date("2026-10-24T10:00:00Z");
  let tag = 0;
  const clock = { now: () => now };
  const app = () => wire(db, { clock, newTag: () => ++tag, payments: { network, simulator: network }, media: { storage, privateStorage: storage, encoder: new CopyEncoder(storage), premoderated: false } });
  /** The same call, AT_ONCE times, all in flight together. */
  const together = <T>(call: () => Promise<T>) => Promise.all(Array.from({ length: AT_ONCE }, call));

  /** A shop with an approved application, so it has a payout wallet. */
  async function shop(handle: string) {
    const owner = newId();
    const ob = app().onboarding;
    await ob.saveDetails(owner, { name: `Shop ${handle}`, handle, kind: "Maker", country: "GH", city: "Accra", address: "1 Market Street, Accra", phone: "+233 20 000 0000", website: null, yearsInBusiness: 2, description: "A shop that exists to be paid twice, and mustn't be." }, `0x${"34".repeat(20)}`);
    for (const kind of ["business_license", "id_front"] as const) {
      const t = await ob.startDocument(owner, { kind, contentType: "image/jpeg", bytes: 4 });
      if (!t.ok) throw new Error(t.error.message);
      await storage.receive(storage.verify(new URL(t.value.url, "http://x").searchParams)!, new Blob([new Uint8Array(4)]).stream());
      await ob.attachDocument(owner, { kind, key: t.value.key });
    }
    const s = await ob.submit(owner);
    if (!s.ok) throw new Error(s.error.message);
    await ob.approve(newId(), s.value.id);
    return handle;
  }

  beforeAll(async () => {
    admin = postgres(server!, { max: 1, onnotice: () => {} });
    await admin.unsafe(`create database ${name}`);
    const url = new URL(server!);
    url.pathname = `/${name}`;
    await migrateServer(url.toString());
    db = await openDatabase({ kind: "postgres", url: url.toString(), maxConnections: AT_ONCE + 4 });
    await seedAll(db);
    network = new SimulatedNetwork(db);
    dir = await mkdtemp(join(tmpdir(), "lychee-race-"));
    storage = new LocalStorage({ dir, baseUrl: "/media", secret: "test-secret-test-secret-test-secret" });
  }, 120_000);

  afterAll(async () => {
    await (db as unknown as { $client?: postgres.Sql } | undefined)?.$client?.end();
    await admin?.unsafe(`drop database if exists ${name} with (force)`);
    await admin?.end();
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it("releases a parcel's money once, however many deliveries of the event overlap", async () => {
    const seller = await shop("race-release");
    const orderId = newId();
    const amount = money.fromDollars(100);
    const posted = await together(() => app().escrow.release({ orderId, sellerId: seller, amount }));

    expect(posted.filter(Boolean)).toHaveLength(1);
    expect(await db.$count(journals, eq(journals.reference, `release:${orderId}:${seller}`))).toBe(1);
    expect(await app().escrow.available(seller)).toBe(amount - Math.round(amount * 0.06));
  });

  it("lets a shop withdraw its balance once, however many payout requests overlap", async () => {
    const seller = await shop("race-payout");
    await app().escrow.release({ orderId: newId(), sellerId: seller, amount: money.fromDollars(100) });
    const balance = await app().escrow.available(seller);

    const asks = await together(() => app().escrow.requestPayout(seller, balance));

    expect(asks.filter((r) => r.ok)).toHaveLength(1);
    expect(asks.filter((r) => !r.ok).map((r) => (r.ok ? null : r.error.code))).toEqual(Array(AT_ONCE - 1).fill("insufficient_balance"));
    expect(await app().escrow.available(seller)).toBe(0);
  });

  it("charges ad clicks only while the shop's money covers them, however many land at once", async () => {
    const seller = await shop("race-ads");
    await app().escrow.release({ orderId: newId(), sellerId: seller, amount: money.fromDollars(100) });
    const balance = await app().escrow.available(seller);

    // Different clicks, so the journal reference doesn't stop the second: only the balance can.
    const charged = await together(() => app().escrow.chargeAds({ sellerId: seller, amount: balance, reference: `click:${newId()}` }));

    expect(charged.filter(Boolean)).toHaveLength(1);
    expect(await app().escrow.adFunds(seller)).toBe(0);
  });

  it("lets one coupon pay for one order, however many checkouts overlap", async () => {
    const buyer = newId();
    await app().engagement.claimCoupons(buyer, ["welcome5"]);
    const request: CheckoutRequest = {
      buyerId: buyer,
      // Over the coupon's minimum spend, so every checkout wants it.
      lines: [
        { slug: "hoodie-heavyweight", option: null, qty: 2 },
        { slug: "earbuds-anc", option: null, qty: 1 },
      ],
      country: "NG",
      delivery: "cheapest",
      combineParcels: true,
      payDutiesNow: true,
      couponId: "welcome5",
      rail: "usdc-base",
      address: TEST_ADDRESS,
    };

    const orders = await together(() => app().checkout(request));

    const placed = orders.filter((r) => r.ok);
    expect(placed).toHaveLength(1);
    expect(placed[0].ok && placed[0].value.pricing.discount).toBe(500);
    expect(orders.filter((r) => !r.ok).map((r) => (r.ok ? null : r.error.code))).toEqual(Array(AT_ONCE - 1).fill("coupon_unavailable"));
  });

  it("delivers each outbox event once when several dispatchers drain it at the same time", async () => {
    const keys = Array.from({ length: 60 }, () => newId());
    const log = new OutboxEventLog(db, clock.now);
    for (const key of keys) await log.record(key, { type: "RaceProbe", at: now });

    const seen: string[] = [];
    const handlers = { RaceProbe: async (m: { key: string }) => void seen.push(m.key) };
    const dispatchers = Array.from({ length: 4 }, () => new OutboxDispatcher(db, handlers, { now: clock.now, batch: 5 }));
    await Promise.all(
      dispatchers.map(async (d) => {
        while ((await d.dispatchOnce()).claimed > 0);
      }),
    );

    expect(seen).toHaveLength(keys.length);
    expect(new Set(seen)).toEqual(new Set(keys));
  });
});
