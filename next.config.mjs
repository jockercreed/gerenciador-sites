/** @type {import('next').NextConfig} */
const config = {
  poweredByHeader: false,
  // Os templates são lidos do disco em tempo de execução: precisam ir junto no deploy.
  outputFileTracingIncludes: {
    '/[[...caminho]]': ['./templates/**/*', './schemas/**/*'],
  },
};
export default config;
