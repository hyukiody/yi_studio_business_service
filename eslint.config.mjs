import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';

const eslintConfig = [
  ...nextCoreWebVitals,
  {
    ignores: [
      '.next/**',
      '.next-standalone/**',
      'out/**',
      'build/**',
      'next-env.d.ts',
      '.analysis/**',
    ],
  },
];

export default eslintConfig;
