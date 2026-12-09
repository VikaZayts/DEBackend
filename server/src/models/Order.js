module.exports = (sequelize, DataTypes) => {
  return sequelize.define(
    "Order",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      productId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      quantity: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: {
          isInt: { msg: "Количество должно быть целым числом" },
          min: { args: [1], msg: "Количество должно быть не меньше 1" },
        },
      },
      totalPrice: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        validate: {
          min: { args: [0], msg: "Сумма заказа не может быть отрицательной" },
        },
        get() {
          const value = this.getDataValue("totalPrice");
          return value === null ? null : Number(value);
        },
      },
      status: {
        type: DataTypes.ENUM("new", "completed", "cancelled"),
        allowNull: false,
        defaultValue: "new",
      },
    },
    {
      tableName: "orders",
      timestamps: true,
      updatedAt: false,
    }
  );
};