import "dotenv/config";
import { parseServerEnvironment } from "@gatherly/shared";
import { createApp } from "./app.js";

const environment = parseServerEnvironment(process.env);
const app = createApp(environment.WEB_ORIGIN, environment.JWT_SECRET);

app.listen(environment.PORT, () => {
  console.info(`Gatherly API listening on port ${environment.PORT}`);
});