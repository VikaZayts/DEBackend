module.exports = (sequelize, DataTypes) => {
  return sequelize.define(
    "Category",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      name: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
        validate: {
          notEmpty: { msg: "Название категории обязательно" },
        },
      },
    },
    {
      tableName: "categories",
      timestamps: false,
    }
  );
};