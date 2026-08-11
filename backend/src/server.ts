import server from "./app.js";
import { env } from "@/config/env.js";

server.listen(env.PORT, () => {
  console.log(`Server is running on port ${env.PORT} in ${env.NODE_ENV} mode`);
});

export default server;
