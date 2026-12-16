
const http = require('http');
const fs = require('fs');
const mysql = require('mysql2/promise');
const { createClient } = require('redis');

const promClient = require('prom-client');

promClient.collectDefaultMetrics();

const httpRequestsTotal = new promClient.Counter({
    name: 'devops_http_requests_total',
    help: 'Total HTTP requests',
    labelNames: ['method', 'route']
});


const PORT = process.env.PORT || 4000;
const HOST = process.env.HOST || '127.0.0.1';

// MySQL password
const dbPassword = process.env.MYSQL_PASSWORD_FILE
    ? fs.readFileSync(process.env.MYSQL_PASSWORD_FILE, 'utf8').trim()
    : process.env.MYSQL_PASSWORD;

// MySQL connection pool
const pool = mysql.createPool({
    host: process.env.MYSQL_HOST || 'mysql',
    user: process.env.MYSQL_USER || 'devops_user',
    password: dbPassword,
    database: process.env.MYSQL_DATABASE || 'devops_db',
    waitForConnections: true,
    connectionLimit: 5
});

// Redis connection
const redisClient = createClient({
    url: process.env.REDIS_URL || 'redis://redis:6379'
});

redisClient.on('error', (error) => {
    console.error('Redis error:', error.message);
});

redisClient.connect()
    .then(() => console.log('Redis connected'))
    .catch((error) => console.error('Redis connection failed:', error.message));

const CACHE_KEY = 'servers:all';
const CACHE_TTL = 30;

// HTTP server
const server = http.createServer(async (req, res) => {

    if (req.method === 'GET' && req.url === '/metrics') {
        res.setHeader('Content-Type', promClient.register.contentType);
        res.end(await promClient.register.metrics());
        return;
    }

    const route = ['/', '/health', '/api/servers'].includes(req.url)
        ? req.url : 'other';

    httpRequestsTotal.inc({ method: req.method, route });



    res.setHeader('Content-Type', 'application/json');

    if (req.url === '/') {
        res.end(JSON.stringify({
            message: 'Welcome to DevOps Platform'
        }));

    } else if (req.url === '/health') {
        res.end(JSON.stringify({
            status: 'healthy',
            uptime: process.uptime()
        }));

    } else if (req.method === 'GET' && req.url === '/api/servers') {
        try {
            let cacheAvailable = redisClient.isReady;

            // First check Redis
            if (cacheAvailable) {
                try {
                    const cached = await redisClient.get(CACHE_KEY);

                    if (cached !== null) {
                        res.setHeader('X-Cache', 'HIT');
                        res.end(cached);
                        return;
                    }
                } catch (error) {
                    console.error('Redis read failed:', error.message);
                    cacheAvailable = false;
                }
            }

            // If no cache, retrieve data from MySQL
            const [rows] = await pool.query(
                'SELECT id, hostname, ip_address, environment, status, created_at FROM servers ORDER BY id'
            );

            const result = JSON.stringify(rows);

            // Save the result in Redis for 30 seconds
            if (cacheAvailable) {
                try {
                    await redisClient.set(CACHE_KEY, result, {
                        EX: CACHE_TTL
                    });
                } catch (error) {
                    console.error('Redis write failed:', error.message);
                    cacheAvailable = false;
                }
            }

            res.setHeader('X-Cache', cacheAvailable ? 'MISS' : 'BYPASS');
            res.end(result);

        } catch (error) {
            console.error('MySQL query failed:', error.message);

            res.statusCode = 503;
            res.end(JSON.stringify({
                error: 'Database unavailable'
            }));
        }

    } else {
        res.statusCode = 404;
        res.end(JSON.stringify({
            error: 'Not Found'
        }));
    }
});

server.listen(PORT, HOST, () => {
    console.log(`Server running at http://${HOST}:${PORT}`);
});
