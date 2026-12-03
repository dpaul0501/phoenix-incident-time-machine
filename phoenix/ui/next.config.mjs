/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  // Fully static build (out/) so it can be hosted as a Render static site.
  output: 'export',
  trailingSlash: true,
}

export default config
