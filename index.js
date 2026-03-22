require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const dns = require('dns');
const cors = require('cors');
const bodyParser = require('body-parser');
const { URL } = require('url');

const app = express();

// Middleware
app.use(cors());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());
app.use(express.static('public'));

// Home route
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/views/index.html');
});

// MongoDB connection
mongoose.connect(process.env.DB_URI)
  .then(() => console.log("MongoDB connected"))
  .catch(err => console.log(err));

// Schema & Model
const urlSchema = new mongoose.Schema({
  original_url: String,
  short_url: Number
});

const Url = mongoose.model('Url', urlSchema);

// POST: Create short URL
app.post('/api/shorturl', async (req, res) => {
  const originalUrl = req.body.url;

  // ✅ Step 1: Check protocol (FCC requirement)
  if (!/^https?:\/\//i.test(originalUrl)) {
    return res.json({ error: 'invalid url' });
  }

  // ✅ Step 2: Validate URL format
  let parsedUrl;
  try {
    parsedUrl = new URL(originalUrl);
  } catch (err) {
    return res.json({ error: 'invalid url' });
  }

  // ✅ Step 3: DNS lookup
  dns.lookup(parsedUrl.hostname, async (err) => {
    if (err) {
      return res.json({ error: 'invalid url' });
    }

    try {
      // ✅ Step 4: Check duplicate
      let existing = await Url.findOne({ original_url: originalUrl });
      if (existing) {
        return res.json({
          original_url: existing.original_url,
          short_url: existing.short_url
        });
      }

      // ✅ Step 5: Generate short_url
      const count = await Url.countDocuments();

      const newUrl = new Url({
        original_url: originalUrl,
        short_url: count + 1
      });

      await newUrl.save();

      return res.json({
        original_url: newUrl.original_url,
        short_url: newUrl.short_url
      });

    } catch (error) {
      return res.json({ error: 'server error' });
    }
  });
});

// GET: Redirect
app.get('/api/shorturl/:short_url', async (req, res) => {
  const short = parseInt(req.params.short_url);

  try {
    const data = await Url.findOne({ short_url: short });

    if (!data) {
      return res.json({ error: 'No short URL found' });
    }

    // ✅ IMPORTANT: Direct redirect (no modification)
    return res.redirect(data.original_url);

  } catch (error) {
    return res.json({ error: 'server error' });
  }
});

// Start server
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});