import { and, desc, eq } from "drizzle-orm";

import { db } from "@/db/index.js";
import { products } from "@/db/schema.js";
import { asyncHandler } from "@/middlewares/async-handler.middleware.js";
import { AppError } from "@/utils/app-error.js";

export const getProducts = asyncHandler(async (req, res) => {
  const cat =
    typeof req.query.category === "string" ? req.query.category.trim() : "";

  const activeOnly = eq(products.active, true);

  const whereClause = cat
    ? and(activeOnly, eq(products.category, cat))
    : activeOnly;

  const rows = await db
    .select()
    .from(products)
    .where(whereClause)
    .orderBy(desc(products.createdAt));

  res.status(200).json({
    success: true,
    message: "Products fetched successfully",
    data: rows,
  });
});

// export const getCategories = asyncHandler(async (_req, res) => {
//     const rows = await db
//       .selectDistinct({
//         category: products.category,
//       })
//       .from(products)
//       .where(eq(products.active, true));

//     const categories = rows
//       .map((row) => row.category)
//       .sort((a, b) => a.localeCompare(b));

//     res.status(200).json({
//       success: true,
//       message: "Categories fetched successfully",
//       data: categories,
//     });
//   });

export const getCategories = asyncHandler(async (_req, res) => {
  const rows = await db
    .select({ category: products.category })
    .from(products)
    .where(eq(products.active, true));

  const categories = [...new Set(rows.map((r) => r.category))].sort((a, b) =>
    a.localeCompare(b)
  );

  res.status(200).json({
    success: true,
    message: "Categories fetched successfully",
    data: categories,
  });
});

export const getProductBySlug = asyncHandler(async (req, res) => {
  const [row] = await db
    .select()
    .from(products)
    .where(eq(products.slug, req.params.slug as string))
    .limit(1);

  if (!row || !row.active) {
    throw new AppError("Product not found", 404);
  }

  res.status(200).json({
    success: true,
    message: "Product fetched successfully",
    data: row,
  });
});
