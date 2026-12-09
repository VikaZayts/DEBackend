const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Category = require("./Category")(sequelize, DataTypes);
const User = require("./User")(sequelize, DataTypes);
const Product = require("./Product")(sequelize, DataTypes);
const Order = require("./Order")(sequelize, DataTypes);

Category.hasMany(Product, {
  foreignKey: { name: "categoryId", allowNull: false },
  as: "products",
  onDelete: "RESTRICT",
});
Product.belongsTo(Category, {
  foreignKey: { name: "categoryId", allowNull: false },
  as: "category",
});

User.hasMany(Order, {
  foreignKey: { name: "userId", allowNull: false },
  as: "orders",
  onDelete: "RESTRICT",
});
Order.belongsTo(User, {
  foreignKey: { name: "userId", allowNull: false },
  as: "user",
});

Product.hasMany(Order, {
  foreignKey: { name: "productId", allowNull: false },
  as: "orders",
  onDelete: "RESTRICT",
});
Order.belongsTo(Product, {
  foreignKey: { name: "productId", allowNull: false },
  as: "product",
});

module.exports = { sequelize, DataTypes, Category, User, Product, Order };