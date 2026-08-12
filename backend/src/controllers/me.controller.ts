import { getLocalUser } from "@/lib/users.js";
import { asyncHandler } from "@/middlewares/async-handler.middleware.js";
import { getAuth } from "@clerk/express";

export const getMe = asyncHandler(async (req, res) => {
  const { userId, isAuthenticated } = getAuth(req);

  if (!isAuthenticated || !userId) {
    res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
    return;
  }

  const user = await getLocalUser(userId);

  res.status(200).json({
    success: true,
    message: "User fetched successfully",
    data: user,
  });
});
