// A PR may select a commit of its fixed peer repository to compare contracts with, but never a
// repository name, executable or shell expression.
import { appendFileSync, readFileSync } from 'node:fs';

const label = 'Wolfari-Backend-SHA';

export function backendRef(body) {
  const lines = (body ?? '')
    .split(/\r?\n/)
    .filter((line) => line.trimStart().toLowerCase().startsWith(label.toLowerCase()));
  if (!lines.length) return 'main';
  const match = lines[0].trim().match(new RegExp(`^${label}:[ \\t]*([0-9a-f]{40})$`, 'i'));
  if (lines.length !== 1 || !match || /^0+$/.test(match[1]))
    throw new Error(`Specify exactly one ${label}: <full commit SHA> line in the PR body.`);
  return match[1].toLowerCase();
}

if (import.meta.main && process.env.GITHUB_EVENT_NAME === 'pull_request') {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  appendFileSync(process.env.GITHUB_OUTPUT, `ref=${backendRef(event.pull_request.body)}\n`);
}
