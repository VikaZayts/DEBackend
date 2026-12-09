const express = require("express");
const { sequelize, Order, Product, User, Category } = require("../models");
const ApiError = require("../utils/ApiError");
const { parsePositiveInt } = require("../utils/validators");
const { requireUser, requireRole } = require("../middleware/auth");
const {
  findProductIdsWithRecentOrders,
  buildProductView,
} = require("../services/discount");

const router = express.Router();

const ORDER_STATUSES = ["new", "completed", "cancelled"];

const orderInclude = [
  {
    model: Product,
    as: "product",
    include: [{ model: Category, as: "category" }],
  },
  {
    model: User,
    as: "user",
    attributes: ["id", "login", "fullName", "role"],
  },
];

function loadOrderView(orderId) {
  return Order.findByPk(orderId, { include: orderInclude });
}

router.use(requireUser);

router.get("/", async (req, res, next) => {
  try {
    const where = {};
    if (req.user.role === "client") {
      where.userId = req.user.id;
    }
    const orders = await Order.findAll({
      where,
      include: orderInclude,
      order: [
        ["createdAt", "DESC"],
        ["id", "DESC"],
      ],
    });
    res.json(orders);
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const productId = parsePositiveInt(req.body?.productId);
    const quantity = parsePositiveInt(req.body?.quantity);

    if (productId === null) {
      throw new ApiError(400, "productId должен быть целым положительным числом");
    }
    if (quantity === null) {
      throw new ApiError(400, "quantity должен быть целым числом не меньше 1");
    }

    const result = await sequelize.transaction(async (transaction) => {
      // Блокировка строки товара защищает остаток от параллельных заказов.
      const product = await Product.findByPk(productId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!product) {
        throw new ApiError(400, "Товар не найден");
      }
      if (product.stock < quantity) {
        throw new ApiError(
          400,
          `Недостаточно остатка: доступно ${product.stock} шт., запрошено ${quantity}`
        );
      }

      const recentIds = await findProductIdsWithRecentOrders([product.id], transaction);
      const productView = buildProductView(product, recentIds.has(product.id));
      const totalPrice = productView.finalPrice * quantity;

      product.stock -= quantity;
      await product.save({ transaction });

      const order = await Order.create(
        {
          userId: req.user.id,
          productId: product.id,
          quantity,
          totalPrice,
          status: "new",
        },
        { transaction }
      );

      return {
        orderId: order.id,
        discountPercent: productView.discountPercent,
        unitPrice: productView.finalPrice,
        stockLeft: product.stock,
      };
    });

    const created = await loadOrderView(result.orderId);
    res.status(201).json({
      ...created.toJSON(),
      discountPercent: result.discountPercent,
      unitPrice: result.unitPrice,
      stockLeft: result.stockLeft,
    });
  } catch (error) {
    next(error);
  }
});

router.patch("/:id", async (req, res, next) => {
  try {
    const orderId = parsePositiveInt(req.params.id);
    if (orderId === null) {
      throw new ApiError(400, "Некорректный id заказа");
    }
    const nextStatus = req.body?.status;
    if (!ORDER_STATUSES.includes(nextStatus)) {
      throw new ApiError(
        400,
        `status должен быть одним из: ${ORDER_STATUSES.join(", ")}`
      );
    }

    const result = await sequelize.transaction(async (transaction) => {
      const order = await Order.findByPk(orderId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!order) {
        throw new ApiError(404, "Заказ не найден");
      }
      if (req.user.role === "client") {
        if (order.userId !== req.user.id) {
          throw new ApiError(403, "Клиент может изменять только свои заказы");
        }
        if (nextStatus !== "cancelled") {
          throw new ApiError(403, "Клиент может только отменить свой заказ");
        }
      }
      // Повторная отмена не должна второй раз прибавлять остаток.
      if (order.status === "cancelled") {
        throw new ApiError(400, "Заказ уже отменён, повторная отмена невозможна");
      }

      let returnedToStock = 0;
      if (nextStatus === "cancelled") {
        const product = await Product.findByPk(order.productId, {
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        if (product) {
          product.stock += order.quantity;
          await product.save({ transaction });
          returnedToStock = order.quantity;
        }
      }

      order.status = nextStatus;
      await order.save({ transaction });
      return { returnedToStock };
    });

    const updated = await loadOrderView(orderId);
    res.json({
      ...updated.toJSON(),
      returnedToStock: result.returnedToStock,
    });
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", requireRole("admin"), async (req, res, next) => {
  try {
    const orderId = parsePositiveInt(req.params.id);
    if (orderId === null) {
      throw new ApiError(400, "Некорректный id заказа");
    }

    const result = await sequelize.transaction(async (transaction) => {
      const order = await Order.findByPk(orderId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!order) {
        throw new ApiError(404, "Заказ не найден");
      }

      // Отменённый заказ уже вернул остаток — повторно не прибавляем.
      let returnedToStock = 0;
      if (order.status !== "cancelled") {
        const product = await Product.findByPk(order.productId, {
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        if (product) {
          product.stock += order.quantity;
          await product.save({ transaction });
          returnedToStock = order.quantity;
        }
      }

      await order.destroy({ transaction });
      return { returnedToStock };
    });

    res.json({
      message: `Заказ №${orderId} удалён`,
      returnedToStock: result.returnedToStock,
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;