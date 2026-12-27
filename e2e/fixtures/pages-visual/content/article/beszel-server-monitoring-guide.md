---
title: "Beszel: lightweight server monitoring in 5 minutes, without Prometheus config hell"
description: "Beszel is an MIT-licensed lightweight server monitoring platform. Two components come up in five minutes, and each host uses under 10MB of memory. A hands-on guide covering quick deployment, option comparison, key settings, reverse proxy, alerting, and common pitfalls."
summary: "From Prometheus config hell to Beszel in five minutes: selection criteria and a full deployment walkthrough, covering Docker Compose, binary and systemd options, reverse proxy settings, alerting policy and troubleshooting."
pubDate: 2026-05-22
upDate: 2026-05-22
tags:
  - Beszel
  - Server monitoring
  - Lightweight ops
  - Docker
  - Self-hosting
  - Operations
features: [mermaid]
waline: true
draft: false
---

## Preface: why another monitoring tool

Server monitoring is the kind of thing you never think about until it is too late.

In my case the VPS fleet grew from 3 to 8 machines, plus a NUC running HomeLab (previously a Hackintosh box). One day a VM running scheduled jobs OOM'd and went unnoticed for three days because nothing was monitoring it. So I started taking monitoring seriously.

A search mostly turns up Prometheus + Grafana. After actually trying it, the pain is real (not just laziness):

- **Too many components**: Prometheus, Grafana, node_exporter, cAdvisor... the config files alone can eat an evening
- **Heavy footprint**: Prometheus is 200-400MB per process and Grafana another 100-200MB, which is rough on a 1C1G VPS
- **Steep learning curve**: PromQL is powerful, but writing `rate(node_cpu_seconds_total[5m])` just to see CPU usage is discouraging

Prometheus is not bad. It is an industrial-grade option for 100+ node clusters. But my needs are simple: **know whether each machine is alive, whether CPU/memory/disk look abnormal, and whether Docker containers are down**.

That is how I found Beszel (GitHub is a great place).

It has **22k stars** on GitHub, is MIT-licensed, written in Go, at v0.18.7 with 142 contributors. What drew me in is the philosophy: **two components, live in five minutes, under 10MB of memory per monitored host**. Someone on Reddit called it "the most elegant self-hosted monitoring tool I've used" - after using it, I agree.

This article is not a translation of the official docs; it is a field summary after a month of running it from scratch.

## What Beszel is and does

### Architecture: just two components

Beszel uses a classic Hub-Agent architecture:

```mermaid
graph LR
    A[Monitored host 1] -->|Agent| B[Hub]
    C[Monitored host 2] -->|Agent| B
    D[Monitored host 3] -->|Agent| B
    B --> E[Web UI dashboard]
```

- **Hub**: a PocketBase-based web app providing the dashboard, user management, and alert configuration. Default port 8090
- **Agent**: runs on each monitored host, collects metrics, and ships them to the Hub. Default port 45876

Two components, no Redis, no time-series database, no extra exporters. Compared with the Prometheus ecosystem, that is a relief.

### What it monitors

| Metric | Details |
|---------|---------|
| CPU | Host + each Docker/Podman container |
| Memory | Host + containers (including swap, ZFS ARC) |
| Disk | Usage + I/O, multi-partition |
| Network | Host + container bandwidth |
| Docker containers | Per-container CPU / memory / network history |
| GPU | Nvidia / AMD / Intel (experimental NVML support) |
| Temperature | Host sensors (CPU, NVMe, etc.) |
| Battery | Host battery level (laptop / UPS) |
| Load | Load Average |
| S.M.A.R.T. | Disk health (including eMMC wear) |

That covers 90% of what individual developers and small teams need.

### How it compares

| Dimension | Prometheus + Grafana | Netdata | Beszel |
|------|---------------------|---------|--------|
| Components | 4+ | 1 | 2 |
| Memory | 500MB+ | 200-500MB | <128MB (Hub) + <10MB (Agent) |
| Setup time | 2-8 hours | 10 minutes | 5 minutes |
| Docker monitoring | Needs cAdvisor | Built in | Built in |
| Custom metrics | Unlimited (PromQL) | Rich | Fixed metric set |
| Dashboard customization | Fully open | Highly customizable | Fixed layout |
| Scale | 100+ nodes | Medium | 10-100 nodes |
| License | Apache 2.0 | GPL v3 | MIT |

:::tip[One-line recommendation]
If you need custom metrics, PromQL queries, or multi-source dashboards, pick Prometheus + Grafana. If you just want to know whether servers are alive, resources are tight, and containers are up, Beszel is the better fit.
:::

### Where it fits and where it does not

**Good fit**:
- Individual developers / small teams with 10-100 servers
- HomeLab users
- Container monitoring in Docker/Podman environments
- Resource-constrained environments (even a 1C1G VPS works)
- Cases that value fast setup and zero learning cost

**Poor fit**:
- Large clusters of 100+ nodes
- Cases needing custom metrics and complex queries
- Enterprise permission management and audit requirements
- Deep integration with an existing Prometheus ecosystem

## Quick start: running in 5 minutes

The fastest path is Docker Compose.

:::note[Prerequisites]
This article assumes Docker is installed on the server. If not, search for your distribution's Docker install guide first; steps differ and are not repeated here.
:::

### Step 1: deploy the Hub

```bash
mkdir -p ~/beszel/hub && cd ~/beszel/hub

cat > docker-compose.yml << 'COMPOSE_EOF'
services:
  beszel:
    image: henrygd/beszel:latest
    container_name: beszel
    restart: unless-stopped
    environment:
      APP_URL: http://localhost:8090  # change to your real access URL
    ports:
      - "8090:8090"
    volumes:
      - ./beszel_data:/beszel_data
COMPOSE_EOF

docker compose up -d
```

After 30 seconds, open `http://YOUR_IP:8090`; seeing the signup page means it worked.

### Step 2: create an admin and add an Agent

1. Open the Web UI and create an admin account with email + password
2. Click **"Add System"** and choose the Docker install method
3. Copy the generated `docker-compose.yml` (it already includes `KEY` and `TOKEN`)

### Step 3: start the Agent on the monitored host

```bash
mkdir -p ~/beszel/agent && cd ~/beszel/agent

# Paste the docker-compose.yml copied from the Web UI
# It looks roughly like this:
cat > docker-compose.yml << 'COMPOSE_EOF'
services:
  beszel-agent:
    image: henrygd/beszel-agent:latest
    container_name: beszel-agent
    restart: unless-stopped
    network_mode: host
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro
    environment:
      LISTEN: 45876
      KEY: "ssh-ed25519 AAAA..."
      HUB_URL: "http://YOUR_HUB_IP:8090"
      TOKEN: "token_value"
COMPOSE_EOF

docker compose up -d
```

Back in the Web UI, a green dot should appear on the Dashboard. Monitoring is live.

:::tip[Key details]
- `network_mode: host` is required, otherwise the Agent cannot read host network statistics
- `/var/run/docker.sock` is mounted read-only so the Agent can read container metrics
- Agent images come in standard, Nvidia (`beszel-agent-nvidia`), and Intel (`beszel-agent-intel`) variants; pick the matching one for your GPU
:::

## Deployment options

Docker Compose above is fastest, but different scenarios call for different choices:

| Scenario | Recommendation | Reason |
|------|---------|------|
| Quick trial / testing | Docker Compose | Live in 5 minutes |
| Production | Docker Compose (separate Hub and Agent) | Easy to maintain and upgrade |
| No Docker | Binary + systemd | Zero dependencies, minimal resources |
| Very limited resources | Binary install | Agent runs in 32MB |

### Binary install

```bash
# Hub
curl -sL https://get.beszel.dev/hub -o /tmp/install-hub.sh
chmod +x /tmp/install-hub.sh
sudo /tmp/install-hub.sh -p 8090 -c "http://your-domain.com"

# Agent
curl -sL https://get.beszel.dev -o /tmp/install-agent.sh
chmod +x /tmp/install-agent.sh
sudo /tmp/install-agent.sh  # prompts for KEY / TOKEN / HUB_URL
```

### systemd for the Hub (recommended in production)

```bash
sudo tee /etc/systemd/system/beszel.service << 'UNIT_EOF'
[Unit]
Description=Beszel Hub
After=network.target

[Service]
Type=simple
Restart=always
RestartSec=3
WorkingDirectory=/opt/beszel
ExecStart=/opt/beszel/beszel serve --http "0.0.0.0:8090"
Environment="APP_URL=http://your-domain.com:8090"

[Install]
WantedBy=multi-user.target
UNIT_EOF

sudo systemctl daemon-reload
sudo systemctl enable --now beszel.service
```

### Agent transport modes

Beszel supports two transports:

- **SSH mode**: the Hub connects to the Agent. Good when the Agent is behind NAT and the Hub can reach it. The Agent listens on 45876
- **WebSocket mode**: the Agent connects to the Hub. Good when the Agent can reach the Hub. Simpler, and no inbound port needed on the Agent

Docker Compose defaults to WebSocket mode: the Agent dials the Hub via `HUB_URL` and does not need port 45876. If the Hub has a public IP and Agents sit on a private network, this is the least effort.

## Key settings and pitfalls

### Environment variables cheat sheet

**Hub side**:

| Variable | Purpose | Production advice |
|------|------|---------|
| `APP_URL` | Hub access URL | **Required**; a wrong value breaks links and OAuth callbacks |
| `DISABLE_PASSWORD_AUTH` | Disable password login | Set to `true` after enabling OAuth |
| `MFA_OTP` | Two-factor auth | Recommended in production |
| `SHARE_ALL_SYSTEMS` | Share systems across users | Usually keep `false` |

**Agent side**:

| Variable | Purpose |
|------|------|
| `KEY` | SSH public key, from the Hub Web UI |
| `TOKEN` | Registration token, from the Hub Web UI |
| `HUB_URL` | Full Hub URL (scheme and port included) |
| `LISTEN` | SSH listen port, default 45876 |
| `NETWORK` | `tcp` / `tcp4` / `tcp6` / `unix` |

:::warning[Do not commit KEY and TOKEN inside compose files]
Use the `KEY_FILE` and `TOKEN_FILE` variables to reference external files, together with Docker Secrets or file permissions (`chmod 600`).
:::

### Disk monitoring

By default the Agent may not monitor the partitions you care about:

```bash
# Check device names first
lsblk
df -h

# Specify them in the Agent environment
EXTRA_FILESYSTEMS: "sdb,sdc,nvme0n1"
```

### Network interface filtering

If the machine has Docker bridges (`docker0`, `br-xxx`), bandwidth stats include internal traffic. Filtering is recommended:

```bash
# Allowlist: monitor physical NICs only
NICS: "eth0,eth1"

# Blocklist: exclude virtual interfaces
NICS: "-docker*,lo,veth*"
```

### Temperature sensor settings

```bash
# Primary sensor shown on the dashboard
PRIMARY_SENSOR: "coretemp"

# Allowlist: only CPU temperature
SENSORS: "coretemp*"

# Blocklist: exclude certain sensors
SENSORS: "-k10temp*"
```

### Reverse proxy + HTTPS

With a domain, put Nginx in front and terminate HTTPS.

:::note[Prerequisites]
Installing Nginx and issuing an SSL certificate (certbot + Let's Encrypt recommended) are out of scope; follow a tutorial first, then come back.
:::

```nginx
server {
    listen 443 ssl http2;
    server_name monitor.your-domain.com;

    ssl_certificate     /etc/ssl/certs/monitor.pem;
    ssl_certificate_key /etc/ssl/private/monitor.key;

    location / {
        proxy_pass http://127.0.0.1:8090;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # WebSocket support: these four lines are the key
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

:::warning[Two reverse proxy pitfalls]
1. **WebSocket**: real-time dashboard data goes over WebSocket, so the proxy must pass `Upgrade` and `Connection` headers or charts will not refresh
2. **APP_URL**: after HTTPS termination, the Hub's `APP_URL` must be `https://monitor.your-domain.com`, or OAuth callbacks break
3. **Gzip**: if the proxy enables gzip, disable it for `text/event-stream`, or SSE connections may misbehave
:::

### OAuth login

Beszel supports OAuth2 providers such as GitHub, Google, and GitLab.
Configure under Settings -> Authentication.

Suggested order:
1. Keep password login while configuring OAuth
2. Test OAuth login in a new tab until it works
3. Then set `DISABLE_PASSWORD_AUTH: "true"` to turn password login off

### Managing secrets safely

```bash
# Option 1: FILE environment variables (recommended)
echo "ssh-ed25519 AAAA..." > /etc/beszel/key.pem
chmod 600 /etc/beszel/key.pem

# Reference them in docker-compose.yml
environment:
  KEY_FILE: /etc/beszel/key.pem
  TOKEN_FILE: /etc/beszel/token.txt
volumes:
  - /etc/beszel/key.pem:/etc/beszel/key.pem:ro
  - /etc/beszel/token.txt:/etc/beszel/token.txt:ro
```

```bash
# Option 2: Docker Secrets (Swarm)
docker secret create beszel_key ./key.pem
docker secret create beszel_token ./token.txt
```

## Alerting and operations: monitoring the monitor

### Alerting policy

Beszel ships built-in alerting with thresholds for:

- CPU usage
- Memory usage
- Disk usage
- Network bandwidth
- Temperature
- Load
- System status (online/offline)

A tiered policy works well:

| Level | Description | Example |
|------|------|------|
| P0 Critical | Service down, data loss | System offline, disk 95%+ |
| P1 Important | Abnormal metric, handle soon | Memory 90%+, sustained CPU 95%+ |
| P2 Warning | Resource warning, degraded performance | Disk 80%+, sustained high load |

:::tip[Alert fatigue is the biggest enemy of monitoring]
Do not repeat the same alert within 5 minutes. Not every CPU spike deserves a midnight wake-up call; trends and persistence are what matter.
:::

### Daily health check

Add this script to cron and run it once a day. If cron is unfamiliar, look up a Linux crontab tutorial first:

```bash
#!/bin/bash
# Daily Beszel health check
set -e

echo "=== Beszel health check $(date) ==="

# 1. Hub status
if curl -sf http://localhost:8090/api/health > /dev/null; then
    echo "OK: Hub healthy"
else
    echo "FAIL: Hub unhealthy"
fi

# 2. Data directory size
echo "Data directory usage:"
du -sh ~/beszel/hub/beszel_data

# 3. Recent error logs
echo "Recent errors (if any):"
docker compose -f ~/beszel/hub/docker-compose.yml logs --tail 100 2>&1 | grep -i error | tail -5 || echo "  no errors"
```

### Backups

Beszel stores data in SQLite, so a backup is just a copy of the data directory:

```bash
# Manual backup
tar -czf beszel_backup_$(date +%Y%m%d).tar.gz \
  ~/beszel/hub/beszel_data \
  ~/beszel/hub/docker-compose.yml

# crontab backup (2am daily, keep 7 days)
0 2 * * * tar -czf /backup/beszel_$(date +\%Y\%m\%d).tar.gz /opt/beszel/beszel_data
0 3 * * * find /backup -name "beszel_*.tar.gz" -mtime +7 -delete
```

Beszel v0.18 also supports automatic backups to S3-compatible storage, configurable in the Web UI.

:::note[Capacity planning]
Each Agent produces roughly 10-50MB per day depending on the number of metrics. The formula:
`agents x 50MB x retention days x 1.2 (overhead)`
10 machines for 30 days is about 18GB, which SQLite handles fine.
:::

### Upgrades

```bash
cd ~/beszel/hub

# 1. Backup
cp docker-compose.yml docker-compose.yml.bak
tar -czf beszel_data_backup.tar.gz beszel_data/

# 2. Pull the new image and recreate
docker compose pull
docker compose up -d

# 3. Verify
curl -sf http://localhost:8090/api/health
docker compose logs --tail 20

# 4. Clean up old images
docker image prune -f
```

### Rollback

```bash
# 1. Stop the service
docker compose down

# 2. Restore the compose file
cp docker-compose.yml.bak docker-compose.yml

# 3. Or pin an older image
# Edit the compose file: image: henrygd/beszel:0.17.3

# 4. Start again
docker compose up -d

# 5. If data is also damaged
rm -rf beszel_data
tar -xzf beszel_data_backup.tar.gz
docker compose up -d
```

:::tip[Upgrade advice]
- Patch releases (0.18.x -> 0.18.y): usually safe, API compatible
- Major releases: read the release notes first; breaking changes are possible. Run in staging for 24 hours
- Keep Agent and Hub on the same major version; minor versions may differ
:::

## FAQ

**Q: Agent cannot connect to the Hub, how to debug?**

Check in order:
1. Network: from the Agent host, does `curl http://HUB_IP:8090/api/health` work?
2. Firewall: is port 8090 open?
3. Configuration: are `KEY`, `TOKEN`, and `HUB_URL` all correct? (`HUB_URL` needs a scheme)
4. Clock sync: large clock skew between Agent and Hub breaks auth; run `ntpdate pool.ntp.org`

**Q: The status dot is green but data does not update?**

- Is the Agent process alive? `docker ps | grep beszel-agent`
- Is the disk full? Check the Agent data directory with `df -h`
- Are Docker socket permissions right? `ls -la /var/run/docker.sock`
- Try restarting the Agent: `docker restart beszel-agent`

**Q: Charts are blank / do not refresh behind a reverse proxy?**

Nine times out of ten WebSocket is not proxied correctly. Confirm these four lines in nginx:

```nginx
proxy_http_version 1.1;
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection "upgrade";
```

Also confirm gzip is not enabled for `text/event-stream`. Check WS status in the browser DevTools Network tab.

**Q: Can SQLite keep up? Do I need another database?**

For Beszel's target scale (10-100 machines), SQLite is plenty. PocketBase optimizes SQLite heavily (WAL mode, sensible indexes). If worried, keep regular backups. Beszel does not support swapping database backends, and does not need to.

**Q: Can it monitor non-Docker processes?**

Beszel monitors **host-level** metrics (CPU, memory, disk, etc.) regardless of Docker or host processes. Per-container stats are an extra feature. You can exclude containers with `EXCLUDE_CONTAINERS` and add extra disks with `EXTRA_FILESYSTEMS`.

**Q: What if the monitoring hub itself goes down?**

A classic problem: who monitors the monitor?
- Deploy a second Beszel instance on another machine to watch the first
- Or use something lighter: uptime monitoring (Uptime Kuma) plus a health check script
- At minimum, set a "monitor offline" alert so you hear about a Hub outage

## Summary: simplicity is the elegance

After a month with Beszel, my main impression is: **it does not feel like doing monitoring, it feels like having monitoring**.

No PromQL, no Grafana dashboard JSON, no wrestling with scrape intervals and retention policies. Open the dashboard and the state of every server is obvious: green means relax, red means investigate. Once alerts are configured, you barely touch it; it tells you when something is wrong.

It is not a silver bullet. If you need custom metrics, cross-source queries, or complex aggregation pipelines, Prometheus + Grafana remains the right answer. But for individual developers, small teams, and HomeLab users, Beszel's "good enough" philosophy is exactly its value.

GitHub: [henrygd/beszel](https://github.com/henrygd/beszel)  
Docs: [beszel.dev](https://beszel.dev/)  
License: MIT  

:::tip[Small plug]
If you run a 1C1G VPS where Prometheus is too heavy but you still need monitoring, try Beszel. Five minutes, and you will thank me.
:::
