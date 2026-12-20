import "dotenv/config";
import app from "./app.js";
import { seedSampleData, seedUsers } from "./data/store.js";
import { isUsingEphemeralSecret } from "./middleware/auth.js";

const PORT = Number(process.env.PORT) || 5000;

seedUsers();
seedSampleData();

if (isUsingEphemeralSecret()) {
  console.warn(
    "Warning: JWT_SECRET is not set. Using a temporary secret for this session (tokens reset on restart)."
  );
}

app.listen(PORT, () => {
  console.log(`Split Bills API running on http://localhost:${PORT}`);
});
