// tests/helpers/db.js
const request = require('supertest');
const app = require('../../app');
const {
  sequelize, User, Category, Product, Order, OrderItem,
} = require('../../models');

const api = () => request(app);

async function cleanDb() {
  await OrderItem.destroy({ where: {}, truncate: true, cascade: true, restartIdentity: true });
  await Order.destroy({ where: {}, truncate: true, cascade: true, restartIdentity: true });
  await Product.destroy({ where: {}, truncate: true, cascade: true, restartIdentity: true });
  await Category.destroy({ where: {}, truncate: true, cascade: true, restartIdentity: true });
  await User.destroy({ where: {}, truncate: true, cascade: true, restartIdentity: true });
}

beforeAll(async () => {
  await sequelize.sync({ force: true });
});

afterEach(async () => {
  await cleanDb();
});

afterAll(async () => {
  await sequelize.close();
});

module.exports = {
  app, api, cleanDb, User, Category, Product, Order, OrderItem,
};// tests/users.api.test.js
const {
  api, cleanDb, User, Category, Product, Order, OrderItem,
} = require('./helpers/db');

describe('Users API', () => {
  test('POST /api/users по умолчанию присваивает роль customer', async () => {
    const res = await api()
      .post('/api/users')
      .send({ name: 'Иван', email: 'ivan@example.com', password: 'secret123' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.role).toBe('customer');

    const dbUser = await User.findByPk(res.body.data.id);
    expect(dbUser.role).toBe('customer');
  });

  test('POST /api/users сохраняет явно заданную роль admin', async () => {
    const res = await api()
      .post('/api/users')
      .send({ name: 'Админ', email: 'admin@example.com', password: 'secret123', role: 'admin' });

    expect(res.status).toBe(201);
    expect(res.body.data.role).toBe('admin');

    const dbUser = await User.findByPk(res.body.data.id);
    expect(dbUser.role).toBe('admin');
  });

  test('GET /api/users/:id возвращает пользователя с заказами и позициями', async () => {
    const user = await User.create({
      name: 'Пётр', email: 'petr@example.com', password: 'secret123', role: 'customer',
    });
    const category = await Category.create({ name: 'Книги', slug: 'books' });
    const product = await Product.create({
      name: 'Книга', sku: 'SKU-1', price: 500, stock: 10, categoryId: category.id,
    });
    const order = await Order.create({
      userId: user.id, status: 'pending', totalAmount: 1000,
    });
    await OrderItem.create({
      orderId: order.id, productId: product.id, quantity: 2, price: 500,
    });

    const res = await api().get(`/api/users/${user.id}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.orders)).toBe(true);
    expect(res.body.data.orders.length).toBe(1);
    expect(Array.isArray(res.body.data.orders[0].items)).toBe(true);
    expect(res.body.data.orders[0].items.length).toBe(1);
    expect(res.body.data.orders[0].items[0].productId).toBe(product.id);
  });

  test('GET /api/users/:id возвращает 404 для несуществующего id', async () => {
    const res = await api().get('/api/users/99999');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test('DELETE /api/users/:id возвращает 204 и реально удаляет запись', async () => {
    const user = await User.create({
      name: 'Удаляемый', email: 'del@example.com', password: 'secret123', role: 'customer',
    });

    const res = await api().delete(`/api/users/${user.id}`);

    expect(res.status).toBe(204);
    const found = await User.findByPk(user.id);
    expect(found).toBeNull();
  });
});// tests/categories.api.test.js
const {
  api, Category, Product,
} = require('./helpers/db');

describe('Categories API', () => {
  test('POST /api/categories создаёт категорию и возвращает 201 с data', async () => {
    const res = await api()
      .post('/api/categories')
      .send({ name: 'Электроника', slug: 'electronics' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBeDefined();
    expect(res.body.data.slug).toBe('electronics');

    const dbCat = await Category.findByPk(res.body.data.id);
    expect(dbCat).not.toBeNull();
  });

  test('POST /api/categories возвращает 409 при дубликате slug с другим именем', async () => {
    await Category.create({ name: 'Книги', slug: 'books' });

    const res = await api()
      .post('/api/categories')
      .send({ name: 'Другое имя', slug: 'books' });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  test('DELETE /api/categories/:id возвращает 404 для несуществующего id', async () => {
    const res = await api().delete('/api/categories/99999');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test('DELETE /api/categories/:id возвращает 409, если в категории есть товары (RESTRICT)', async () => {
    const category = await Category.create({ name: 'Мебель', slug: 'furniture' });
    await Product.create({
      name: 'Стол', sku: 'SKU-T1', price: 1000, stock: 5, categoryId: category.id,
    });

    const res = await api().delete(`/api/categories/${category.id}`);

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.message.toLowerCase()).toMatch(/продукт|product/);

    const stillThere = await Category.findByPk(category.id);
    expect(stillThere).not.toBeNull();
  });
});// tests/products.api.test.js
const {
  api, Category, Product,
} = require('./helpers/db');

describe('Products API', () => {
  test('GET /api/products?active=false возвращает только неактивные товары', async () => {
    const category = await Category.create({ name: 'Кат', slug: 'cat-active' });
    await Product.create({
      name: 'Активный', sku: 'SKU-A', price: 100, stock: 5, active: true, categoryId: category.id,
    });
    await Product.create({
      name: 'Скрытый', sku: 'SKU-B', price: 200, stock: 3, active: false, categoryId: category.id,
    });

    const res = await api().get('/api/products?active=false');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].name).toBe('Скрытый');
    expect(res.body.data[0].active).toBe(false);
  });

  test('GET /api/products?category=slug возвращает только товары указанной категории', async () => {
    const catBooks = await Category.create({ name: 'Книги', slug: 'books' });
    const catToys = await Category.create({ name: 'Игрушки', slug: 'toys' });

    await Product.create({ name: 'Книга 1', sku: 'SKU-K1', price: 100, stock: 5, categoryId: catBooks.id });
    await Product.create({ name: 'Книга 2', sku: 'SKU-K2', price: 200, stock: 5, categoryId: catBooks.id });
    await Product.create({ name: 'Мяч', sku: 'SKU-M1', price: 300, stock: 5, categoryId: catToys.id });

    const res = await api().get('/api/products?category=books');

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(2);
    res.body.data.forEach((p) => {
      expect(p.category).toBeDefined();
      expect(p.category.slug).toBe('books');
    });
  });

  test('GET /api/products/:id возвращает товар с вложенной категорией', async () => {
    const category = await Category.create({ name: 'Спорт', slug: 'sport' });
    const product = await Product.create({
      name: 'Мяч', sku: 'SKU-S1', price: 500, stock: 7, categoryId: category.id,
    });

    const res = await api().get(`/api/products/${product.id}`);

    expect(res.status).toBe(200);
    expect(res.body.data.category).toBeDefined();
    expect(res.body.data.category.name).toBe('Спорт');
  });

  test('GET /api/products/:id возвращает 404 для несуществующего id', async () => {
    const res = await api().get('/api/products/99999');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test('POST /api/products возвращает 409 при дубликате SKU', async () => {
    const category = await Category.create({ name: 'Кат', slug: 'cat-sku' });

    const first = await api().post('/api/products').send({
      name: 'Товар 1', sku: 'SKU-DUP', price: 100, stock: 5, categoryId: category.id,
    });
    expect(first.status).toBe(201);

    const second = await api().post('/api/products').send({
      name: 'Товар 2', sku: 'SKU-DUP', price: 200, stock: 1, categoryId: category.id,
    });
    expect(second.status).toBe(409);
    expect(second.body.success).toBe(false);

    const count = await Product.count({ where: { sku: 'SKU-DUP' } });
    expect(count).toBe(1);
  });
});// tests/orders.api.test.js
const {
  api, User, Category, Product, Order, OrderItem,
} = require('./helpers/db');

describe('Orders API', () => {
  test('POST /api/orders создаёт заказ, уменьшает stock и считает totalAmount', async () => {
    const user = await User.create({
      name: 'Покупатель', email: 'buyer@example.com', password: 'secret123', role: 'customer',
    });
    const category = await Category.create({ name: 'Кат', slug: 'cat-order' });
    const product = await Product.create({
      name: 'Товар', sku: 'SKU-O1', price: 250, stock: 10, categoryId: category.id,
    });

    const res = await api()
      .post('/api/orders')
      .send({ userId: user.id, items: [{ productId: product.id, quantity: 3 }] });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('pending');
    expect(res.body.data.totalAmount).toBe(750);
    expect(res.body.data.items.length).toBe(1);
    expect(res.body.data.items[0].quantity).toBe(3);

    const updated = await Product.findByPk(product.id);
    expect(updated.stock).toBe(7);
  });

  test('POST /api/orders с несуществующим userId возвращает 400 и не создаёт заказ', async () => {
    const category = await Category.create({ name: 'Кат', slug: 'cat-u' });
    const product = await Product.create({
      name: 'Товар', sku: 'SKU-U1', price: 100, stock: 5, categoryId: category.id,
    });

    const res = await api()
      .post('/api/orders')
      .send({ userId: 99999, items: [{ productId: product.id, quantity: 1 }] });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(await Order.count()).toBe(0);
    expect(await OrderItem.count()).toBe(0);
  });

  test('POST /api/orders с несуществующим productId возвращает 400 (транзакция откатывается)', async () => {
    const user = await User.create({
      name: 'Покупатель', email: 'buyer2@example.com', password: 'secret123', role: 'customer',
    });
    const category = await Category.create({ name: 'Кат', slug: 'cat-p' });
    const validProduct = await Product.create({
      name: 'Валидный', sku: 'SKU-V1', price: 100, stock: 5, categoryId: category.id,
    });

    const res = await api()
      .post('/api/orders')
      .send({
        userId: user.id,
        items: [
          { productId: validProduct.id, quantity: 2 },
          { productId: 99999, quantity: 1 },
        ],
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(await Order.count()).toBe(0);
    expect(await OrderItem.count()).toBe(0);

    const productAfter = await Product.findByPk(validProduct.id);
    expect(productAfter.stock).toBe(5);
  });

  test('GET /api/orders/:id возвращает заказ с пользователем, позициями и товарами', async () => {
    const user = await User.create({
      name: 'Покупатель', email: 'order-detail@example.com', password: 'secret123', role: 'customer',
    });
    const category = await Category.create({ name: 'Кат', slug: 'cat-detail' });
    const product = await Product.create({
      name: 'Книга', sku: 'SKU-D1', price: 300, stock: 10, categoryId: category.id,
    });

    const createRes = await api()
      .post('/api/orders')
      .send({ userId: user.id, items: [{ productId: product.id, quantity: 1 }] });
    expect(createRes.status).toBe(201);
    const orderId = createRes.body.data.id;

    const res = await api().get(`/api/orders/${orderId}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('order-detail@example.com');
    expect(res.body.data.items.length).toBe(1);
    expect(res.body.data.items[0].product.sku).toBe('SKU-D1');
    expect(res.body.data.items[0].product.name).toBe('Книга');
  });

  test('DELETE /api/orders/:id возвращает 204 и каскадно удаляет позиции', async () => {
    const user = await User.create({
      name: 'Покупатель', email: 'order-del@example.com', password: 'secret123', role: 'customer',
    });
    const category = await Category.create({ name: 'Кат', slug: 'cat-del' });
    const product = await Product.create({
      name: 'Товар', sku: 'SKU-DEL', price: 100, stock: 10, categoryId: category.id,
    });

    const createRes = await api()
      .post('/api/orders')
      .send({ userId: user.id, items: [{ productId: product.id, quantity: 2 }] });
    const orderId = createRes.body.data.id;

    const res = await api().delete(`/api/orders/${orderId}`);

    expect(res.status).toBe(204);
    expect(await Order.count()).toBe(0);
    expect(await OrderItem.count()).toBe(0);
    expect(await Product.count()).toBe(1);
  });

  test('POST /api/orders без userId возвращает 400', async () => {
    const category = await Category.create({ name: 'Кат', slug: 'cat-nouser' });
    const product = await Product.create({
      name: 'Товар', sku: 'SKU-NU', price: 100, stock: 5, categoryId: category.id,
    });

    const res = await api()
      .post('/api/orders')
      .send({ items: [{ productId: product.id, quantity: 1 }] });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(await Order.count()).toBe(0);
  });

  test('POST /api/orders не изменяет stock, если заказ не создан из-за нехватки товара', async () => {
    const user = await User.create({
      name: 'Покупатель', email: 'order-stock@example.com', password: 'secret123', role: 'customer',
    });
    const category = await Category.create({ name: 'Кат', slug: 'cat-stock' });
    const product = await Product.create({
      name: 'Товар', sku: 'SKU-ST', price: 100, stock: 5, categoryId: category.id,
    });

    const res = await api()
      .post('/api/orders')
      .send({ userId: user.id, items: [{ productId: product.id, quantity: 10 }] });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);

    const productAfter = await Product.findByPk(product.id);
    expect(productAfter.stock).toBe(5);
    expect(await Order.count()).toBe(0);
  });

  test('POST /api/orders с пустым массивом items возвращает 400', async () => {
    const user = await User.create({
      name: 'Покупатель', email: 'order-empty@example.com', password: 'secret123', role: 'customer',
    });

    const res = await api()
      .post('/api/orders')
      .send({ userId: user.id, items: [] });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(await Order.count()).toBe(0);
  });
});// jest.config.js
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.api.test.js'],
  verbose: true,
  forceExit: true,
  detectOpenHandles: false,
  setupFilesAfterEnv: [],
};
