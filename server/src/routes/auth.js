const express = require("express");
const { User } = require("../models");
const ApiError = require("../utils/ApiError");

const router = express.Router();

router.post("/login", async (req, res, next) => {
  try {
    const login = typeof req.body?.login === "string" ? req.body.login.trim() : "";
    if (!login) {
      throw new ApiError(400, "Поле login обязательно");
    }
    const user = await User.findOne({ where: { login } });
    if (!user) {
      throw new ApiError(404, "Пользователь с таким логином не найден");
    }
    res.json({
      id: user.id,
      login: user.login,
      fullName: user.fullName,
      role: user.role,
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;