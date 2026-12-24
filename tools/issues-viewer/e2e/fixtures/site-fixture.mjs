import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, repoRoot } from '../../server.mjs';

const viewerSourceDir = path.dirname(fileURLToPath(new URL('../../server.mjs', import.meta.url)));

/**
 * Start a real Issues Viewer HTTP server against an isolated temporary site root
 * containing only the requested Markdown fixtures under docs/.
 *
 * @param {Record<string, string>} files Map of repo-relative paths (e.g. "docs/issues/001-a.md") to content.
 */
export async function startFixtureServer(files = {}) {
  const rootDir = mkdtempSync(path.join(tmpdir(), 'broadside-issues-e2e-'));
  mkdirSync(path.join(rootDir, 'tools'), { recursive: true });
  mkdirSync(path.join(rootDir, 'docs', 'issues'), { recursive: true });
  symlinkSync(viewerSourceDir, path.join(rootDir, 'tools', 'issues-viewer'), 'dir');

  const writeFixture = (relPath, content) => {
    const absPath = path.join(rootDir, relPath);
    mkdirSync(path.dirname(absPath), { recursive: true });
    writeFileSync(absPath, content, 'utf8');
  };

  for (const [relPath, content] of Object.entries(files)) {
    writeFixture(relPath, content);
  }

  const server = createServer(rootDir);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    rootDir,
    baseUrl,
    writeFixture,
    async close() {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(() => resolve()));
      rmSync(rootDir, { recursive: true, force: true });
    },
  };
}

/**
 * Start a real Issues Viewer HTTP server against the actual repository checkout.
 */
export async function startRepoServer() {
  const server = createServer(repoRoot);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    async close() {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(() => resolve()));
    },
  };
}
