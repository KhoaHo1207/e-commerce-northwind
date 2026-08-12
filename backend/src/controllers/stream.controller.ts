import { getEnv } from "@/lib/env.js";
import {
  getStreamChatServer,
  streamChatDisplayName,
  streamUserId,
} from "@/lib/stream.js";
import { getLocalUser } from "@/lib/users.js";
import { asyncHandler } from "@/middlewares/async-handler.middleware.js";
import { clerkClient, getAuth } from "@clerk/express";

const env = getEnv();

export const createStreamToken = asyncHandler(async (req, res) => {
  const { userId, isAuthenticated } = getAuth(req);

  if (!userId || !isAuthenticated) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  const localUser = await getLocalUser(userId);

  if (!localUser) {
    return res.status(503).json({
      success: false,
      message: "Account not synced yet",
    });
  }

  const server = getStreamChatServer(env);

  const clerkUser = await clerkClient.users.getUser(userId);

  const combined =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") || null;

  const name = streamChatDisplayName(
    localUser.role,
    localUser.displayName ?? combined ?? clerkUser.username,
    localUser.email
  );

  const image = clerkUser.imageUrl || undefined;
  const sid = streamUserId(userId);

  await server.upsertUser({
    id: sid,
    name,
    image: image || "",
  });

  const token = server.createToken(sid);

  return res.status(200).json({
    success: true,
    message: "Stream token created",
    data: {
      token,
      apiKey: env.STREAM_API_KEY,
      userId: sid,
    },
  });
});
