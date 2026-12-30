export const PHOTO_SECTIONS = ['guardrail', 'c-channel', 'modular-tank', 'cable-tray', 'galvanizing', 'projects', 'light-pole', 'camera-pole', 'greenhouse', 'steel-structure', 'shipping', 'export']

export async function ensurePhotoTable(env) {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS site_photos (
      id TEXT PRIMARY KEY,
      section TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      data TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`
  ).run()
}
