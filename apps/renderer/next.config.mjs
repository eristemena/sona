/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  // The desktop app opens the page as a file. On the web, /library/add needs the same files as /.
  ...(process.env.SONA_DESKTOP ? { assetPrefix: './' } : {}),
}

export default nextConfig
