
    const { Pool } = require("pg");
    const dotenv = require("dotenv");
    const path = require("path");

    // Explicitly load backend environment file
    dotenv.config({
        path: path.resolve(__dirname, "../.env")
    });

    console.log("SentinelX database configuration:", {
        host: process.env.DB_HOST,
        port: process.env.DB_PORT,
        database: process.env.DB_NAME,
        user: process.env.DB_USER,
        passwordLoaded: Boolean(process.env.DB_PASSWORD)
    });

    const pool = new Pool({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT),
        database: process.env.DB_NAME,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD
    });

    module.exports = pool;
