const { sequelize, Category, User, Product, Order } = require("./src/models");
const rawMockData = require("./src/data/mockData.json");

const ACTIVE_VARIANT = process.env.ACTIVE_VARIANT || "variantA";
const dataset = rawMockData[ACTIVE_VARIANT];

if (!dataset) {
  console.error(`Вариант "${ACTIVE_VARIANT}" не найден в mockData.json`);
  process.exit(1);
}

const TABLES = ["categories", "users", "products", "orders"];

function buildCategories() {
  return dataset.categories.map((category) => ({
    id: category.id,
    name: category.name,
  }));
}

function buildUsers() {
  return dataset.users.map((user) => ({
    id: user.id,
    login: user.login,
    fullName: user.full_name,
    role: user.role_code,
  }));
}

function buildProducts() {
  return dataset.products.map((product) => ({
    id: product.id,
    name: product.name,
    description: product.description,
    manufacturer: product.manufacturer_name,
    composition: product.composition,
    price: product.base_price,
    stock: product.variants.reduce((sum, variant) => sum + variant.quantity, 0),
    image: product.image && product.image.trim() ? product.image.trim() : null,
    sizeRange: product.variants.map((variant) => variant.size),
    categoryId: product.category_id,
  }));
}

// В модели сервера заказ — одна товарная позиция, поэтому состав заказов
// из mockData разворачивается в отдельные строки с сохранением даты.
function buildOrders() {
  const rows = [];
  let nextId = 1;
  for (const order of dataset.orders) {
    for (const item of order.items) {
      rows.push({
        id: nextId,
        userId: order.user_id,
        productId: item.product_id,
        quantity: item.quantity,
        totalPrice: item.unit_price * item.quantity,
        status: "completed",
        orderDate: order.order_date,
      });
      nextId += 1;
    }
  }
  return rows;
}

// Строки вставляются с явными id, поэтому последовательности SERIAL
// нужно сдвинуть, иначе следующий INSERT упадёт на дубликате ключа.
async function resetSequence(tableName, transaction) {
  await sequelize.query(
    `SELECT setval(pg_get_serial_sequence('${tableName}', 'id'), COALESCE(MAX(id), 1), (COUNT(*) > 0)) FROM ${tableName}`,
    { transaction }
  );
}

async function setOrderDate(orderId, orderDate, transaction) {
  await sequelize.query(
    'UPDATE orders SET "createdAt" = :createdAt WHERE id = :id',
    {
      replacements: { createdAt: new Date(`${orderDate}T12:00:00Z`), id: orderId },
      transaction,
    }
  );
}

async function seed() {
  const force = process.argv.includes("--force");
  if (force) {
    console.log("Внимание: --force пересоздаёт таблицы, текущие данные будут удалены");
  }

  await sequelize.authenticate();
  await sequelize.sync({ force });

  const categories = buildCategories();
  const users = buildUsers();
  const products = buildProducts();
  const orders = buildOrders();

  await sequelize.transaction(async (transaction) => {
    for (const row of categories) {
      await Category.findOrCreate({ where: { id: row.id }, defaults: row, transaction });
    }
    for (const row of users) {
      await User.findOrCreate({ where: { id: row.id }, defaults: row, transaction });
    }
    for (const row of products) {
      await Product.findOrCreate({ where: { id: row.id }, defaults: row, transaction });
    }
    for (const row of orders) {
      const { orderDate, ...values } = row;
      const [order, created] = await Order.findOrCreate({
        where: { id: row.id },
        defaults: values,
        transaction,
      });
      if (created) {
        await setOrderDate(order.id, orderDate, transaction);
      }
    }
    for (const tableName of TABLES) {
      await resetSequence(tableName, transaction);
    }
  });

  console.log(`Вариант: ${ACTIVE_VARIANT} (${dataset.companyName})`);
  console.log(`Категории: ${await Category.count()}`);
  console.log(`Пользователи: ${await User.count()}`);
  console.log(`Товары: ${await Product.count()}`);
  console.log(`Заказы: ${await Order.count()}`);
  console.log("Готово. Повторный запуск не дублирует данные.");
}

seed()
  .then(() => sequelize.close())
  .then(() => process.exit(0))
  .catch(async (error) => {
    console.error("Ошибка заполнения базы:", error.message);
    await sequelize.close();
    process.exit(1);
  });