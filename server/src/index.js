const app = require("./app");
const { sequelize } = require("./models");

const PORT = Number(process.env.PORT || 5000);

async function start() {
  try {
    await sequelize.authenticate();
    console.log("PostgreSQL: соединение установлено");
    await sequelize.sync();
    app.listen(PORT, () => {
      console.log(`API запущен: http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Не удалось запустить сервер:", error.message);
    process.exit(1);
  }
}

start();