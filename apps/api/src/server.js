import paymentRoutes from './routes/payments.js';
const env = require("./config/env");
require("./config/firebase");
const app = require("./app");

app.use('/api/v1/payments', paymentRoutes);

app.listen(env.port, () => {
  console.log(`Sanchay API running on http://localhost:${env.port} (${env.nodeEnv})`);
});

