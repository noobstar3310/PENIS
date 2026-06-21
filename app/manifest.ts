import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PENIS — Personal Expense Navigation Intelligence System',
    short_name: 'PENIS',
    description: 'Personal envelope-budget expense tracker',
    start_url: '/',
    display: 'standalone',
    background_color: '#fafafa',
    theme_color: '#000000',
    icons: [{ src: '/favicon.ico', sizes: 'any', type: 'image/x-icon' }],
  }
}
