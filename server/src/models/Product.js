module.exports = (sequelize, DataTypes) => {
  return sequelize.define(
    "Product",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      name: {
        type: DataTypes.STRING(200),
        allowNull: false,
        validate: {
          notEmpty: { msg: "Наименование товара обязательно" },
        },
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      manufacturer: {
        type: DataTypes.STRING(100),
        allowNull: false,
        validate: {
          notEmpty: { msg: "Производитель обязателен" },
        },
      },
      composition: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        validate: {
          min: { args: [0], msg: "Цена не может быть отрицательной" },
        },
        // PostgreSQL отдаёт DECIMAL строкой — приводим к числу для JSON.
        get() {
          const value = this.getDataValue("price");
          return value === null ? null : Number(value);
        },
      },
      stock: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        validate: {
          isInt: { msg: "Остаток должен быть целым числом" },
          min: { args: [0], msg: "Остаток не может быть отрицательным" },
        },
      },
      image: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      // Размерный ряд из mockData.json; оперативный остаток хранится в stock.
      sizeRange: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
      categoryId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
    },
    {
      tableName: "products",
      timestamps: false,
    }
  );
};