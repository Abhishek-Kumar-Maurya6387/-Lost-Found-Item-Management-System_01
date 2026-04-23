const mongoose = require("mongoose");
const dotenv = require("dotenv");
const bcrypt = require("bcryptjs");

const User = require("./models/User");
const Item = require("./models/Item");

dotenv.config();

const demoUsers = [
  {
    name: "Aditi Sharma",
    email: "aditi.demo@lostfound.com",
    password: "campus123",
  },
  {
    name: "Rahul Verma",
    email: "rahul.demo@lostfound.com",
    password: "campus123",
  },
];

async function upsertDemoUser(user) {
  const hashedPassword = await bcrypt.hash(user.password, 10);

  return User.findOneAndUpdate(
    { email: user.email },
    {
      name: user.name,
      email: user.email,
      password: hashedPassword,
    },
    {
      upsert: true,
      returnDocument: "after",
      setDefaultsOnInsert: true,
    }
  );
}

async function seed() {
  try {
    await mongoose.connect(process.env.MONGO_URI, { dbName: "lostandfound" });

    const createdUsers = [];
    for (const user of demoUsers) {
      const createdUser = await upsertDemoUser(user);
      createdUsers.push(createdUser);
    }

    const userMap = createdUsers.reduce((acc, user) => {
      acc[user.email] = user;
      return acc;
    }, {});

    await Item.deleteMany({
      userId: { $in: createdUsers.map((user) => user._id) },
    });

    const demoItems = [
      {
        userId: userMap["aditi.demo@lostfound.com"]._id,
        itemName: "Black Wallet",
        description: "Black leather wallet with college ID and a few cards inside.",
        type: "Lost",
        location: "Central Library",
        date: new Date("2026-04-19"),
        contactInfo: "9876543210",
      },
      {
        userId: userMap["rahul.demo@lostfound.com"]._id,
        itemName: "Blue Water Bottle",
        description: "Found near the basketball court after evening practice.",
        type: "Found",
        location: "Sports Complex",
        date: new Date("2026-04-20"),
        contactInfo: "rahul.demo@lostfound.com",
      },
      {
        userId: userMap["aditi.demo@lostfound.com"]._id,
        itemName: "Silver Watch",
        description: "Analog wrist watch with a brown strap, possibly left during class.",
        type: "Found",
        location: "Seminar Hall B",
        date: new Date("2026-04-21"),
        contactInfo: "9876543210",
      },
      {
        userId: userMap["rahul.demo@lostfound.com"]._id,
        itemName: "Grey Backpack",
        description: "Grey laptop bag containing notebooks and a charger.",
        type: "Lost",
        location: "Canteen",
        date: new Date("2026-04-22"),
        contactInfo: "9988776655",
      },
      {
        userId: userMap["aditi.demo@lostfound.com"]._id,
        itemName: "Wireless Earbuds Case",
        description: "Small white earbuds charging case found on the second floor corridor.",
        type: "Found",
        location: "Admin Block",
        date: new Date("2026-04-23"),
        contactInfo: "aditi.demo@lostfound.com",
      },
    ];

    await Item.insertMany(demoItems);

    console.log("Demo data inserted successfully.");
    console.log("Login 1: aditi.demo@lostfound.com / campus123");
    console.log("Login 2: rahul.demo@lostfound.com / campus123");
    console.log(`Items added: ${demoItems.length}`);
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

seed();
