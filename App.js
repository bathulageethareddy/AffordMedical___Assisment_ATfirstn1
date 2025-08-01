import React, { useState, useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Link,
  useParams,
  useNavigate,
} from "react-router-dom";
import {
  Container,
  Typography,
  TextField,
  Button,
  Grid,
  Paper,
  AppBar,
  Toolbar,
} from "@mui/material";

// Logging Middleware (localStorage based)
const logEvent = (type, message, payload = {}) => {
  const log = {
    timestamp: new Date().toISOString(),
    type,
    message,
    payload,
  };
  localStorage.setItem(`log-${Date.now()}`, JSON.stringify(log));
};

// -------------------- Shortener Page --------------------
const ShortenerPage = () => {
  const [urls, setUrls] = useState([
    { originalUrl: "", validity: "", shortcode: "" },
  ]);
  const [results, setResults] = useState([]);
  const [error, setError] = useState("");

  const handleChange = (index, field, value) => {
    const newUrls = [...urls];
    newUrls[index][field] = value;
    setUrls(newUrls);
  };

  const handleAdd = () => {
    if (urls.length < 5) {
      setUrls([...urls, { originalUrl: "", validity: "", shortcode: "" }]);
    }
  };

  // Basic client-side validation
  const validateUrl = (url) => {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  };

  const validateShortcode = (code) => /^[a-zA-Z0-9]{3,10}$/.test(code);

  const handleSubmit = async () => {
    setError("");
    const validUrls = urls.filter((u) => u.originalUrl.trim() !== "");
    if (validUrls.length === 0) {
      setError("Please enter at least one URL.");
      return;
    }

    // Validate inputs before API call
    for (const u of validUrls) {
      if (!validateUrl(u.originalUrl)) {
        setError(`Invalid URL: ${u.originalUrl}`);
        return;
      }
      if (u.validity && (isNaN(u.validity) || parseInt(u.validity) <= 0)) {
        setError(`Invalid validity for URL: ${u.originalUrl}`);
        return;
      }
      if (u.shortcode && !validateShortcode(u.shortcode)) {
        setError(`Invalid shortcode (3-10 alphanumeric chars) for URL: ${u.originalUrl}`);
        return;
      }
    }

    const newResults = [];
    for (const urlObj of validUrls) {
      try {
        logEvent("API_CALL", "Shortening URL", urlObj);
        const response = await fetch("http://localhost:5000/shorten", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(urlObj),
        });

        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.message || "Failed to shorten URL");
        }

        const data = await response.json();
        newResults.push(data);
      } catch (error) {
        logEvent("ERROR", "Failed to shorten URL", { error: error.message });
        setError(error.message);
        return;
      }
    }
    setResults(newResults);
  };

  return (
    <Container>
      <Typography variant="h4" gutterBottom sx={{ mt: 3 }}>
        URL Shortener
      </Typography>

      {urls.map((url, index) => (
        <Grid container spacing={2} key={index} sx={{ mb: 2 }}>
          <Grid item xs={12} sm={4}>
            <TextField
              fullWidth
              label="Original URL"
              value={url.originalUrl}
              onChange={(e) => handleChange(index, "originalUrl", e.target.value)}
              required
            />
          </Grid>
          <Grid item xs={12} sm={4}>
            <TextField
              fullWidth
              label="Validity (minutes)"
              type="number"
              value={url.validity}
              onChange={(e) => handleChange(index, "validity", e.target.value)}
              placeholder="Default 30"
            />
          </Grid>
          <Grid item xs={12} sm={4}>
            <TextField
              fullWidth
              label="Custom Shortcode"
              value={url.shortcode}
              onChange={(e) => handleChange(index, "shortcode", e.target.value)}
              placeholder="Optional (3-10 alphanumeric chars)"
            />
          </Grid>
        </Grid>
      ))}

      <Button variant="outlined" onClick={handleAdd} disabled={urls.length >= 5}>
        + Add Another
      </Button>
      <Button variant="contained" sx={{ ml: 2 }} onClick={handleSubmit}>
        Shorten URLs
      </Button>

      {error && (
        <Typography color="error" sx={{ mt: 2 }}>
          {error}
        </Typography>
      )}

      <Typography variant="h6" sx={{ mt: 4 }}>
        Shortened URLs:
      </Typography>
      {results.map((res, i) => (
        <Paper key={i} sx={{ p: 2, mb: 1 }}>
          <Typography>
            {res.originalUrl} →{" "}
            <a
              href={`http://localhost:3000/r/${res.shortUrl.split("/r/")[1]}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {res.shortUrl}
            </a>{" "}
            (Expires: {new Date(res.expiresAt).toLocaleString()})
          </Typography>
        </Paper>
      ))}
    </Container>
  );
};

// -------------------- Statistics Page --------------------
const StatisticsPage = () => {
  const [stats, setStats] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await fetch("http://localhost:5000/stats");
        if (!res.ok) {
          throw new Error("Failed to fetch statistics");
        }
        const data = await res.json();
        setStats(data);
      } catch (error) {
        logEvent("ERROR", "Failed to fetch statistics", { error: error.message });
        setError(error.message);
      }
    };
    fetchStats();
  }, []);

  return (
    <Container>
      <Typography variant="h4" gutterBottom sx={{ mt: 3 }}>
        URL Statistics
      </Typography>
      {error && (
        <Typography color="error" sx={{ mb: 2 }}>
          {error}
        </Typography>
      )}
      {stats.map((item, index) => (
        <Paper key={index} sx={{ p: 2, mb: 2 }}>
          <Typography>
            <strong>{`http://localhost:3000/r/${item.shortcode}`}</strong> → {item.originalUrl}
          </Typography>
          <Typography>
            Created At: {new Date(item.createdAt).toLocaleString()} | Expires At:{" "}
            {new Date(item.expiresAt).toLocaleString()}
          </Typography>
          <Typography>Clicks: {item.clickCount}</Typography>
          <ul>
            {item.clicks?.map((click, i) => (
              <li key={i}>
                {new Date(click.timestamp).toLocaleString()} | {click.source} | {click.geo}
              </li>
            ))}
          </ul>
        </Paper>
      ))}
    </Container>
  );
};

// -------------------- Redirect Handler --------------------
const RedirectHandler = () => {
  const { shortcode } = useParams();
  const navigate = useNavigate();

  useEffect(() => {
    const fetchOriginalUrl = async () => {
      try {
        const res = await fetch(`http://localhost:5000/api/original/${shortcode}`);
        if (!res.ok) {
          alert("Short URL not found or expired");
          navigate("/");
          return;
        }
        const data = await res.json();
        window.location.href = data.originalUrl;
      } catch (err) {
        alert("Error fetching URL");
        navigate("/");
      }
    };
    fetchOriginalUrl();
  }, [shortcode, navigate]);

  return <Typography sx={{ mt: 4 }}>Redirecting...</Typography>;
};

// -------------------- Main App --------------------
const App = () => {
  return (
    <Router>
      <AppBar position="static">
        <Toolbar>
          <Button color="inherit" component={Link} to="/">
            Shorten URL
          </Button>
          <Button color="inherit" component={Link} to="/stats">
            Statistics
          </Button>
        </Toolbar>
      </AppBar>

      <Routes>
        <Route path="/" element={<ShortenerPage />} />
        <Route path="/stats" element={<StatisticsPage />} />
        <Route path="/r/:shortcode" element={<RedirectHandler />} />
      </Routes>
    </Router>
  );
};

export default App;
