module.exports = (sequelize, DataTypes) => {
  return sequelize.define(
    "User",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      login: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true,
        validate: {
          notEmpty: { msg: "Логин обязателен" },
        },
      },
      fullName: {
        type: DataTypes.STRING(150),
        allowNull: false,
        validate: {
          notEmpty: { msg: "ФИО обязательно" },
        },
      },
      role: {
        type: DataTypes.ENUM("client", "manager", "admin"),
        allowNull: false,
        defaultValue: "client",
      },
    },
    {
      tableName: "users",
      timestamps: false,
    }
  );
};