import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

const nextConfig: NextConfig = {
  reactCompiler: true, // automatic memoization: no manual useMemo/useCallback
  typedRoutes: true, // <Link href> is type-checked against real routes
  cacheComponents: true, // dynamic by default; cache explicitly with "use cache"
  partialPrefetching: true, // prefetch the static shell of each route
  // Workspace packages ship TypeScript source; Next compiles them.
  transpilePackages: ['@nulogic/contracts', '@nulogic/core', '@nulogic/db-postgres', '@nulogic/ui'],
  // Native/WASM drivers stay out of the bundle.
  serverExternalPackages: ['@electric-sql/pglite', 'pg', 'pino'],
  outputFileTracingRoot: repoRoot,
  outputFileTracingIncludes: { '/**': ['../../packages/adapters/db-postgres/migrations/**'] },
  poweredByHeader: false,
  headers() {
    return Promise.resolve([
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ]);
  },
};

export default nextConfig;
