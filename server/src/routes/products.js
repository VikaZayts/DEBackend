const express = require("express");
const { Op } = require("sequelize");
const { Product, Category } = require("../models");
const ApiError = require("../utils/ApiError");
const { parsePositiveInt } = require("../utils/validators");
const {
  findProductIdsWithRecentOrders,
  buildProductView,
} = require("../services/discount");

const router = express.Router();

const productInclude = [{ model: Category, as: "category" }];

router.get("/", async (req, res, next) => {
  try {
    const { search, categoryId, sort } = req.query;
    const where = {};

    if (categoryId !== undefined && categoryId !== "") {
      const parsedCategoryId = parsePositiveInt(categoryId);
      if (parsedCategoryId === null) {
        throw new ApiError(400, "categoryId должен быть целым положительным числом");
      }
      where.categoryId = parsedCategoryId;
    }

    if (typeof search === "string" && search.trim()) {
      const pattern = `%${search.trim()}%`;
      where[Op.or] = [
        { name: { [Op.iLike]: pattern } },
        { description: { [Op.iLike]: pattern } },
      ];
    }

    // Поиск, фильтр и сортировка применяются к одному запросу и работают совместно.
    const order = [];
    if (sort === "price_asc") {
      order.push(["price", "ASC"]);
    }
    if (sort === "price_desc") {
      order.push(["price", "DESC"]);
    }
    order.push(["id", "ASC"]);

    const products = await Product.findAll({
      where,
      include: productInclude,
      order,
    });

    const recentIds = await findProductIdsWithRecentOrders(
      products.map((product) => product.id)
    );
    res.json(
      products.map((product) => buildProductView(product, recentIds.has(product.id)))
    );
  } catch (error) {
    next(error);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const productId = parsePositiveInt(req.params.id);
    if (productId === null) {
      throw new ApiError(400, "Некорректный id товара");
    }
    const product = await Product.findByPk(productId, { include: productInclude });
    if (!product) {
      throw new ApiError(404, "Товар не найден");
    }
    const recentIds = await findProductIdsWithRecentOrders([product.id]);
    res.json(buildProductView(product, recentIds.has(product.id)));
  } catch (error) {
    next(error);
  }
});

module.exports = router;