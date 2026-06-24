const buildCategoryTree = (categories, parentId = null) => {
  const categoryList = [];
  let category;
  if (parentId == null) {
    // Level 1
    category = categories.filter((cat) => cat.parent_id == null);
  } else {
    category = categories.filter((cat) => cat.parent_id == parentId);
  }

  for (const cat of category) {
    categoryList.push({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      level: cat.level,
      parent_id: cat.parent_id,
      description: cat.description,
      children: buildCategoryTree(categories, cat.id),
    });
  }
  return categoryList;
};

module.exports = {
  buildCategoryTree,
};
