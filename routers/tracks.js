import express from "express";

export default function tracksRouter(db) {
  const router = express.Router();

  // GET all tracks
  router.get("/", (req, res) => {
    try {
      const tracks = db.prepare(`
        SELECT TrackId, Name, AlbumId, MediaTypeId, Composer, Milliseconds
        FROM tracks
        ORDER BY Name
      `).all();

      res.json(tracks);
    } catch (err) {
      console.error("GET /api/tracks error:", err);
      res.status(500).json({ error: "Failed to fetch tracks" });
    }
  });

  // GET tracks for a specific album
  router.get("/album/:albumId", (req, res) => {
    try {
      const albumId = req.params.albumId;

      const albumExists = db.prepare(`
        SELECT AlbumId FROM albums WHERE AlbumId = ?
      `).get(albumId);

      if (!albumExists) {
        return res.status(404).json({ error: "Album not found" });
      }

      const rows = db.prepare(`
        SELECT TrackId, Name, MediaTypeId, Composer, Milliseconds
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

  // GET single track by ID
  router.get("/:id", (req, res) => {
    try {
      const id = req.params.id;

      const track = db.prepare(`
        SELECT TrackId, Name, AlbumId, MediaTypeId, Composer, Milliseconds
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

  // CREATE a new track
  router.post("/", (req, res) => {
    try {
      const { Name, AlbumId, MediaTypeId, Milliseconds, Composer } = req.body;

      if (!Name || Name.trim() === "") {
        return res.status(422).json({
          validation: {
            body: { message: "Track name is required", keys: ["Name"] }
          }
        });
      }

      if (Name.length > 200) {
        return res.status(422).json({
          validation: {
            body: { message: "Name must be 200 characters or less", keys: ["Name"] }
          }
        });
      }

      if (!AlbumId) {
        return res.status(422).json({
          validation: {
            body: { message: "AlbumId is required", keys: ["AlbumId"] }
          }
        });
      }

      if (!MediaTypeId) {
        return res.status(422).json({
          validation: {
            body: { message: "MediaTypeId is required", keys: ["MediaTypeId"] }
          }
        });
      }

      if (!Milliseconds) {
        return res.status(422).json({
          validation: {
            body: { message: "Milliseconds is required", keys: ["Milliseconds"] }
          }
        });
      }

      const stmt = db.prepare(`
        INSERT INTO tracks (Name, AlbumId, MediaTypeId, Milliseconds, Composer)
        VALUES (?, ?, ?, ?, ?)
      `);

      const result = stmt.run(
        Name.trim(),
        AlbumId,
        MediaTypeId,
        Milliseconds,
        Composer || null
      );

      res.status(201).json({ lastInsertRowid: result.lastInsertRowid });

    } catch (err) {
      console.error("POST /api/tracks error:", err);
      res.status(500).json({ error: "Failed to create track" });
    }
  });

  // UPDATE a track
  router.patch("/:id", (req, res) => {
  try {
    const id = req.params.id;
    const { Name, AlbumId, MediaTypeId, Milliseconds, Composer } = req.body;

    const existing = db.prepare(`
      SELECT * FROM tracks WHERE TrackId = ?
    `).get(id);

    if (!existing) {
      return res.status(404).json({ error: "Track not found" });
    }

    const updatedName = Name ?? existing.Name;
    const updatedAlbum = AlbumId ?? existing.AlbumId;
    const updatedMedia = MediaTypeId ?? existing.MediaTypeId;
    const updatedMillis = Milliseconds ?? existing.Milliseconds;
    const updatedComposer = Composer ?? existing.Composer;

    db.prepare(`
      UPDATE tracks
      SET Name = ?, AlbumId = ?, MediaTypeId = ?, Milliseconds = ?, Composer = ?
      WHERE TrackId = ?
    `).run(
      updatedName,
      updatedAlbum,
      updatedMedia,
      updatedMillis,
      updatedComposer,
      id
    );

    res.status(204).send();

  } catch (err) {
    console.error("PATCH /api/tracks/:id error:", err);
    res.status(500).json({ error: "Failed to update track" });
  }
});




  // DELETE a track
  router.delete("/:id", (req, res) => {
    try {
      const id = req.params.id;

      const result = db.prepare(`
        DELETE FROM tracks WHERE TrackId = ?
      `).run(id);

      if (result.changes === 0) {
        return res.status(404).json({ error: "Track not found" });
      }

      res.status(204).send();

    } catch (err) {
      console.error("DELETE /api/tracks/:id error:", err);
      res.status(500).json({ error: "Failed to delete track" });
    }
  });

  return router;
}
