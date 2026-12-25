import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { globSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { checkTestUrl, localUrl } from "./test-url.mjs";

const service = process.env.TEST_DATABASE_URL;
const url = service ?? localUrl;
checkTestUrl(url);
const env = {
  PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV: "test",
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
    child?.kill();
  });
}

async function run(command, args, input) {
  if (interrupted) throw new Error("Interrupted");
  const docker = command === "docker";
  // Let Docker finish creating the container before handling an interrupt.
  const proc = spawn(command, args, {
    env, detached: docker,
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

console.time("test:db");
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
  const files = globSync("src/**/*.db.test.ts").sort();
  if (!files.length) throw new Error("No database tests found");
  for (const file of files) {
    console.log(file);
    await run(process.execPath, ["--import", "tsx", file]);
  }
} finally {
  if (owned) {
    interrupted = false;
    await run("docker", ["rm", "-fv", name]);
  }
  console.timeEnd("test:db");
}
