
import express from "express";
import aboutRoutes from "./routes/aboutRoutes.js";
import assetRoutes from "./routes/assetRoutes.js";

const app = express();

app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    message: "Welcome to VeriTrustAI!",
    status: "Backend is running"
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    service: "VeriTrustAI Backend",
    status: "Healthy"
  });
});

app.use("/api/assets", assetRoutes);
app.use("/api/about", aboutRoutes);

const PORT = 5000;

app.listen(PORT, () => {  
  console.log(`Server running on port ${PORT}`);
});
