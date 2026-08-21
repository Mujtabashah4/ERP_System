// Weekly encrypted DB backup (spec §12.4): dumps schema + data via the
// Supabase CLI (which manages its own pg_dump internally, sidestepping any
// local-client-vs-server version mismatch), tars, encrypts with openssl,
// and uploads to the private db-backups Storage bucket
// (0021_db_backups_storage.sql).
//
// NOTE: the GitHub Actions cron that ran this weekly was removed (it failed
// on every run — no SUPABASE_DB_URL/BACKUP_ENCRYPTION_KEY secrets in the
// repo). Run manually, or wire up a scheduler, until those exist. The spec
// also wants an "encrypted artifact + copy to a private Storage bucket";
// the Storage half is handled below, the artifact half went with the
// workflow. See README.
//
// Usage: node --env-file=.env.local scripts/backup.mjs
// Required env: SUPABASE_DB_URL, NEXT_PUBLIC_SUPABASE_URL,
//   SUPABASE_SERVICE_ROLE_KEY, BACKUP_ENCRYPTION_KEY
// Optional env: BACKUP_OUTPUT_DIR — if set, the encrypted file is also
//   copied there under a stable name, so a caller (the GitHub Actions
//   workflow, to upload it as an artifact) doesn't need to parse this
//   script's logs to find its randomly-named temp dir.

import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const dbUrl = process.env.SUPABASE_DB_URL;
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const encryptionKey = process.env.BACKUP_ENCRYPTION_KEY;

// Retention (spec §12.4): 8 weekly backups + one backup per of the last 12
// distinct calendar months (whichever weekly run happened to be the most
// recent in that month) — derived entirely from filenames + Storage listing,
// no separate tracking table needed.
const KEEP_WEEKLY = 8;
const KEEP_MONTHLY = 12;

for (const [name, value] of Object.entries({
  SUPABASE_DB_URL: dbUrl,
  NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
  SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey,
  BACKUP_ENCRYPTION_KEY: encryptionKey,
})) {
  if (!value) {
    console.error(`${name} must be set.`);
    process.exit(1);
  }
}

const workdir = mkdtempSync(join(tmpdir(), "rk-erp-backup-"));
const schemaFile = join(workdir, "schema.sql");
const dataFile = join(workdir, "data.sql");
const tarFile = join(workdir, "backup.tar.gz");
const today = new Date().toISOString().slice(0, 10);
const encryptedFile = join(workdir, `backup-${today}.tar.gz.enc`);

console.log("Dumping schema...");
execFileSync("npx", ["supabase", "db", "dump", "--db-url", dbUrl, "-f", schemaFile], { stdio: "inherit" });

console.log("Dumping data...");
execFileSync("npx", ["supabase", "db", "dump", "--db-url", dbUrl, "--data-only", "-f", dataFile], {
  stdio: "inherit",
});

console.log("Archiving...");
execFileSync("tar", ["-czf", tarFile, "-C", workdir, "schema.sql", "data.sql"]);

console.log("Encrypting...");
execFileSync("openssl", [
  "enc",
  "-aes-256-cbc",
  "-pbkdf2",
  "-salt",
  "-pass",
  `pass:${encryptionKey}`,
  "-in",
  tarFile,
  "-out",
  encryptedFile,
]);

const sizeBytes = statSync(encryptedFile).size;
console.log(`Backup encrypted: ${encryptedFile} (${sizeBytes} bytes)`);

if (process.env.BACKUP_OUTPUT_DIR) {
  mkdirSync(process.env.BACKUP_OUTPUT_DIR, { recursive: true });
  copyFileSync(encryptedFile, join(process.env.BACKUP_OUTPUT_DIR, `backup-${today}.tar.gz.enc`));
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const storagePath = `backup-${today}.tar.gz.enc`;
const fileBuffer = readFileSync(encryptedFile);

console.log(`Uploading to db-backups/${storagePath}...`);
const { error: uploadError } = await supabase.storage
  .from("db-backups")
  .upload(storagePath, fileBuffer, { contentType: "application/octet-stream", upsert: true });

if (uploadError) {
  console.error("Upload failed:", uploadError.message);
  process.exit(1);
}

const completedAt = new Date().toISOString();
const { error: metaError } = await supabase.storage.from("db-backups").upload(
  "latest.json",
  JSON.stringify({ completed_at: completedAt, filename: storagePath, size_bytes: sizeBytes }),
  { contentType: "application/json", upsert: true }
);

if (metaError) {
  console.error("Metadata write failed:", metaError.message);
  process.exit(1);
}

console.log("Applying retention policy...");
const { data: objects, error: listError } = await supabase.storage.from("db-backups").list("", { limit: 1000 });

if (listError) {
  console.error("List failed:", listError.message);
  process.exit(1);
}

const backups = (objects ?? [])
  .map((o) => {
    const match = /^backup-(\d{4}-\d{2}-\d{2})\.tar\.gz\.enc$/.exec(o.name);
    return match ? { name: o.name, date: match[1], month: match[1].slice(0, 7) } : null;
  })
  .filter((b) => b !== null)
  .sort((a, b) => (a.date < b.date ? 1 : -1)); // newest first

const keep = new Set(backups.slice(0, KEEP_WEEKLY).map((b) => b.name));

const latestPerMonth = new Map();
for (const b of backups) {
  if (!latestPerMonth.has(b.month)) latestPerMonth.set(b.month, b.name);
}
for (const name of Array.from(latestPerMonth.values()).slice(0, KEEP_MONTHLY)) {
  keep.add(name);
}

const toDelete = backups.filter((b) => !keep.has(b.name)).map((b) => b.name);

if (toDelete.length > 0) {
  console.log(`Pruning ${toDelete.length} backup(s) beyond retention: ${toDelete.join(", ")}`);
  const { error: deleteError } = await supabase.storage.from("db-backups").remove(toDelete);
  if (deleteError) {
    console.error("Retention prune failed (backup itself still succeeded):", deleteError.message);
  }
} else {
  console.log("Nothing to prune.");
}

console.log("Backup complete.");
