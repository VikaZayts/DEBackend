const { User } = require("../models");
const ApiError = require("../utils/ApiError");
const { parsePositiveInt } = require("../utils/validators");

async function requireUser(req, res, next) {
  try {
    const rawHeader = req.header("x-user-id");
    if (!rawHeader) {
      throw new ApiError(401, "Требуется заголовок x-user-id");
    }
    const userId = parsePositiveInt(rawHeader);
    if (userId === null) {
      throw new ApiError(401, "Заголовок x-user-id должен быть целым положительным числом");
    }
    const user = await User.findByPk(userId);
    if (!user) {
      throw new ApiError(401, "Пользователь с таким x-user-id не найден");
    }
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      next(new ApiError(403, "Недостаточно прав для этой операции"));
      return;
    }
    next();
  };
}

module.exports = { requireUser, requireRole };