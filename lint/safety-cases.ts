import type { LintCase } from "./lint-case";

export const safetyCases: Record<string, LintCase> = {
  "fetch without options": {
    rule: "no-restricted-syntax",
    wrong: 'export const load = () => fetch("https://example.com");\n',
    right:
      'export const load = () => fetch("https://example.com", { signal: AbortSignal.timeout(5000) });\n',
  },
  "fetch without timeout": {
    rule: "no-restricted-syntax",
    wrong: 'export const load = () => fetch("https://example.com", { method: "POST" });\n',
    right:
      'export const load = () =>\n  fetch("https://example.com", { method: "POST", signal: AbortSignal.timeout(5000) });\n',
  },
  "guessable random value": {
    rule: "no-restricted-properties",
    wrong: "export const token = () => Math.random();\n",
    right: "export const token = () => crypto.randomUUID();\n",
  },
  "shell command as text": {
    rule: "no-restricted-imports",
    wrong: 'import { exec } from "node:child_process";\n\nexport const run = exec;\n',
    right: 'export const list = () => Bun.spawn(["git", "status"]);\n',
  },
  "SQL with a value inside the text": {
    rule: "no-restricted-syntax",
    wrong:
      "export const find = (db: { query: (sql: string) => unknown }, id: string) =>\n  db.query(`select * from users where id = ${id}`);\n",
    right:
      'export const find = (db: { query: (sql: string, values: string[]) => unknown }, id: string) =>\n  db.query("select * from users where id = $1", [id]);\n',
  },
  "SQL joined with +": {
    rule: "no-restricted-syntax",
    wrong:
      'export const find = (db: { query: (sql: string) => unknown }, id: string) =>\n  db.query("select * from users where id = " + id);\n',
    right:
      'export const find = (db: { query: (sql: string, values: string[]) => unknown }, id: string) =>\n  db.query("select * from users where id = $1", [id]);\n',
  },
  "text inserted as HTML": {
    rule: "no-restricted-syntax",
    wrong: "export function show(box: HTMLElement, name: string) {\n  box.innerHTML = name;\n}\n",
    right: "export function show(box: HTMLElement, name: string) {\n  box.textContent = name;\n}\n",
  },
  "session token in localStorage": {
    rule: "no-restricted-syntax",
    wrong: 'export const keep = (value: string) => localStorage.setItem("auth_token", value);\n',
    right: 'export const keep = (value: string) => localStorage.setItem("theme", value);\n',
  },
  "session token in sessionStorage": {
    rule: "no-restricted-syntax",
    wrong: 'export const keep = (value: string) => sessionStorage.setItem("token", value);\n',
    right: 'export const keep = (value: string) => sessionStorage.setItem("theme", value);\n',
  },
  "secret in the code": {
    rule: "bun/no-restricted-text",
    // eslint-disable-next-line bun/no-restricted-text -- an invented key, to prove the rule works
    wrong: 'export const key = "sk_live_EXAMPLE";\n',
    right: 'export const key = process.env["PAYMENT_KEY"];\n',
  },
  "message sent to any site": {
    rule: "no-restricted-syntax",
    wrong: 'export const send = (target: Window) => {\n  target.postMessage("ready", "*");\n};\n',
    right:
      'export const send = (target: Window) => {\n  target.postMessage("ready", "https://app.example.com");\n};\n',
  },
  "certificate check turned off": {
    rule: "no-restricted-syntax",
    wrong: "export const tls = { rejectUnauthorized: false };\n",
    right: "export const tls = { rejectUnauthorized: true };\n",
  },
  "shell text without escaping": {
    rule: "no-restricted-syntax",
    wrong:
      'import { $ } from "bun";\n\nexport async function show(name: string) {\n  await $`echo ${{ raw: name }}`;\n}\n',
    right:
      'import { $ } from "bun";\n\nexport async function show(name: string) {\n  await $`echo ${name}`;\n}\n',
  },
  "address without https": {
    rule: "no-restricted-syntax",
    wrong: 'export const api = "http://api.example.com";\n',
    right: 'export const api = ["https://api.example.com", "http://localhost:3000"];\n',
  },
  "address without https in a template": {
    rule: "no-restricted-syntax",
    wrong: "export const api = (id: string) => `http://api.example.com/${id}`;\n",
    right: "export const api = (id: string) => `https://api.example.com/${id}`;\n",
  },
  "api open to any site": {
    rule: "no-restricted-syntax",
    wrong: 'export const headers = { "Access-Control-Allow-Origin": "*" };\n',
    right: 'export const headers = { "Access-Control-Allow-Origin": "https://app.example.com" };\n',
  },
  "api open to any site by a call": {
    rule: "no-restricted-syntax",
    wrong:
      'export const open = (headers: Headers) => {\n  headers.set("Access-Control-Allow-Origin", "*");\n};\n',
    right:
      'export const open = (headers: Headers) => {\n  headers.set("Access-Control-Allow-Origin", "https://app.example.com");\n};\n',
  },
  "cookie that a script can read": {
    rule: "no-restricted-syntax",
    wrong: "export const cookie = { httpOnly: false, secure: true };\n",
    right: "export const cookie = { httpOnly: true, secure: true };\n",
  },
  "weak hash": {
    rule: "no-restricted-syntax",
    wrong:
      'import { createHash } from "node:crypto";\n\nexport const digest = (text: string) => createHash("md5").update(text).digest("hex");\n',
    right:
      'import { createHash } from "node:crypto";\n\nexport const digest = (text: string) => createHash("sha256").update(text).digest("hex");\n',
  },
  "weak hash from Bun": {
    rule: "no-restricted-syntax",
    wrong: 'export const hasher = new Bun.CryptoHasher("sha1");\n',
    right: 'export const hasher = new Bun.CryptoHasher("sha256");\n',
  },
  "password in the log": {
    rule: "no-restricted-syntax",
    wrong:
      'export const report = (userPassword: string) => {\n  console.error("Login failed", userPassword);\n};\n',
    right:
      'export const report = (userId: string) => {\n  console.error("Login failed", userId);\n};\n',
  },
  "text run as code": {
    rule: "no-eval",
    wrong: "export const run = (text: string): unknown => eval(text);\n",
    right: "export const run = (text: string): unknown => JSON.parse(text);\n",
  },
  "function made from text": {
    rule: "no-new-func",
    wrong: "export const run = (text: string) => new Function(text);\n",
    right: "export const run = (text: string): unknown => JSON.parse(text);\n",
  },
  "text run later as code": {
    rule: "@typescript-eslint/no-implied-eval",
    wrong: 'setTimeout("run()", 100);\n',
    right: 'setTimeout(() => console.warn("late"), 100);\n',
  },
  "code inside an address": {
    rule: "no-script-url",
    wrong: 'export const address = "javascript:void(0)";\n',
    right: 'export const address = "https://example.com";\n',
  },
  "window.fetch without options": {
    rule: "no-restricted-syntax",
    wrong: 'export const load = () => window.fetch("https://example.com");\n',
    right:
      'export const load = () => window.fetch("https://example.com", { signal: AbortSignal.timeout(5000) });\n',
  },
  "globalThis.fetch without timeout": {
    rule: "no-restricted-syntax",
    wrong:
      'export const load = () => globalThis.fetch("https://example.com", { method: "POST" });\n',
    right:
      'export const load = () => globalThis.fetch("https://example.com", { signal: AbortSignal.timeout(5000) });\n',
  },
  "session token in window.localStorage": {
    rule: "no-restricted-syntax",
    wrong: 'export const keep = (value: string) => window.localStorage.setItem("token", value);\n',
    right: 'export const keep = (value: string) => window.localStorage.setItem("theme", value);\n',
  },
  "session token written as a field": {
    rule: "no-restricted-syntax",
    wrong: 'export function keep(value: string) {\n  localStorage["token"] = value;\n}\n',
    right: 'export function keep(value: string) {\n  localStorage["theme"] = value;\n}\n',
  },
  "site that only starts with localhost": {
    rule: "no-restricted-syntax",
    wrong: 'export const api = "http://localhost.example.com";\n',
    right:
      'export const api = ["http://localhost", "http://127.0.0.1:3000", "http://localhost/orders"];\n',
  },
  "site that only starts with localhost in a template": {
    rule: "no-restricted-syntax",
    wrong: "export const api = (id: string) => `http://localhost.example.com/${id}`;\n",
    right: "export const api = (port: string) => `http://localhost:${port}`;\n",
  },
  "html written with brackets": {
    rule: "no-restricted-syntax",
    wrong:
      'export function show(box: HTMLElement, text: string) {\n  box["innerHTML"] = text;\n}\n',
    right: "export function show(box: HTMLElement, text: string) {\n  box.textContent = text;\n}\n",
  },
};
