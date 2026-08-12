import server from "./app.js";
import { getEnv } from "@/lib/env.js";

const env = getEnv();

server.listen(env.PORT, () => {
  console.log(`Server is running on port ${env.PORT} in ${env.NODE_ENV} mode`);
});

export default server;
