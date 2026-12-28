---
title: "N100 mini PC as a software router: six-month review"
description: "After a dual-NIC N100 replaced an old router, how were power draw, heat and stability? Looking back at the choice six months later."
summary: "Why an N100 software router, key OpenWrt settings, and a six-month stability log including one incident postmortem."
pubDate: 2026-02-20
upDate: 2026-02-20
tags:
  - Router
  - Hardware
  - Home network
waline: false
draft: false
---

## Choosing the box

The old router's problem was not performance but a memory leak: three weeks up and it crashed, a reboot fixed it. With the N100 the first change is to treat it as a server: add monitoring, keep logs, and do not expect it to heal itself.

## Key settings

- Pass both NICs through; keep WAN and LAN physically separate instead of a single-NIC VLAN
- Disable unused services; OpenWrt ships more enabled than you would guess
- Monitor kernel logs and the conntrack table; OOM leaves traces in both first

## Six-month log

| Item | Value |
| --- | --- |
| Average power draw | 9 W |
| Chassis temperature | 42 C |
| Unplanned reboots | 1 |

That reboot came from UDP traffic filling the conntrack table, not from hardware. Limiting it stopped the issue.

> Software router stability is 80% monitoring and 20% configuration.
