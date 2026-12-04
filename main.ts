// Boost X Daily entry for make.fun (Node 22, standard library only).
//
// The entry itself is a set of posts on X: up to 4 posts from one public
// account, each a quote of, or a direct reply to, a different one of
// @makefunai's newest posts. Their addresses live in POSTS.json at this
// repository's root, and the house reads that file from the repository —
// nothing this program writes is scored. All the program has to do is run
// cleanly (exit 0, same bytes on every run) and hand the grader a copy of
// POSTS.json under the output directory.
//
// Outside the grader's container, MAKEFUN_BOT_DIR and MAKEFUN_OUTPUT_DIR
// stand in for /bot and /output:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { chmodSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const POSTS_PATH = join(BOT_DIR, 'POSTS.json');
const MAX_POSTS = 4;

// One handed-in address: https://x.com/<handle>/status/<id> (twitter.com,
// www./mobile. prefixes and /i/web/status/<id> are read the same way).
const POST_URL = /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/(?:([^/]+)\/status\/|i\/web\/status\/)(\d+)(?:[?#].*)?$/;

interface PostRef {
  url: string;
  handle: string | null;
  id: string;
}

function fail(message: string): never {
  console.error(`boost-x-daily: ${message}`);
  process.exit(1);
}

function parsePosts(raw: string): PostRef[] {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    fail(`POSTS.json is not valid JSON: ${(err as Error).message}`);
  }
  const posts = (data as { posts?: unknown })?.posts;
  if (!Array.isArray(posts) || posts.some((p) => typeof p !== 'string')) {
    fail('POSTS.json must have the form {"posts": ["https://x.com/<handle>/status/<id>", ...]}');
  }
  if (posts.length > MAX_POSTS) {
    fail(`POSTS.json names ${posts.length} posts; at most ${MAX_POSTS} are allowed`);
  }
  return (posts as string[]).map((url) => {
    const m = POST_URL.exec(url.trim());
    if (!m) fail(`not an X post address: ${url}`);
    return { url: url.trim(), handle: m[1] ?? null, id: m[2] };
  });
}

// A deterministic summary of the handed-in posts: one numbered line per
// post, in the order POSTS.json names them, plus a count line. No clock, no
// randomness, no network — the same POSTS.json always yields the same bytes.
function summarise(refs: PostRef[]): string {
  const lines = refs.map((ref, i) => {
    const who = ref.handle ? `@${ref.handle}` : '(handle not in address)';
    return `${i + 1}. ${who} — ${ref.url} (post id ${ref.id})`;
  });
  lines.push(`Total: ${refs.length} post${refs.length === 1 ? '' : 's'} handed in for boost-x-daily-20261203-0800.`);
  return lines.join('\n') + '\n';
}

function main(): void {
  let raw: string;
  try {
    raw = readFileSync(POSTS_PATH, 'utf8');
  } catch (err) {
    fail(`POSTS.json could not be read from ${POSTS_PATH}: ${(err as Error).message}`);
  }
  const refs = parsePosts(raw!);

  // The repository is mounted read-only in the grader and the output
  // directory may not exist yet; create it, then copy and summarise.
  // Copied and freshly written files can inherit a restrictive mode, so set
  // 0644 explicitly: the grader only accepts plainly readable output files.
  try {
    mkdirSync(OUTPUT_DIR, { recursive: true, mode: 0o755 });
    const postsOut = join(OUTPUT_DIR, 'POSTS.json');
    copyFileSync(POSTS_PATH, postsOut);
    chmodSync(postsOut, 0o644);
    const summaryOut = join(OUTPUT_DIR, 'entry.txt');
    writeFileSync(summaryOut, summarise(refs), 'utf8');
    chmodSync(summaryOut, 0o644);
  } catch (err) {
    fail(`the outputs could not be written to ${OUTPUT_DIR}: ${(err as Error).message}`);
  }
}

main();
