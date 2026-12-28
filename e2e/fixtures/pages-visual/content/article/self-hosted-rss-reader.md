---
title: "Self-hosted RSS reader: taking the feed back"
description: "A fully self-controlled RSS reader with FreshRSS + Docker, syncing to phones through the Fever API, plus stale feed and duplicate recommendation fixes."
summary: "FreshRSS deployment, reverse proxy, Fever API and mobile client setup, with feed maintenance and OPML import/export."
pubDate: 2026-06-18
upDate: 2026-06-18
tags:
  - RSS
  - Self-hosting
  - Docker
waline: false
draft: false
---

## Why RSS again

Algorithmic feeds take "what to read" out of your hands. RSS is not clever, but it is controllable: subscribe and you see it, with no queue-jumping.

## Deployment

```yaml
services:
  freshrss:
    image: freshrss/freshrss:latest
    ports:
      - "8080:80"
    volumes:
      - ./data:/var/www/FreshRSS/data
    environment:
      CRON_MIN: "*/30"
    restart: unless-stopped
```

## Pitfalls

- The Fever API path is `/api/fever.php`; a missing slash is a 404
- The reverse proxy must pass the `Authorization` header, or the phone keeps saying "wrong password"
- Delete a feed after 90 days of silence; a quiet feed costs more time than no feed

> A reader's value is not how many features it has, but whether you actually open it every day.

## Maintenance rhythm

| Cadence | Action |
| --- | --- |
| Weekly | Clear feeds with zero reads |
| Monthly | Export an OPML backup |
| Quarterly | Review the fetch failure list |
