import { getAuth } from "@clerk/express";

import { getLocalUser } from "@/lib/users.js";
import { asyncHandler } from "@/middlewares/async-handler.middleware.js";
import { AppError } from "@/utils/app-error.js";

export const getMe = asyncHandler(async (req, res) => {
  const { userId, isAuthenticated } = getAuth(req);

  if (!isAuthenticated || !userId) {
    throw new AppError("Unauthorized", 401);
  }

  const user = await getLocalUser(userId);

  res.status(200).json({
    success: true,
    message: "User fetched successfully",
    data: user,
  });
});
