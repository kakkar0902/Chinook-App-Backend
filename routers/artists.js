import express from "express";

export default function artistsRouter(db) {
  const router = express.Router();
  
  // GET ALL ARTISTS + SEARCH BY ?search

  router.get("/", (req, res) => {
    try {
      const search = req.query.search;

      if (search) {
        const rows = db.prepare(
          `
          SELECT ArtistId, Name
          FROM artists
          WHERE LOWER(Name) LIKE LOWER('%' || ? || '%')
          ORDER BY Name
          `
        ).all(search);

        return res.json(rows);
      }

      const rows = db
        .prepare("SELECT ArtistId, Name FROM artists ORDER BY Name")
        .all();

      res.json(rows);

    } catch (err) {
      console.error("GET /api/artists error:", err);
      res.status(500).json({ error: "Failed to fetch artists" });
    }
  });

  
  // GET SINGLE ARTIST BY ID

  router.get("/:id", (req, res) => {
    try {
      const id = req.params.id;

      const artist = db
        .prepare("SELECT ArtistId, Name FROM artists WHERE ArtistId = ?")
        .get(id);

      if (!artist) {
        return res.status(404).json({ error: "Artist not found" });
      }

      res.json(artist);

    } catch (err) {
      console.error("GET /api/artists/:id error:", err);
      res.status(500).json({ error: "Failed to get artist" });
    }
  });


// Get albums for an artist
  router.get("/:id/albums", (req, res) => {
  try {
    const id = req.params.id;

    // Check if artist exists
    const artist = db.prepare(`
      SELECT ArtistId FROM artists WHERE ArtistId = ?
    `).get(id);

    if (!artist) {
      return res.status(404).json({ error: "Artist not found" });
    }

    // Fetch albums for the artist
    const albums = db.prepare(`
      SELECT AlbumId, Title, ArtistId, ReleaseYear, AlbumArt
      FROM albums
      WHERE ArtistId = ?
      ORDER BY Title
    `).all(id);

    res.status(200).json(albums);

  } catch (err) {
    console.error("GET /api/artists/:id/albums ERROR:", err);
    res.status(500).json({ error: "Failed to fetch albums" });
  }
});


  
  // CREATE ARTIST (POST)
  router.post("/", (req, res) => {
    try {
      const { Name } = req.body;

      if (!Name || Name.trim() === "") {
        return res.status(422).json({
          validation: {
            body: { message: "Name is required", keys: ["Name"] }
          }
        });
      }

      if (Name.length > 120) {
        return res.status(422).json({
          validation: {
            body: { message: "Name too long", keys: ["Name"] }
          }
        });
      }

      const result = db
        .prepare("INSERT INTO artists (Name) VALUES (?)")
        .run(Name.trim());

      res.status(201).json({ lastInsertRowid: result.lastInsertRowid });

    } catch (err) {
      console.error("POST /api/artists error:", err);
      res.status(500).json({ error: "Failed to create artist" });
    }
  });

  // UPDATE ARTIST (PATCH)
  router.patch("/:id", (req, res) => {
    try {
      const id = req.params.id;
      const { Name } = req.body;

      const existing = db
        .prepare("SELECT * FROM artists WHERE ArtistId = ?")
        .get(id);

      if (!existing) {
        return res.status(404).json({ error: "Artist not found" });
      }

      if (!Name || Name.trim() === "") {
        return res.status(422).json({
          validation: {
            body: { message: "Name is required", keys: ["Name"] }
          }
        });
      }

      if (Name.length > 120) {
        return res.status(422).json({
          validation: {
            body: { message: "Name too long", keys: ["Name"] }
          }
        });
      }

      db.prepare("UPDATE artists SET Name = ? WHERE ArtistId = ?")
        .run(Name.trim(), id);

      res.status(204).send();

    } catch (err) {
      console.error("PATCH /api/artists/:id error:", err);
      res.status(500).json({ error: "Failed to update artist" });
    }
  });

  
  // DELETE ARtist
  router.delete("/:id", (req, res) => {
    try {
      const id = req.params.id;

      const result = db
        .prepare("DELETE FROM artists WHERE ArtistId = ?")
        .run(id);

      if (result.changes === 0) {
        return res.status(404).json({ error: "Artist not found" });
      }

      res.status(204).send();

    } catch (err) {
      console.error("DELETE /api/artists/:id error:", err);
      res.status(500).json({ error: "Failed to delete artist" });
    }
  });



  router.get("/search/:term", (req, res) => {
    try {
      const term = req.params.term;

      const rows = db.prepare(
        `
        SELECT ArtistId, Name
        FROM artists
        WHERE LOWER(Name) LIKE LOWER('%' || ? || '%')
        ORDER BY Name
        `
      ).all(term);

      res.json(rows);

    } catch (err) {
      console.error("GET /api/artists/search error:", err);
      res.status(500).json({ error: "Search failed" });
    }
  });

  return router;
}
