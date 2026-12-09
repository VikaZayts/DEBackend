const path = require("path");
const { Sequelize } = require("sequelize");

// Путь к .env задан явно, чтобы скрипты работали из любой рабочей директории.
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env") });

const requiredVariables = ["DB_NAME", "DB_USER", "DB_HOST"];
const missingVariables = requiredVariables.filter((key) => !process.env[key]);

if (missingVariables.length > 0) {
  throw new Error(
    `Не заданы переменные окружения: ${missingVariables.join(", ")}. ` +
      "Скопируйте .env.example в .env и заполните значения."
  );
}

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD || "",
  {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    dialect: "postgres",
    logging: process.env.DB_LOGGING === "true" ? console.log : false,
  }
);

module.exports = sequelize;