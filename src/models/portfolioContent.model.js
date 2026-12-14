import pool from '../config/db.js';

class PortfolioContent {
  static async get() {
    const { rows } = await pool.query('SELECT content FROM portfolio_content WHERE id = 1');
    return rows[0]?.content;
  }

  static async update(content) {
    const { rows } = await pool.query(
      'UPDATE portfolio_content SET content = $1::jsonb, updated_at = NOW() WHERE id = 1 RETURNING content, updated_at',
      [JSON.stringify(content)]
    );
    return rows[0];
  }

  static async updateEducation(education) {
    const { rows } = await pool.query(
      "UPDATE portfolio_content SET content = jsonb_set(content, '{education}', $1::jsonb, true), updated_at = NOW() WHERE id = 1 RETURNING content, updated_at",
      [JSON.stringify(education)]
    );
    return rows[0];
  }
}

export default PortfolioContent;
