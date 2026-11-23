import dns from 'node:dns'

// Prefer IPv4 for database connections. Some Windows networks advertise IPv6
// DNS records but cannot route TCP traffic to Neon over IPv6.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    dns.setDefaultResultOrder('ipv4first')
  }
}
