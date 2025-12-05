import express from "express";

export default function tracksRouter(db) {
  const router = express.Router();

  // 1. GET all tracks
  router.get("/", (req, res) => {
    try {
      const tracks = db.prepare(`
        SELECT TrackId, Name, AlbumId, Composer, Milliseconds
        FROM tracks
        ORDER BY Name
      `).all();

      res.json(tracks);
    } catch (err) {
      console.error("GET /api/tracks error:", err);
      res.status(500).json({ error: "Failed to fetch tracks" });
    }
  });


  // 2. GET media types (REQUIRED by Create Track)
  router.get("/mediatypes", (req, res) => {
    try {
      const rows = db.prepare(`
        SELECT MediaTypeId, Name
        FROM media_types
        ORDER BY Name
      `).all();

      res.json(rows);
    } catch (err) {
      console.error("GET /api/tracks/mediatypes error:", err);
      res.status(500).json({ error: "Failed to fetch media types" });
    }
  });



  // 4. GET tracks for a specific album
  router.get("/album/:albumId", (req, res) => {
    try {
      const albumId = req.params.albumId;

      const rows = db.prepare(`
        SELECT TrackId, Name, Composer, Milliseconds
        FROM tracks
        WHERE AlbumId = ?
        ORDER BY Name
      `).all(albumId);

      res.json(rows);
    } catch (err) {
      console.error("GET /api/tracks/album/:id error:", err);
      res.status(500).json({ error: "Failed to fetch album tracks" });
    }
  });


  // 5. GET one track
  router.get("/:id", (req, res) => {
    try {
      const id = req.params.id;

      const track = db.prepare(`
        SELECT TrackId, Name, AlbumId, Composer, Milliseconds
        FROM tracks
        WHERE TrackId = ?
      `).get(id);

      if (!track) {
        return res.status(404).json({ error: "Track not found" });
      }

      res.json(track);
    } catch (err) {
      console.error("GET /api/tracks/:id error:", err);
      res.status(500).json({ error: "Failed to fetch track" });
    }
  });


  // 6. CREATE a new track (REQUIRED)
  router.post("/", (req, res) => {
    try {
      const {
        Name,
        AlbumId,
        MediaTypeId,
        GenreId,
        Composer,
        Milliseconds,
        Bytes,
        UnitPrice
      } = req.body;

      if (!Name || Name.trim() === "") {
        return res.status(422).json({
          validation: { message: "Track name is required", keys: ["Name"] }
        });
      }

      const stmt = db.prepare(`
        INSERT INTO tracks
        (Name, AlbumId, MediaTypeId, GenreId, Composer, Milliseconds, Bytes, UnitPrice)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const result = stmt.run(
        Name.trim(),
        AlbumId || null,
        MediaTypeId || null,
        GenreId || null,
        Composer || null,
        Milliseconds || null,
        Bytes || null,
        UnitPrice || 0.99
      );

      res.status(201).json({ TrackId: result.lastInsertRowid });

    } catch (err) {
      console.error("POST /api/tracks error:", err);
      res.status(500).json({ error: "Failed to create track" });
    }
  });

  return router;
}
