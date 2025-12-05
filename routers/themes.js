import express from "express";

export default function themesRouter(db) {
  const router = express.Router();

  router.get("/", (req, res) => {
    try {
      const rows = db.prepare("SELECT id, href, integrity, theme FROM themes").all();
      res.json(rows);
    } catch (err) {
      console.error("GET /api/themes error:", err);
      res.status(500).json({ error: "Failed to fetch themes" });
    }
  });

  return router;
}
