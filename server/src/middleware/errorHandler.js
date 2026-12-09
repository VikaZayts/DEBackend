const ApiError = require("../utils/ApiError");

function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Маршрут ${req.method} ${req.originalUrl} не найден`,
  });
}

function errorHandler(error, req, res, next) {
  if (error instanceof ApiError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  if (
    error.name === "SequelizeValidationError" ||
    error.name === "SequelizeUniqueConstraintError"
  ) {
    res.status(400).json({
      error: error.errors.map((item) => item.message).join("; "),
    });
    return;
  }
  if (error.type === "entity.parse.failed") {
    res.status(400).json({ error: "Некорректный JSON в теле запроса" });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "Внутренняя ошибка сервера" });
}

module.exports = { notFoundHandler, errorHandler };