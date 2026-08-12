import { Router } from "express";
import {
  getCategories,
  getProductBySlug,
  getProducts,
} from "@/controllers/product.controller.js";

const productRouter = Router();

productRouter.get("/", getProducts);
productRouter.get("/categories", getCategories);
productRouter.get("/:slug", getProductBySlug);

export default productRouter;
