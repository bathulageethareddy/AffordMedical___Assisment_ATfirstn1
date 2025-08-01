const express = require("express");
const cors = require("cors");

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

// In-memory URL store
const urls = [];

// Helper to generate random shortcode
const generateShortcode = (length = 6) => {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code = "";
  for (let i = 0; i < length; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

// Validate shortcode (alphanumeric, length 3-10)
const isValidShortcode = (code) => /^[a-zA-Z0-9]{3,10}$/.test(code);

// POST /shorten
app.post("/shorten", (req, res) => {
  let { originalUrl, validity, shortcode } = req.body;

  if (!originalUrl || typeof originalUrl !== "string") {
    return res.status(400).json({ message: "Invalid or missing originalUrl" });
  }

  // Default validity to 30 minutes if not provided or invalid
  let validityMinutes = parseInt(validity);
  if (isNaN(validityMinutes) || validityMinutes <= 0) {
    validityMinutes = 30;
  }

  // Check and validate custom shortcode if provided
  if (shortcode) {
    if (!isValidShortcode(shortcode)) {
      return res.status(400).json({ message: "Invalid shortcode format (3-10 alphanumeric chars)" });
    }
    // Check uniqueness
    if (urls.find((u) => u.shortcode === shortcode)) {
      return res.status(409).json({ message: "Shortcode already in use" });
    }
  } else {
    // Generate unique shortcode
    do {
      shortcode = generateShortcode();
    } while (urls.find((u) => u.shortcode === shortcode));
  }

  const createdAt = new Date();
  const expiresAt = new Date(createdAt.getTime() + validityMinutes * 60000); // milliseconds

  const newEntry = {
    originalUrl,
    shortcode,
    createdAt: createdAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
    clickCount: 0,
    clicks: [],
  };

  urls.push(newEntry);

  return res.json({
    shortUrl: `http://localhost:3000/r/${shortcode}`,
    originalUrl,
    expiresAt: newEntry.expiresAt,
  });
});

// GET /stats
app.get("/stats", (req, res) => {
  res.json(urls);
});

// GET /api/original/:shortcode - returns original URL JSON for frontend redirect
app.get("/api/original/:shortcode", (req, res) => {
  const code = req.params.shortcode;
  const urlObj = urls.find((u) => u.shortcode === code);

  if (!urlObj) {
    return res.status(404).json({ message: "Short URL not found" });
  }
  if (new Date(urlObj.expiresAt) < new Date()) {
    return res.status(410).json({ message: "Short URL expired" });
  }

  return res.json({ originalUrl: urlObj.originalUrl });
});

// GET /:shortcode - backend redirect route for direct access (optional)
app.get("/:shortcode", (req, res) => {
  const code = req.params.shortcode;
  const urlObj = urls.find((u) => u.shortcode === code);

  if (!urlObj) {
    return res.status(404).send("Short URL not found");
  }
  if (new Date(urlObj.expiresAt) < new Date()) {
    return res.status(410).send("Short URL expired");
  }

  urlObj.clickCount++;
  urlObj.clicks.push({
    timestamp: new Date().toISOString(),
    source: req.ip,
    geo: "Unknown",
  });

  return res.redirect(urlObj.originalUrl);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
