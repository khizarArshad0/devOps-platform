# Infrastructure Monitoring & Automated Deployment Platform

A hands-on DevOps portfolio project demonstrating containerized
application deployment, database integration, caching, monitoring,
reverse proxy configuration, automated backups, and CI/CD.

## Architecture

Client
  |
  v
Apache Reverse Proxy (Port 80)
  |
  v
Node.js Application (Docker)
  |
  +---- MySQL 8.4 (Persistent Data)
  |
  +---- Redis 7 (Caching)
  |
  +---- Prometheus Metrics
             |
             v
          Grafana

GitHub -> GitHub Actions CI
                |
                v
       Debian Deployment Checker
                |
                v
         Docker Deployment

## Technologies

- Debian Linux
- Docker and Docker Compose
- Node.js 24
- MySQL 8.4
- Redis 7
- Apache HTTP Server
- Prometheus
- Grafana
- Bash scripting
- Git and GitHub Actions
- systemd services and timers

## Application Endpoints

| Endpoint | Description |
|----------|-------------|
| / | Application welcome message |
| /health | Application process health and uptime |
| /api/servers | Server records from MySQL with Redis caching |
| /metrics | Prometheus application metrics |

The /health endpoint does not currently check database availability.

## Redis Caching

The application implements cache-aside caching.

- First request: MySQL query and Redis cache update
- Subsequent request: Cached Redis response
- Cache expiration: 30 seconds
- Redis unavailable: MySQL fallback

Responses include an X-Cache header:

- HIT: Served from Redis
- MISS: Queried MySQL
- BYPASS: Redis unavailable

## Local Deployment

Prerequisites:
- Docker Engine and Docker Compose
- Git
- Database secret files in the secrets directory

Create the password files before initial deployment:

    mkdir -p secrets
    chmod 700 secrets
    openssl rand -hex 24 > secrets/mysql_root_password.txt
    openssl rand -hex 24 > secrets/mysql_app_password.txt
    chmod 600 secrets/mysql_*_password.txt

The Node.js container requires read access to the application
password secret.

Build the application image:

    docker build -t devops-platform-app:latest \
      -f docker/Dockerfile ./app

Start the containers:

    docker compose up -d

Check container status:

    docker compose ps

The API is bound to localhost port 4001 on the Debian host.

## Monitoring

The Node.js application exposes Prometheus metrics at /metrics.

Prometheus scrapes the application every 15 seconds.

Grafana provides application monitoring dashboards.

Prometheus and Grafana currently run directly on the Debian VM,
so their host configurations are separate from this repository.

## Apache Reverse Proxy

Apache forwards requests for devops-platform.test
to http://127.0.0.1:4001.

The Apache virtual host is configured separately on Debian.

## Continuous Integration

GitHub Actions runs on pushes and pull requests to main.

The workflow:
1. Checks out the repository
2. Installs Node.js
3. Installs dependencies
4. Checks JavaScript syntax
5. Builds the Docker image

## Deployment Automation

Manual deployment:

    ./scripts/deploy.sh

The deployment script:
1. Pulls the latest code
2. Validates Docker Compose
3. Builds the application image
4. Recreates the application container
5. Checks application health

A systemd timer periodically checks GitHub for new commits
with successful CI runs.

Automatic deployment after a new push still requires
end-to-end verification.

## Database Backups

Run a manual backup:

    ./scripts/backup-mysql.sh

A systemd timer schedules daily MySQL backups.

Backups are saved in:

    /opt/devops-platform/backups/

Backups are excluded from Git.

Restore verification, off-VM backup storage, and retention
management remain future improvements.

## Current Limitations

- Graylog integration is blocked by MongoDB AVX availability
  inside the VirtualBox VM.
- Restrictive firewall hardening is not yet completed.
- Server status values are sample database records,
  not live server monitoring results.
- Deployment automation requires final end-to-end validation.
- This is a learning environment, not a production-hardened system.

## Author

Khizar Arshad

GitHub: https://github.com/khizarArshad0
