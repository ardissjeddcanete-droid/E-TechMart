import categoriesData from '../data/categories.json';

const orgRank = {};
const catRank = {};

categoriesData.forEach((group, oIdx) => {
  orgRank[group.organizationId] = oIdx;
  group.categories.forEach((cat, cIdx) => {
    catRank[`${group.organizationId}::${cat}`] = cIdx;
  });
});

export function sortProductsCanonical(list) {
  return [...list].sort((a, b) => {
    const oA = orgRank[a.organizationId] ?? 99;
    const oB = orgRank[b.organizationId] ?? 99;
    if (oA !== oB) return oA - oB;

    const cA = catRank[`${a.organizationId}::${a.category}`] ?? 999;
    const cB = catRank[`${b.organizationId}::${b.category}`] ?? 999;
    if (cA !== cB) return cA - cB;

    if (a.brand === b.brand && a.releaseOrder !== undefined && b.releaseOrder !== undefined) {
      return a.releaseOrder - b.releaseOrder;
    }

    return a.price - b.price;
  });
}

export function getOrderedCategories(organizationId = 'all') {
  if (organizationId === 'all') {
    return categoriesData.flatMap((g) => g.categories);
  }
  const found = categoriesData.find((g) => g.organizationId === organizationId);
  return found ? found.categories : [];
}
