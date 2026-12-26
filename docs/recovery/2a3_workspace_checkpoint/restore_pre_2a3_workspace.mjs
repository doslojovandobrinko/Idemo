#!/usr/bin/env node
/**
 * IDEMO — Reversible Recovery Script: Restore Pre-2A.3 Workspace State
 * Restores all 15 original files byte-for-byte and deletes all 8 newly added 2A.3 files.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.cwd();
const CKPT = path.join(ROOT, "docs/recovery/2a3_workspace_checkpoint");
const BACKUP_DIR = path.join(CKPT, "pre_2a3_files");
const meta = JSON.parse(fs.readFileSync(path.join(CKPT, "checkpoint_meta.json"), "utf8"));
const expectedHashes = new Map(
  fs
    .readFileSync(path.join(CKPT, "PRE_2A3_MANIFEST_SHA256.txt"), "utf8")
    .trim()
    .split("\n")
    .map((line) => {
      const [hash, rel] = line.split(/\s{2,}/);
      return [rel, hash];
    })
);

for (const rel of meta.createdFiles) {
  const target = path.join(ROOT, rel);
  if (fs.existsSync(target)) {
    fs.unlinkSync(target);
    console.log("[REMOVED]", rel);
  }
}

for (const rel of meta.modifiedFiles) {
  const backup = path.join(BACKUP_DIR, rel);
  const target = path.join(ROOT, rel);
  const buf = fs.readFileSync(backup);
  const actualHash = crypto.createHash("sha256").update(buf).digest("hex");
  if (actualHash !== expectedHashes.get(rel)) {
    throw new Error("Backup checksum mismatch for " + rel);
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, buf);
  console.log("[RESTORED]", rel);
}

console.log("\nPRE-2A.3 WORKSPACE RESTORED AND SHA-256 VERIFIED.");
