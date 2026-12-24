// Sets up Gmail for the codes the app sends (sign-up, sign-in, forgot password).
//
//   npm run email:setup
//
// Asks for a Gmail address and a Google app password, sends a test email to
// that same address, and only when it works saves the settings in .env.
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import nodemailer from "nodemailer";

const arg = (name, fallback) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const FILE = arg("env", ".env");
const HOST = arg("host", "smtp.gmail.com");
const PORT = Number(arg("port", "465"));
const LOCAL_TEST = HOST === "127.0.0.1"; // a mail server on this computer has no TLS

let hide = false;
const out = new Writable({ write: (chunk, _enc, done) => { if (!hide) process.stdout.write(chunk); done(); } });
const rl = createInterface({ input: process.stdin, output: out, terminal: Boolean(process.stdin.isTTY) });
const lines = rl[Symbol.asyncIterator]();
async function ask(question, secret = false) {
  if (process.stdin.isTTY) {
    rl.setPrompt(question);
    rl.prompt();
  } else process.stdout.write(question);
  hide = secret;
  const { value, done } = await lines.next();
  hide = false;
  if (secret) process.stdout.write("\n");
  if (done) stop("Stopped. Nothing was changed.");
  return value.trim();
}
function stop(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

console.log("Set up Gmail for RF Health Hair & Scalp\n");
const user = (await ask("Gmail address: ")).toLowerCase();
if (!/^[^\s@"'#]+@[^\s@"'#]+\.[^\s@"'#.]{2,}$/.test(user)) stop("That is not a valid email address. Nothing was changed.");
const pass = (await ask("App password (16 letters from Google, it stays hidden while you type): ", true)).replace(/\s/g, "");
if (!/^[a-z]{16}$/i.test(pass))
  stop("That is not an app password. It has 16 letters. Do not use your normal Gmail password.\nMake one at https://myaccount.google.com/apppasswords\nNothing was changed.");
rl.close();

console.log("\nSending a test email...");
const mail = nodemailer.createTransport({ host: HOST, port: PORT, secure: PORT === 465, requireTLS: !LOCAL_TEST && PORT !== 465, ignoreTLS: LOCAL_TEST, auth: { user, pass }, connectionTimeout: 20_000, greetingTimeout: 20_000, socketTimeout: 30_000 });
const from = `RF Health <${user}>`;
try {
  await mail.sendMail({ from, to: user, subject: "RF Health: emails are working", text: "This is a test email from RF Health Hair & Scalp.\n\nSign-up codes and password codes will be sent from this address.\n\nRF Health · Hair & Scalp" });
} catch (e) {
  if (e.code === "EAUTH") stop("Google did not accept the address or the app password. Check both and try again.\nNothing was changed.");
  if (["ESOCKET", "ECONNECTION", "ETIMEDOUT", "EDNS"].includes(e.code)) stop("Could not reach Gmail. Check your internet, or an antivirus or firewall that blocks port 465.\nNothing was changed.");
  stop(`The email was not sent: ${e.message}\nNothing was changed.`);
}

const values = { EMAIL_PROVIDER: "smtp", SMTP_HOST: HOST, SMTP_PORT: String(PORT), SMTP_USER: user, SMTP_PASS: pass, EMAIL_FROM: `"${from}"` };
let text = readFileSync(FILE, "utf8");
const eol = text.includes("\r\n") ? "\r\n" : "\n";
for (const [key, value] of Object.entries(values)) {
  const line = new RegExp(`^${key}=.*$`, "m");
  if (line.test(text)) text = text.replace(line, () => `${key}=${value}`);
  else text = `${text.replace(/\s*$/, "")}${eol}${key}=${value}${eol}`;
}
writeFileSync(`${FILE}.new`, text, { mode: 0o600 });
renameSync(`${FILE}.new`, FILE);
console.log(`\nDone. A test email was sent to ${user}, and the settings are saved.\nIf you don't see it, look in Spam.`);
