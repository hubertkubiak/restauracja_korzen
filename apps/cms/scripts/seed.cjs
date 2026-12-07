// pnpm seed:cms — fills every content type with the demo data (PL + EN) exported from the API
// seed (apps/api/scripts/export-cms-seed.ts → data/seed.json). Safe to re-run: existing
// documents with the same slug are skipped.
const { compileStrapi, createStrapi } = require('@strapi/strapi');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const seed = JSON.parse(readFileSync(join(__dirname, '../data/seed.json'), 'utf8'));

async function main() {
  const app = await createStrapi(await compileStrapi()).load();
  const docs = (uid) => app.documents(uid);

  async function upsertLocalized(uid, key, pl, en, publish = true) {
    const existing = await docs(uid).findFirst({ filters: { [key]: pl[key] }, locale: 'pl' });
    if (existing) return existing;
    const created = await docs(uid).create({
      data: pl,
      locale: 'pl',
      ...(publish ? { status: 'published' } : {}),
    });
    await docs(uid).update({
      documentId: created.documentId,
      locale: 'en',
      data: en,
      ...(publish ? { status: 'published' } : {}),
    });
    return created;
  }

  async function single(uid, pl, en) {
    let doc = await docs(uid).findFirst({ locale: 'pl' });
    if (doc) await docs(uid).update({ documentId: doc.documentId, locale: 'pl', data: pl });
    else doc = await docs(uid).create({ data: pl, locale: 'pl' });
    if (en) await docs(uid).update({ documentId: doc.documentId, locale: 'en', data: en });
  }

  try {
    const categories = {};
    for (const c of seed.categories) {
      categories[c.pl.slug] = await upsertLocalized(
        'api::menu-category.menu-category',
        'slug',
        c.pl,
        c.en,
      );
    }
    for (const i of seed.items) {
      const cat = categories[i.category];
      await upsertLocalized(
        'api::menu-item.menu-item',
        'slug',
        { ...i.pl, category: cat.documentId },
        { ...i.en, category: cat.documentId },
      );
    }
    for (const l of seed.lunches)
      await upsertLocalized('api::daily-lunch.daily-lunch', 'date', l.pl, l.en, false);
    for (const e of seed.events) await upsertLocalized('api::event.event', 'slug', e.pl, e.en);
    for (const p of seed.pages) await upsertLocalized('api::page.page', 'slug', p.pl, p.en);
    for (const [uid, value] of Object.entries(seed.singles))
      await single(`api::${uid}.${uid}`, value.pl, value.en);
    app.log.info('CMS seed finished');
  } finally {
    await app.destroy();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
