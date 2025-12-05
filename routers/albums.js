import express from "express";

export default function albumsRouter(db) {
  const router = express.Router();

  // 1. GET /api/albums/:id/tracks (must come first)
  router.get("/:id/tracks", (req, res) => {
    try {
      const id = req.params.id;

      const exists = db.prepare(`
        SELECT AlbumId FROM albums WHERE AlbumId = ?
      `).get(id);

      if (!exists) {
        return res.status(404).json({ error: "Album not found" });
      }

      const tracks = db.prepare(`
        SELECT TrackId, Name, Composer, Milliseconds, Bytes, UnitPrice
        FROM tracks
        WHERE AlbumId = ?
        ORDER BY Name
      `).all(id);

      res.status(200).json(tracks);

    } catch (err) {
      console.error("GET /api/albums/:id/tracks ERROR:", err);
      res.status(500).json({ error: "Failed to fetch tracks" });
    }
  });

  // 2. GET /api/albums/:id (single album)
  router.get("/:id", (req, res) => {
    try {
      const id = req.params.id;

      const album = db.prepare(`
        SELECT AlbumId, Title, ArtistId, ReleaseYear, AlbumArt
        FROM albums
        WHERE AlbumId = ?
      `).get(id);

      if (!album) {
        return res.status(404).json({ error: "Album not found" });
      }

      res.status(200).json(album);

    } catch (err) {
      console.error("GET /api/albums/:id ERROR:", err);
      res.status(500).json({ error: "Failed to fetch album" });
    }
  });

  // 3. POST /api/albums
  router.post("/", (req, res) => {
    try {
      const { Title, ArtistId, ReleaseYear, AlbumArt } = req.body;

      if (!Title || Title.trim() === "") {
        return res.status(422).json({
          validation: { body: { message: "Title is required", keys: ["Title"] } }
        });
      }

      if (Title.length > 120) {
        return res.status(422).json({
          validation: { body: { message: "Title must be 120 characters or less", keys: ["Title"] } }
        });
      }

      const result = db.prepare(`
        INSERT INTO albums (Title, ArtistId, ReleaseYear, AlbumArt)
        VALUES (?, ?, ?, ?)
      `).run(
        Title.trim(),
        ArtistId || null,
        ReleaseYear || null,
        AlbumArt || null
      );

      res.status(201).json({ lastInsertRowid: result.lastInsertRowid });

    } catch (err) {
      console.error("POST /api/albums ERROR:", err);
      res.status(500).json({ error: "Failed to create album" });
    }
  });

  // 4. PATCH /api/albums/:id
  router.patch("/:id", (req, res) => {
    try {
      const id = req.params.id;
      const { Title, ReleaseYear, ArtistId, AlbumArt } = req.body;

      const existing = db.prepare("SELECT * FROM albums WHERE AlbumId = ?").get(id);

      if (!existing) {
        return res.status(404).json({ error: "Album not found" });
      }

      db.prepare(`
        UPDATE albums
        SET Title = ?, ReleaseYear = ?, ArtistId = ?, AlbumArt = ?
        WHERE AlbumId = ?
      `).run(
        Title ?? existing.Title,
        ReleaseYear ?? existing.ReleaseYear,
        ArtistId ?? existing.ArtistId,
        AlbumArt ?? existing.AlbumArt,
        id
      );

      res.status(204).send();

    } catch (err) {
      console.error("PATCH /api/albums/:id ERROR:", err);
      res.status(500).json({ error: "Failed to update album" });
    }
  });

  // 5. DELETE /api/albums/:id
  router.delete("/:id", (req, res) => {
    try {
      const id = req.params.id;

      const result = db.prepare("DELETE FROM albums WHERE AlbumId = ?").run(id);

      if (result.changes === 0) {
        return res.status(404).json({ error: "Album not found" });
      }

      res.status(204).send();

    } catch (err) {
      console.error("DELETE /api/albums/:id ERROR:", err);
      res.status(500).json({ error: "Failed to delete album" });
    }
  });

  return router;
}
