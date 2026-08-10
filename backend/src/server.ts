import server from "./app.js";
import dotenv from "dotenv";
dotenv.config();

const PORT = process.env.PORT || 5000;
const MODE = process.env.NODE_ENV || "development";

server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT} in ${MODE} mode`);
});

export default server;
