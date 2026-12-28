// The network an IP address belongs to, for rate limits. One IPv6 customer
// holds at least a /64, so counting single addresses would limit nobody.
export function networkOf(ip: string): string {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped?.[1]) return mapped[1];
  if (!ip.includes(":")) return ip;

  const [head = [], tail] = ip
    .split("::")
    .map((part) => (part ? part.split(":") : []));
  // "::" stands for as many zeros as make eight groups.
  const groups = tail
    ? [
        ...head,
        ...Array<string>(8 - head.length - tail.length).fill("0"),
        ...tail,
      ]
    : head;
  const prefix = groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16));
  return `${prefix.join(":")}::/64`;
}
