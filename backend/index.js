const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("./models/User");
const Item = require("./models/Item");
const authMiddleware = require("./middleware/auth");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json());
app.use(cors());

mongoose
  .connect(process.env.MONGO_URI, { dbName: "lostandfound" })
  .then(() => console.log("MongoDB Connected"))
  .catch((error) => console.error("DB Error:", error));

app.get("/", (req, res) => {
  res.send("Lost & Found API Running");
});

app.post("/api/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email and password are required" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(400).json({ error: "Email already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
    });

    await user.save();

    return res.status(201).json({ message: "User Registered Successfully" });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Registration failed" });
  }
});

app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(400).json({ error: "User not found" });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ error: "Invalid password" });
    }

    const token = jwt.sign(
      { id: user._id, name: user.name, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    return res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email },
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Login failed" });
  }
});

app.post("/api/items", authMiddleware, async (req, res) => {
  try {
    const { itemName, description, type, location, date, contactInfo } = req.body;

    if (!itemName || !description || !type || !location || !contactInfo) {
      return res.status(400).json({ error: "All required item fields must be filled" });
    }

    const item = new Item({
      userId: req.user.id,
      itemName: itemName.trim(),
      description: description.trim(),
      type,
      location: location.trim(),
      date: date || Date.now(),
      contactInfo: contactInfo.trim(),
    });

    await item.save();

    return res.status(201).json({ message: "Item Added Successfully", item });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Failed to add item" });
  }
});

app.get("/api/items", authMiddleware, async (req, res) => {
  try {
    const items = await Item.find().sort({ createdAt: -1 });
    return res.json(items);
  } catch (error) {
    return res.status(500).json({ error: error.message || "Failed to fetch items" });
  }
});

app.get("/api/items/search", authMiddleware, async (req, res) => {
  try {
    const name = req.query.name?.trim() || "";

    const items = await Item.find({
      itemName: { $regex: name, $options: "i" },
    }).sort({ createdAt: -1 });

    return res.json(items);
  } catch (error) {
    return res.status(500).json({ error: error.message || "Search failed" });
  }
});

app.get("/api/items/:id", authMiddleware, async (req, res) => {
  try {
    const item = await Item.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ error: "Item not found" });
    }

    return res.json(item);
  } catch (error) {
    return res.status(500).json({ error: error.message || "Failed to fetch item" });
  }
});

app.put("/api/items/:id", authMiddleware, async (req, res) => {
  try {
    const item = await Item.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ error: "Item not found" });
    }

    if (item.userId.toString() !== req.user.id) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    const updates = {
      ...req.body,
      itemName: req.body.itemName?.trim(),
      description: req.body.description?.trim(),
      location: req.body.location?.trim(),
      contactInfo: req.body.contactInfo?.trim(),
    };

    const updatedItem = await Item.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    return res.json({ message: "Item Updated", item: updatedItem });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Update failed" });
  }
});

app.delete("/api/items/:id", authMiddleware, async (req, res) => {
  try {
    const item = await Item.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ error: "Item not found" });
    }

    if (item.userId.toString() !== req.user.id) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    await Item.findByIdAndDelete(req.params.id);
    return res.json({ message: "Item Deleted Successfully" });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Delete failed" });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
