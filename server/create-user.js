// Create an account (or reset a password) from the terminal.
//   npm run create-user -- <username>           create a new account
//   npm run create-user -- <username> --reset   set a new password for an existing account
// The very first account also takes over all applications created before logins existed.
const path = require('node:path');
try { process.loadEnvFile(path.join(__dirname, '.env')); } catch { /* no .env */ }
const auth = require('./auth');

// Ask for a password without showing it on screen
function askHidden(question) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    process.stdout.write(question);
    if (!stdin.isTTY) { // piped input (e.g. scripts)
      let data = '';
      stdin.setEncoding('utf8');
      stdin.on('data', (c) => { data += c; });
      stdin.on('end', () => resolve(data.split(/\r?\n/)[0]));
      return;
    }
    let input = '';
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', onData);
          process.stdout.write('\n');
          resolve(input);
          return;
        }
        if (ch === '\u0003') { process.stdout.write('\n'); process.exit(1); } // Ctrl+C
        if (ch === '\u007f' || ch === '\b') { input = input.slice(0, -1); continue; }
        input += ch;
      }
    };
    stdin.on('data', onData);
  });
}

async function main() {
  const args = process.argv.slice(2);
  const username = args.find((a) => !a.startsWith('--'));
  const reset = args.includes('--reset');
  if (!username) {
    console.log('Usage: npm run create-user -- <username> [--reset]');
    process.exit(1);
  }

  let password = process.env.TRACKJOB_PASSWORD; // optional, for automation
  if (!password) {
    password = await askHidden('Password (min. 8 characters): ');
    const repeat = await askHidden('Repeat password: ');
    if (password !== repeat) {
      console.error('Passwords do not match.');
      process.exit(1);
    }
  }

  if (reset) {
    const user = auth.findUser(username);
    if (!user) {
      console.error(`No account "${username}" found.`);
      process.exit(1);
    }
    await auth.setPassword(user.id, password);
    auth.endAllSessions(user.id);
    console.log(`Password for "${user.username}" changed. All devices were logged out.`);
    return;
  }

  const { user, claimed } = await auth.createUser(username, password);
  console.log(`Account "${user.username}" created.`);
  if (claimed) console.log(`${claimed} existing application(s) now belong to "${user.username}".`);
}

main().catch((err) => {
  console.error('Error: ' + err.message);
  process.exit(1);
});
