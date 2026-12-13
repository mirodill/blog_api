import pool from '../config/db.js';

export const trackVisit = async (req, res) => {
  try {
    const { visitor_key, session_id, duration_seconds = 0 } = req.body;
    if (!visitor_key || !session_id) {
      return res.status(400).json({ success: false, message: 'Analytics identity is required' });
    }

    const duration = Math.max(0, Math.min(Number(duration_seconds) || 0, 3600));
    await pool.query(
      `INSERT INTO site_analytics_sessions (id, visitor_key, duration_seconds)
       VALUES ($1, $2, $3)
       ON CONFLICT (id) DO UPDATE
       SET duration_seconds = site_analytics_sessions.duration_seconds + EXCLUDED.duration_seconds,
           updated_at = NOW()`,
      [session_id, visitor_key, duration]
    );

    res.status(200).json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getAnalytics = async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        COUNT(DISTINCT visitor_key)::int AS visitors,
        COALESCE(AVG(duration_seconds), 0)::int AS average_seconds
      FROM site_analytics_sessions
    `);

    res.json({
      success: true,
      data: {
        visitors: result.rows[0].visitors,
        average_seconds: result.rows[0].average_seconds,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
