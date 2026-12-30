const env = require("./config/env");
require("./config/firebase");
const app = require("./app");

app.listen(env.port, () => {
  console.log(`Sanchay API running on http://localhost:${env.port} (${env.nodeEnv})`);
});
