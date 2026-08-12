import { Router } from "express";
import { createCheckout } from "@/controllers/checkout.controller.js";

const checkoutRouter = Router();

checkoutRouter.post("/", createCheckout);

export default checkoutRouter;
