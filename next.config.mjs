/** @type {import('next').NextConfig} */
const isStaticExport = process.env.STATIC_EXPORT === 'true';

const rawBasePath = (
  process.env.PAGES_BASE_PATH ||
  process.env.NEXT_PUBLIC_BASE_PATH ||
  ''
)
  .trim()
  .replace(/\/+$/, '');

const normalizedBasePath =
  rawBasePath && rawBasePath !== '/'
    ? rawBasePath.startsWith('/')
      ? rawBasePath
      : `/${rawBasePath}`
    : '';

const nextConfig = {
  reactStrictMode: true,
  output: isStaticExport ? 'export' : 'standalone',
  distDir: isStaticExport ? '.next' : '.next-standalone',
  ...(normalizedBasePath ? { basePath: normalizedBasePath } : {}),
  env: {
    NEXT_PUBLIC_STATIC_EXPORT: isStaticExport ? 'true' : 'false',
    NEXT_PUBLIC_BASE_PATH: normalizedBasePath,
  },
  images: {
    unoptimized: true,
  },
  trailingSlash: true,
  typescript: {
    tsconfigPath: './tsconfig.json',
  },
};

export default nextConfig;
