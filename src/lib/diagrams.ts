export interface SectionDiagram {
  moduleId: number;
  sectionHeading: string;
  src: string;
  title: string;
  alt: string;
  caption: string;
}

export const SECTION_DIAGRAMS: SectionDiagram[] = [
  {
    moduleId: 1,
    sectionHeading: "Network Representations and Topologies",
    src: "/diagrams/mod01-topologies.jpg",
    title: "Physical vs. Logical Topology",
    alt: "Diagram comparing a physical network topology (rooms, rack, cables) with a logical topology (192.168.10.0/24 subnet, interfaces, and IP addresses).",
    caption:
      "Physical topologies map rooms, racks, and cables; logical topologies map subnets, ports, and IP addressing schemes.",
  },
  {
    moduleId: 3,
    sectionHeading: "Data Encapsulation",
    src: "/diagrams/mod03-osi-encapsulation.jpg",
    title: "OSI vs. TCP/IP Models & PDU Encapsulation",
    alt: "Side-by-side comparison of the 7-layer OSI model, 4-layer TCP/IP model, and downward PDU encapsulation from Data to Segment, Packet, Frame, and Bits.",
    caption:
      "As data moves down the stack, each layer encapsulates the PDU: Data → Segment (L4) → Packet (L3) → Frame (L2) → Bits (L1).",
  },
  {
    moduleId: 4,
    sectionHeading: "Copper Cabling",
    src: "/diagrams/mod04-media.jpg",
    title: "UTP Copper vs. Fiber-Optic Media",
    alt: "Cross-section comparison of UTP copper twisted-pair cabling with RJ-45 connector (100m max, electrical signals) versus fiber-optic cabling (glass core, cladding, light pulses, EMI immune).",
    caption:
      "UTP copper uses electrical signals (100 m max, susceptible to EMI); fiber-optic uses light pulses for long-distance, EMI-immune links.",
  },
  {
    moduleId: 6,
    sectionHeading: "Data Link Frame",
    src: "/diagrams/mod06-frame.jpg",
    title: "Data Link Layer Frame Structure",
    alt: "Horizontal diagram of a Data Link frame showing Header (Frame Start, Addressing, Type, Control), Data (Network Layer Packet Payload), and Trailer (FCS Error Detection, Frame Stop).",
    caption:
      "Every Layer 2 frame wraps the Layer 3 packet in a Header (addressing & control) and Trailer (FCS error detection).",
  },
  {
    moduleId: 7,
    sectionHeading: "The MAC Address Table",
    src: "/diagrams/mod07-mac-table.jpg",
    title: "Switch MAC Learning & Forwarding",
    alt: "Diagram of an Ethernet switch learning Source MAC 00-0A on port Fa0/1 and forwarding a frame to Destination MAC 00-0C out port Fa0/3 using its MAC address table.",
    caption:
      "Switches dynamically learn Source MAC → Ingress Port mappings, then forward frames out the matching Destination MAC port (or flood if unknown).",
  },
  {
    moduleId: 8,
    sectionHeading: "IPv4 Packet",
    src: "/diagrams/mod08-routing-hops.jpg",
    title: "IPv4 Routing Across Hops (L3 vs. L2)",
    alt: "Diagram showing a packet traveling from PC-A through Router R1 and Router R2 to a Server: the Layer 3 IP header stays constant end-to-end while the Layer 2 MAC header is rewritten at each hop.",
    caption:
      "End-to-end Layer 3 IP addresses stay constant across routers, while Layer 2 MAC headers are stripped and rewritten at every hop.",
  },
  {
    moduleId: 9,
    sectionHeading: "ARP",
    src: "/diagrams/mod09-arp.jpg",
    title: "ARP Request (Broadcast) & ARP Reply (Unicast)",
    alt: "Diagram showing Host A broadcasting an ARP Request (FF:FF:FF:FF:FF:FF) asking who has 192.168.1.20, and Host B replying directly with a unicast ARP Reply containing its MAC address.",
    caption:
      "ARP resolves a known IPv4 address to an unknown MAC address using a Layer 2 broadcast request followed by a unicast reply.",
  },
  {
    moduleId: 11,
    sectionHeading: "IPv4 Addressing Structure",
    src: "/diagrams/mod11-ipv4-structure.jpg",
    title: "IPv4 32-Bit Address & /24 Subnet Mask",
    alt: "Diagram splitting 192.168.10.25 with subnet mask 255.255.255.0 into a 24-bit Network Portion (192.168.10) and 8-bit Host Portion (.25), showing network, usable host range, and broadcast.",
    caption:
      "The subnet mask separates the network portion (shared by all hosts on the LAN) from the host portion (unique per device).",
  },
  {
    moduleId: 12,
    sectionHeading: "IPv6 Address Representation",
    src: "/diagrams/mod12-ipv6-gua.jpg",
    title: "IPv6 Global Unicast Address (128 Bits)",
    alt: "Segmented bar of a 128-bit IPv6 Global Unicast Address showing 48-bit Global Routing Prefix, 16-bit Subnet ID, 64-bit Interface ID, and compressed notation 2001:db8:acad:1::10/64.",
    caption:
      "Standard IPv6 GUAs allocate 48 bits for the Global Routing Prefix, 16 bits for the Subnet ID, and 64 bits for the Interface ID.",
  },
  {
    moduleId: 13,
    sectionHeading: "Ping and Traceroute Testing",
    src: "/diagrams/mod13-icmp.jpg",
    title: "ICMP Testing: Ping vs. Traceroute",
    alt: "Diagram comparing Ping (ICMP Echo Request and Echo Reply between Host A and Host B) with Traceroute (incrementing TTL=1, 2, 3 probes returning Time Exceeded from each router hop until reaching the destination).",
    caption:
      "Ping verifies end-to-end reachability with Echo Request/Reply; Traceroute maps every router hop using incrementing TTL probes.",
  },
  {
    moduleId: 14,
    sectionHeading: "TCP Communications Process",
    src: "/diagrams/mod14-tcp-handshake.svg",
    title: "TCP 3-Way Handshake vs. UDP",
    alt: "Sequence diagram comparing TCP 3-way handshake (SYN, SYN-ACK, ACK establishing a reliable session) against connectionless UDP datagrams sent without a handshake.",
    caption:
      "TCP establishes a stateful, reliable session via SYN → SYN-ACK → ACK; UDP sends best-effort datagrams with minimal overhead.",
  },
  {
    moduleId: 15,
    sectionHeading: "IP Addressing Services",
    src: "/diagrams/mod15-dhcp-dns.jpg",
    title: "DHCP (DORA) & DNS Resolution",
    alt: "Side-by-side sequence diagram of DHCP 4-step lease negotiation (Discover, Offer, Request, Acknowledge) and DNS domain-to-IP query/response.",
    caption:
      "DHCP dynamically assigns IP configuration via Discover → Offer → Request → Acknowledge (DORA); DNS maps domain names to IP addresses.",
  },
];

export function getSectionDiagram(
  moduleId: number,
  sectionHeading: string,
): SectionDiagram | undefined {
  return SECTION_DIAGRAMS.find(
    (d) =>
      d.moduleId === moduleId &&
      d.sectionHeading.toLowerCase() === sectionHeading.trim().toLowerCase(),
  );
}
