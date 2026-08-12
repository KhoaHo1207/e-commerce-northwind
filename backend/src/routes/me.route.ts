import { Router } from "express";
import { getMe } from "@/controllers/me.controller.js";

const meRouter = Router();

meRouter.get("/", getMe);

export default meRouter;
