require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const jwt = require("jsonwebtoken");
const cookieParse = require("cookie-parser");
const app = express();
const port = 3000;

const corsOptions = {
  origin: [
    "https://social-development-org.netlify.app",
    "http://localhost:5173",
  ],
  credentials: true,
};

app.use(cors(corsOptions));

app.use(express.json());
app.use(cookieParse());

const verifyToken = (req, res, next) => {
  const token = req?.cookies?.token;
  console.log(token);

  if (!token) {
    return res.status(401).send({ message: "unauthorized Access" });
  }

  jwt.verify(token, process.env.JWT_ACCESS_TOKEN, (err, decoded) => {
    if (err) {
      return res.status(401).send({ message: "Unauthorized Access" });
    }
    req.decoded = decoded;
    next();
  });
};

app.get("/", (req, res) => {
  res.send("Event is coooking....");
});

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASSWORD}@cluster0.a3sz7ff.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    //await client.connect();

    const eventCollection = client.db("socialEvent").collection("events");
    const joinedCollection = client
      .db("socialEvent")
      .collection("joinedEvents");

    app.post("/events", async (req, res) => {
      const eventsData = req.body;
      const result = await eventCollection.insertOne(eventsData);
      res.send(result);
    });

    app.get("/events", async (req, res) => {
      const today = new Date().toISOString().split("T")[0];

      const email = req.query.email;
      const search = req.query.search;
      const type = req.query.type;

      let query = {};

      if (email) {
        query.host = email;
      } else {
        query = {
          "eventInfo.eventDate": { $gte: today },
        };
      }

      if (search) {
        query["eventInfo.title"] = { $regex: search, $options: "i" };
      }

      if (type) {
        query["eventInfo.eventType"] = type;
      }

      const result = await eventCollection
        .find(query)
        .sort({ "eventInfo.eventDate": 1 })
        .toArray();
      res.send(result);
    });

    app.get("/events/:id", async (req, res) => {
      const id = req.params.id;
      const cursor = { _id: new ObjectId(id) };
      const result = await eventCollection.findOne(cursor);
      res.send(result);
    });

    // joined event CURD

    app.post("/joined", async (req, res) => {
      const joinedEvent = req.body;
      const result = await joinedCollection.insertOne(joinedEvent);
      res.send(result);
    });

    app.get("/joined", verifyToken, async (req, res) => {
      const email = req.query.email;

      if (email !== req.decoded.email) {
        return res.status(403).send({ message: "forbidden access" });
      }

      const query = {
        participant: email,
      };

      const result = await joinedCollection
        .find(query)
        .sort({ "event.eventInfo.eventDate": 1 })
        .toArray();
      res.send(result);
    });

    // Manage event CURD

    app.put("/events/:id", async (req, res) => {
      const id = req.params.id;
      const filter = { _id: new ObjectId(id) };
      const option = { upsert: true };

      const updatedEvent = req.body;
      const updateDoc = {
        $set: updatedEvent,
      };

      const result = await eventCollection.updateOne(filter, updateDoc, option);

      res.send(result);
    });

    // JWT implemented

    app.post("/jwt", async (req, res) => {
      const userData = req.body;
      const token = jwt.sign(userData, process.env.JWT_ACCESS_TOKEN, {
        expiresIn: "1d",
      });

      res.cookie("token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "None",
      });
      res.send({ success: true });
    });

    // await client.db("admin").command({ ping: 1 });
    // console.log(
    //   "Pinged your deployment. You successfully connected to MongoDB!"
    // );
  } finally {
  }
}
run().catch(console.dir);

app.listen(port);
