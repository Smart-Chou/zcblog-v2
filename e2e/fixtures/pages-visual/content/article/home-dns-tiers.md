---
title: "Home DNS tiers: AdGuard Home and upstream resolvers"
description: "Should one container take over every DNS query? Notes from a layered AdGuard Home + upstream DoH setup, and what device zoning actually buys."
summary: "AdGuard Home blocking, upstream DoH resolution, device groups and fallback behavior, with measured latency."
pubDate: 2026-05-02
upDate: 2026-05-09
tags:
  - DNS
  - Home network
  - Self-hosting
waline: false
draft: false
---

## Layering instead of taking everything over

Pointing every device at one container means the whole house goes offline when it fails. With tiers:

1. The router hands out two DNS servers over DHCP: AdGuard and the router itself
2. AdGuard forwards upstream over DoH, bypassing ISP hijacking
3. Critical devices (NAS, monitoring) query upstream directly and skip blocklists

## Measured latency

| Resolver path | Average latency |
| --- | --- |
| ISP DNS | 12 ms |
| AdGuard local cache | 1 ms |
| AdGuard -> DoH upstream | 48 ms |

Once the cache hit rate is high, the perceived difference disappears.

## Fallback

```bash
# The house stays online if the container dies: the second DHCP DNS is the safety net
docker restart adguardhome
```

Fewer blocking rules are safer than more: one false positive on a payment domain costs far more to debug than ads ever pay.
