import express from "express";
import Database from "better-sqlite3";
import { errors } from "celebrate";

import artistsRouter from "./routers/artists.js";
import albumsRouter from "./routers/albums.js";
import tracksRouter from "./routers/tracks.js";
import themesRouter from "./routers/themes.js";

const app = express();
const PORT = 3000;

// connect to the database
const db = new Database("./database/chinook.sqlite", { fileMustExist: true });

// middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// serve frontend
app.use(express.static("_FrontendStarterFiles"));

// connect routers
app.use("/api/artists", artistsRouter(db));
app.use("/api/albums", albumsRouter(db));
app.use("/api/tracks", tracksRouter(db));
app.use("/api/themes", themesRouter(db));


// celebrate validation errors
app.use(errors());


app.get("/api/mediatypes", (req, res) => {
  const rows = db.prepare(`
    SELECT MediaTypeId, Name
    FROM media_types
    ORDER BY Name
  `).all();
  res.json(rows);
});


// start server
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
