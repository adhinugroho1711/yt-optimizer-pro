# Docker Deployment Guide

## Quick Start

### 1. Build and Run with Docker Compose

```bash
# Build and start all services
docker-compose up -d --build

# View logs
docker-compose logs -f

# Stop services
docker-compose down

# Stop and remove volumes (WARNING: deletes database)
docker-compose down -v
```

### 2. Access the Application

- **Frontend**: <http://localhost:5173>
- **Backend API**: <http://localhost:3001>

## Configuration

### Environment Variables

Create a `.env` file in the root directory:

```env
# Backend
PORT=3001
NODE_ENV=production

# Frontend
VITE_API_URL=http://localhost:3001
```

### Port Customization

Edit `docker-compose.yml` to change ports:

```yaml
services:
  backend:
    ports:
      - "YOUR_PORT:3001"  # Change YOUR_PORT

  frontend:
    ports:
      - "YOUR_PORT:80"    # Change YOUR_PORT
```

## Production Deployment

### 1. Update API URL

For production, update the frontend environment variable in `docker-compose.yml`:

```yaml
frontend:
  environment:
    - VITE_API_URL=https://your-api-domain.com
```

### 2. Use HTTPS (Recommended)

Add a reverse proxy like Caddy or Traefik in front of the services.

Example with Caddy:

```yaml
services:
  caddy:
    image: caddy:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile
      - caddy_data:/data
      - caddy_config:/config
```

Caddyfile:

```
your-domain.com {
    reverse_proxy frontend:80
}

api.your-domain.com {
    reverse_proxy backend:3001
}
```

## Maintenance

### Backup Database

```bash
# Copy database from container
docker cp youtube-optimizer-backend:/app/database.sqlite ./backup.sqlite
```

### Restore Database

```bash
# Stop services
docker-compose down

# Replace database file
cp backup.sqlite database.sqlite

# Start services
docker-compose up -d
```

### View Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f frontend
```

### Update Application

```bash
# Pull latest changes
git pull

# Rebuild and restart
docker-compose up -d --build

# Clean up old images
docker image prune -f
```

## Troubleshooting

### Frontend can't connect to Backend

1. Check if backend is running: `docker-compose ps`
2. Verify network: `docker network inspect optimasi-youtube_youtube-optimizer-network`
3. Check backend logs: `docker-compose logs backend`

### Database errors

1. Ensure database file exists: `ls -la database.sqlite`
2. Check permissions
3. View backend logs for errors

### Build failures

1. Clear Docker cache: `docker-compose build --no-cache`
2. Remove old containers: `docker-compose down`
3. Remove old images: `docker image prune -a`

## Development vs Production

### Development (Current Setup)

- Hot reload enabled
- Source files mounted as volumes
- Debug logging

### Production (Recommended Changes)

1. Remove volume mounts for source code
2. Set `NODE_ENV=production`
3. Use production database (PostgreSQL/MySQL)
4. Enable HTTPS
5. Set up monitoring (Prometheus, Grafana)
6. Configure backups

## Resource Limits

Add resource limits to `docker-compose.yml`:

```yaml
services:
  backend:
    deploy:
      resources:
        limits:
          cpus: '1'
          memory: 512M
        reservations:
          cpus: '0.5'
          memory: 256M
```

## Security Best Practices

1. **Never commit** `.env` files
2. Use **secrets** for sensitive data in production
3. Run containers as **non-root** user
4. Keep images **up to date**
5. Use **HTTPS** in production
6. Implement **rate limiting**
7. Enable **firewall rules**

## Monitoring

### Health Checks

Backend includes a health check endpoint. View status:

```bash
docker inspect youtube-optimizer-backend | grep -A 5 Health
```

### Container Stats

```bash
docker stats
```

## Scaling

To scale backend (load balancing):

```bash
docker-compose up -d --scale backend=3
```

Note: Requires a load balancer (Nginx, Traefik, etc.)
