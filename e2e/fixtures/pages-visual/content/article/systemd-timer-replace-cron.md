---
title: "Replacing half your cron jobs with systemd timers"
description: "cron is fine, but it will not tell you whether the last run worked. Moving scheduled jobs to systemd timers makes logs, retries and dependencies native."
summary: "Migration steps for systemd timers, OnCalendar syntax, failure alerts and persistent catch-up, plus a crontab comparison table."
pubDate: 2026-04-11
upDate: 2026-04-11
tags:
  - systemd
  - Linux
  - Operations
waline: false
draft: false
---

## The smallest unit

One crontab line becomes a service + timer pair. The service runs the command; the timer decides when.

```ini
# /etc/systemd/system/backup.service
[Unit]
Description=Nightly backup

[Service]
Type=oneshot
ExecStart=/usr/local/bin/backup.sh
```

```ini
# /etc/systemd/system/backup.timer
[Unit]
Description=Run backup at 03:20

[Timer]
OnCalendar=*-*-* 03:20:00
Persistent=true
RandomizedDelaySec=120

[Install]
WantedBy=timers.target
```

## Comparison

| Capability | cron | systemd timer |
| --- | --- | --- |
| Structured logs | Redirect manually | Native journalctl |
| Catch-up after downtime | None | `Persistent=true` |
| Ordering | Sleep hacks | `After=` |
| Failure visibility | None | `systemctl --failed` |

## Checking

`systemctl list-timers --all` shows the next trigger and the last result at a glance, which cron cannot do.
