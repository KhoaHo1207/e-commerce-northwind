import { Router } from "express";
import { createStreamToken } from "@/controllers/stream.controller.js";

const streamRouter = Router();

streamRouter.post("/token", createStreamToken);

export default streamRouter;
