---
title: "Laptop battery health: a real recalibration every three months"
description: "Fast-draining batteries are usually a drifting fuel gauge rather than wear. A complete recalibration procedure with before and after capacity readings."
summary: "Full discharge-to-full-charge recalibration steps, when it applies, and why not to repeat it monthly."
pubDate: 2026-03-07
upDate: 2026-03-08
tags:
  - Hardware
  - Laptop
waline: false
draft: false
---

## When to recalibrate

The gauge jumps from 40% to 8%, or it sits on "charging" for ages while plugged in. That is a drifting fuel gauge.

## Steps

1. Use the machine normally until it shuts itself down; do not plug in midway
2. Leave it off for 3 hours so cell voltage settles
3. Charge continuously while powered off, then keep charging for 2 more hours
4. Boot and compare design capacity with actual capacity

```bash
# Read raw values on macOS
ioreg -rn AppleSmartBattery | grep -i capacity
```

## Boundaries

- Once a quarter is enough; frequent deep discharges accelerate wear
- If it stays plugged in, capping charge at 80% makes more sense
- Recalibration does not rejuvenate an aged cell; it only makes the reading honest
