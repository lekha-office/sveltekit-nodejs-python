import dns from 'node:dns/promises';
import net from 'node:net';

/**
 * Parses any valid IPv6 address into 8 16-bit integer hextets.
 * Handles standard notation, compressed '::', and embedded IPv4 notations.
 */
function parseIPv6Hextets(rawIp: string): number[] | null {
  let ip = rawIp.toLowerCase().trim();
  if (ip.startsWith('[') && ip.endsWith(']')) {
    ip = ip.slice(1, -1);
  }

  const lastColon = ip.lastIndexOf(':');
  if (lastColon !== -1) {
    const potentialIpv4 = ip.substring(lastColon + 1);
    if (net.isIPv4(potentialIpv4)) {
      const parts = potentialIpv4.split('.').map(Number);
      const h6 = ((parts[0] << 8) | parts[1]).toString(16);
      const h7 = ((parts[2] << 8) | parts[3]).toString(16);
      ip = ip.substring(0, lastColon) + ':' + h6 + ':' + h7;
    }
  }

  const parts = ip.split('::');
  if (parts.length > 2) return null;

  let leftHextets: number[] = [];
  let rightHextets: number[] = [];

  if (parts[0]) {
    leftHextets = parts[0].split(':').filter(Boolean).map((h) => parseInt(h, 16));
  }
  if (parts.length === 2 && parts[1]) {
    rightHextets = parts[1].split(':').filter(Boolean).map((h) => parseInt(h, 16));
  }

  if (parts.length === 2) {
    const zerosNeeded = 8 - (leftHextets.length + rightHextets.length);
    if (zerosNeeded < 0) return null;
    return [...leftHextets, ...new Array<number>(zerosNeeded).fill(0), ...rightHextets];
  }

  return leftHextets.length === 8 ? leftHextets : null;
}

/**
 * Checks if an IP address belongs to private, loopback, link-local, multicast, or reserved ranges.
 */
export function isPrivateOrReservedIp(rawIp: string): boolean {
  if (!rawIp || typeof rawIp !== 'string') return true;

  const trimmed = rawIp.trim();
  const ip = trimmed.startsWith('[') && trimmed.endsWith(']') ? trimmed.slice(1, -1) : trimmed;

  if (!net.isIP(ip)) return true;

  if (net.isIPv4(ip)) {
    const [p0, p1, p2] = ip.split('.').map(Number);
    if (p0 === 0) return true; // 0.0.0.0/8
    if (p0 === 127) return true; // 127.0.0.0/8 (loopback)
    if (p0 === 10) return true; // 10.0.0.0/8 (private)
    if (p0 === 172 && p1 >= 16 && p1 <= 31) return true; // 172.16.0.0/12
    if (p0 === 192 && p1 === 168) return true; // 192.168.0.0/16
    if (p0 === 169 && p1 === 254) return true; // 169.254.0.0/16 (link-local / cloud metadata)
    if (p0 === 100 && p1 >= 64 && p1 <= 127) return true; // 100.64.0.0/10 (CGNAT)
    if (p0 === 198 && (p1 === 18 || p1 === 19)) return true; // 198.18.0.0/15
    if (p0 === 192 && p1 === 0 && p2 === 0) return true;
    if (p0 === 192 && p1 === 0 && p2 === 2) return true;
    if (p0 === 198 && p1 === 51 && p2 === 100) return true;
    if (p0 === 203 && p1 === 0 && p2 === 113) return true;
    if (p0 >= 224) return true; // Multicast & reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    const hextets = parseIPv6Hextets(ip);
    if (!hextets || hextets.length !== 8) return true;

    if (hextets.slice(0, 7).every((h) => h === 0) && hextets[7] === 1) return true; // ::1
    if (hextets.every((h) => h === 0)) return true; // ::

    // IPv4-mapped IPv6 (::ffff:x.x.x.x)
    if (hextets.slice(0, 5).every((h) => h === 0) && hextets[5] === 0xffff) {
      const ipv4 = `${(hextets[6] >> 8) & 0xff}.${hextets[6] & 0xff}.${(hextets[7] >> 8) & 0xff}.${hextets[7] & 0xff}`;
      return isPrivateOrReservedIp(ipv4);
    }

    // IPv4-compatible IPv6
    if (hextets.slice(0, 6).every((h) => h === 0) && (hextets[6] !== 0 || hextets[7] > 1)) {
      const ipv4 = `${(hextets[6] >> 8) & 0xff}.${hextets[6] & 0xff}.${(hextets[7] >> 8) & 0xff}.${hextets[7] & 0xff}`;
      return isPrivateOrReservedIp(ipv4);
    }

    // NAT64 (64:ff9b::/96)
    if (hextets[0] === 0x0064 && hextets[1] === 0xff9b && hextets.slice(2, 6).every((h) => h === 0)) {
      const ipv4 = `${(hextets[6] >> 8) & 0xff}.${hextets[6] & 0xff}.${(hextets[7] >> 8) & 0xff}.${hextets[7] & 0xff}`;
      return isPrivateOrReservedIp(ipv4);
    }

    if ((hextets[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
    if ((hextets[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 ULA
    if ((hextets[0] & 0xff00) === 0xff00) return true; // ff00::/8 multicast
    if (hextets[0] === 0x2001 && hextets[1] === 0x0db8) return true; // 2001:db8::/32
    if (hextets[0] === 0x0100 && hextets.slice(1, 4).every((h) => h === 0)) return true;
    if (hextets[0] === 0x2001 && (hextets[1] & 0xfffe) === 2) return true;
    if (hextets[0] === 0x2001 && (hextets[1] & 0xfff0) === 0x0020) return true;
  }

  return false;
}

const DANGEROUS_PORTS = new Set([
  20, 21, 22, 23, 25, 53, 69, 110, 143, 137, 138, 139, 445, 512, 513, 514, 1433, 1521, 3306, 5432,
  6379, 11211, 27017, 27018,
]);

/**
 * Validates an outbound URL against SSRF threats (protocol, port, hostname, and DNS resolution).
 */
export async function validateSafeOutboundUrl(targetUrl: string, allowPrivateInDev = false): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(targetUrl);
  } catch {
    throw new Error('Invalid URL format');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS protocols are permitted');
  }

  if (parsed.port) {
    const portNum = parseInt(parsed.port, 10);
    if (Number.isNaN(portNum) || portNum < 1 || portNum > 65535) {
      throw new Error(`Port number out of valid range: ${parsed.port}`);
    }
    if (!allowPrivateInDev && DANGEROUS_PORTS.has(portNum)) {
      throw new Error(`Access to port ${portNum} is forbidden`);
    }
  }

  const rawHostname = parsed.hostname.toLowerCase();
  const hostname =
    rawHostname.startsWith('[') && rawHostname.endsWith(']')
      ? rawHostname.slice(1, -1)
      : rawHostname;

  if (
    !allowPrivateInDev &&
    (hostname === 'localhost' ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      hostname.endsWith('.lan'))
  ) {
    throw new Error(`Access to local/private hostname is forbidden: ${hostname}`);
  }

  if (net.isIP(hostname)) {
    if (!allowPrivateInDev && isPrivateOrReservedIp(hostname)) {
      throw new Error(`Access to private IP address is forbidden: ${hostname}`);
    }
    return parsed;
  }

  if (!allowPrivateInDev) {
    const addresses = await dns.lookup(hostname, { all: true });
    if (!addresses || addresses.length === 0) {
      throw new Error(`DNS resolution returned no addresses for hostname: ${hostname}`);
    }
    for (const addr of addresses) {
      if (isPrivateOrReservedIp(addr.address)) {
        throw new Error(`Hostname ${hostname} resolves to forbidden private IP: ${addr.address}`);
      }
    }
  }

  return parsed;
}
