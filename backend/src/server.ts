import "./instrument.js";

import keepAliveCron from "@/lib/cron.js";
import { getEnv } from "@/lib/env.js";

import server from "./app.js";

const env = getEnv();

server.listen(env.PORT, () => {
  console.log(`Server is running on port ${env.PORT} in ${env.NODE_ENV} mode`);
  if (env.NODE_ENV === "production") {
    keepAliveCron.start();
  }
});

export default server;
