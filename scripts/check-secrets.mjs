import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);

const forbiddenFile = /(^|\/)(\.env(\..+)?|id_rsa|id_ed25519)$|\.(pem|key|p12|pfx)$/i;
const patterns = [
  { name: 'private key', regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/ },
  { name: 'AWS access key', regex: /AKIA[0-9A-Z]{16}/ },
  { name: 'GitHub token', regex: /gh[pousr]_[A-Za-z0-9]{36,}/ },
  { name: 'Slack token', regex: /xox[baprs]-[A-Za-z0-9-]{10,}/ },
  { name: 'Resend key', regex: /\bre_[A-Za-z0-9]{24,}\b/ },
  { name: 'Stripe live key', regex: /\b(?:sk|rk)_live_[A-Za-z0-9]{20,}\b/ },
];

const findings = [];

for (const file of files) {
  if (file === 'pnpm-lock.yaml') {
    continue;
  }
  if (file.endsWith('.example') || file.endsWith('.md')) {
    // Documentation and example files may contain placeholder patterns.
    continue;
  }
  if (forbiddenFile.test(file)) {
    findings.push(`${file}: forbidden secret-bearing filename`);
    continue;
  }

  const content = readFileSync(file);
  if (content.includes(0)) {
    continue;
  }
  const lines = content.toString('utf8').split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    for (const pattern of patterns) {
      if (pattern.regex.test(lines[index])) {
        findings.push(`${file}:${index + 1}: possible ${pattern.name}`);
      }
    }
  }
}

if (findings.length > 0) {
  console.error('Potential secrets detected:');
  for (const finding of findings) {
    console.error(`  ${finding}`);
  }
  process.exit(1);
}

console.log(`Secret scan passed for ${files.length} tracked files.`);
