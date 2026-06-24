const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

/**
 * FAQ Model - Lưu trữ câu hỏi và câu trả lời gợi ý cho Chatbot
 */
const FAQ = sequelize.define(
  "FAQ",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    question: { type: DataTypes.STRING(255), allowNull: false },
    answer: { type: DataTypes.TEXT, allowNull: false },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  {
    tableName: "faqs",
    timestamps: true,
    underscored: true,
  }
);

module.exports = FAQ;
