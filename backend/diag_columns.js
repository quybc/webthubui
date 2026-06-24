const { sequelize } = require("./src/models");
const fs = require("fs");

async function describe() {
  try {
    const table = await sequelize.getQueryInterface().describeTable("orders");
    fs.writeFileSync("diag_columns_output.txt", JSON.stringify(table, null, 2));
    console.log("Success describing table!");
  } catch (err) {
    console.error(err);
    fs.writeFileSync("diag_columns_output.txt", err.message || String(err));
  } finally {
    await sequelize.close();
    process.exit(0);
  }
}

describe();
