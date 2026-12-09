const { Op } = require("sequelize");
const { Order } = require("../models");

const DISCOUNT_PERCENT = 25;

// Прошлый календарный месяц относительно текущей даты: для января 2027
// конструктор Date сам вернёт декабрь 2026.
function getPreviousMonthRange(today = new Date()) {
  const start = new Date(today.getFullYear(), today.getMonth() - 1, 1, 0, 0, 0, 0);
  const end = new Date(today.getFullYear(), today.getMonth(), 1, 0, 0, 0, 0);
  return { start, end };
}

// Одним запросом получаем товары, по которым были неотменённые заказы в окне скидки.
async function findProductIdsWithRecentOrders(productIds, transaction) {
  if (productIds.length === 0) {
    return new Set();
  }
  const { start, end } = getPreviousMonthRange();
  const rows = await Order.findAll({
    attributes: ["productId"],
    where: {
      productId: { [Op.in]: productIds },
      status: { [Op.ne]: "cancelled" },
      createdAt: { [Op.gte]: start, [Op.lt]: end },
    },
    group: ["productId"],
    transaction,
  });
  return new Set(rows.map((row) => row.productId));
}

function buildProductView(product, hasRecentOrders) {
  const plain = typeof product.toJSON === "function" ? product.toJSON() : product;
  const discountPercent = hasRecentOrders ? 0 : DISCOUNT_PERCENT;
  const finalPrice = Math.round(Number(plain.price) * (1 - discountPercent / 100));
  return {
    ...plain,
    discountPercent,
    finalPrice,
    stockLabel: plain.stock > 5 ? "много" : "мало",
    isLowStock: plain.stock <= 3,
  };
}

module.exports = {
  DISCOUNT_PERCENT,
  getPreviousMonthRange,
  findProductIdsWithRecentOrders,
  buildProductView,
};