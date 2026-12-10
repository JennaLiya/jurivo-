/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export", // static site in /out: host anywhere (Netlify, GitHub Pages, Hostinger)
  images: { unoptimized: true },
  trailingSlash: true,
};
export default nextConfig;
