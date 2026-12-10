export const getAbout = (req, res) => {
  res.json({
    project: "VeriTrustAI",
    purpose: "AI-powered media verification",
    version: "1.0.0",
    status: "In Development"
  });
};