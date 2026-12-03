'use strict';

/**
 * Secure initial administrator setup.
 *
 * Administrators can NOT self-register through the API. Create one with:
 *
 *   ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='a-strong-passphrase-123' ADMIN_NAME='System Admin' npm run create-admin
 *
 * or run `npm run create-admin` and answer the prompts. Credentials are read
 * from the environment or the terminal only - nothing is hard-coded.
 */
const readline = require('readline');
const { pool } = require('../config/db');
const { hashPassword } = require('../services/auth.service');
const userRepo = require('../repositories/user.repository');
const auditRepo = require('../repositories/audit.repository');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      // Mask typed characters.
      rl._writeToOutput = (str) => { // eslint-disable-line no-underscore-dangle
        if (str.includes(question)) rl.output.write(str);
        else rl.output.write('*');
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer.trim());
    });
  });
}

function validatePassword(pw) {
  if (pw.length < 12 || pw.length > 72) return 'Administrator password must be 12-72 characters.';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Administrator password must contain letters and numbers.';
  return null;
}

async function main() {
  const fullName = process.env.ADMIN_NAME || await ask('Administrator full name: ');
  const email = (process.env.ADMIN_EMAIL || await ask('Administrator email: ')).toLowerCase();
  const password = process.env.ADMIN_PASSWORD || await ask('Administrator password (min 12 chars): ', { hidden: true });

  if (!fullName || fullName.length < 2) throw new Error('Full name is required.');
  if (!EMAIL_RE.test(email)) throw new Error('A valid email address is required.');
  const pwError = validatePassword(password);
  if (pwError) throw new Error(pwError);

  const existing = await userRepo.findByEmailWithPassword(pool, email);
  if (existing) throw new Error(`An account with email ${email} already exists. Choose another email.`);

  const user = await userRepo.create(pool, {
    fullName,
    email,
    passwordHash: await hashPassword(password),
    role: 'ADMIN',
    organizationName: 'FarmChain Trace Administration',
    phone: null,
    location: null,
    status: 'ACTIVE',
  });
  await auditRepo.insert(pool, {
    actorId: user.id, action: 'ADMIN_CREATED', entityType: 'USER', entityId: user.id, details: { via: 'create-admin script' },
  });
  console.log(`Administrator account created for ${email}.`);
}

main()
  .then(() => pool.end())
  .catch((err) => {
    console.error(`create-admin failed: ${err.message}`);
    pool.end().finally(() => process.exit(1));
  });
