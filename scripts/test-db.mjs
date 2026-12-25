import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { cpSync, existsSync, globSync, mkdtempSync, rmSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { browserUrl, checkTestUrl, localUrl } from "./test-url.mjs";

const e2e = process.argv[2] === "--e2e";
const service = process.env.TEST_DATABASE_URL;
const url = service ?? localUrl;
checkTestUrl(url);
const env = {
  PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV: "test",
  APP_URL: e2e ? browserUrl : "http://localhost:3000",
  NEXT_TELEMETRY_DISABLED: "1", ADMIN_EMAIL: "",
  DATABASE_URL: url, DIRECT_URL: url, DOTENV_CONFIG_PATH: "/dev/null",
  BREVO_API_KEY: "", EMAIL_FROM: "", GOOGLE_CLIENT_ID: "", GOOGLE_CLIENT_SECRET: "",
  CHECKPOINT_DISABLE: "1", PRISMA_HIDE_UPDATE_MESSAGE: "1",
};
const name = "myfinances-test-" + randomUUID();
let interrupted = false;
let child;
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    interrupted = true;
    child?.kill(e2e ? "SIGINT" : "SIGTERM");
  });
}

async function run(command, args, input, cwd) {
  if (interrupted) throw new Error("Interrupted");
  const docker = command === "docker";
  // Let Docker finish creation and forward Ctrl+C to Playwright only once for server teardown.
  const proc = spawn(command, args, {
    env, cwd, detached: docker || e2e,
    stdio: [input ? "pipe" : "ignore", "inherit", "inherit"],
  });
  if (!docker) child = proc;

  const code = await new Promise((resolve, reject) => {
    proc.on("error", reject);
    if (input) proc.stdin.on("error", reject).end(input);
    proc.on("close", resolve);
  });
  child = undefined;
  if (code !== 0) throw new Error(`${command} failed (${code})`);
}

async function browserTests() {
  // Next also writes next-env.d.ts and tsconfig.json. Build only the app inputs in a fresh directory.
  const dir = mkdtempSync(".e2e-build-");
  try {
    for (const file of ["src", "public", "scripts/test-url.mjs", "package.json", "tsconfig.json", "next.config.ts", "postcss.config.mjs"]) {
      if (file === "public" && !existsSync(file)) continue;
      cpSync(file, `${dir}/${file}`, { recursive: true });
    }
    env.NODE_ENV = "production";
    env.E2E_DIR = dir;
    await run(process.execPath, ["../node_modules/next/dist/bin/next", "build"], undefined, dir);
    await run(process.execPath, ["node_modules/@playwright/test/cli.js", "test"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const label = e2e ? "test:e2e" : "test:db";
console.time(label);
let owned = false;
try {
  if (service === undefined) {
    await run("docker", ["create", "--name", name, "-p", "127.0.0.1:55432:5432",
      "-e", "POSTGRES_PASSWORD=test", "-e", "POSTGRES_DB=myfinances_test", "postgres:17"]);
    owned = true;
    await run("docker", ["start", name]);
    for (let i = 0; ; i++) {
      try {
        await run("docker", ["exec", name, "pg_isready", "-h", "127.0.0.1", "-U", "postgres", "-d", "myfinances_test"]);
        break;
      } catch (error) {
        if (interrupted || i >= 40) throw error;
        await delay(500);
      }
    }
  }
  const prisma = (...args) => ["node_modules/prisma/build/index.js", ...args];
  await run(process.execPath, prisma("db", "execute", "--stdin", "--schema", "prisma/schema.prisma"),
    "CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;");
  await run(process.execPath, prisma("migrate", "deploy"));
  if (e2e) {
    await browserTests();
  } else {
    const files = globSync("src/**/*.db.test.ts").sort();
    if (!files.length) throw new Error("No database tests found");
    for (const file of files) {
      console.log(file);
      await run(process.execPath, ["--import", "tsx", file]);
    }
  }
} finally {
  if (owned) {
    interrupted = false;
    await run("docker", ["rm", "-fv", name]);
  }
  console.timeEnd(label);
}
