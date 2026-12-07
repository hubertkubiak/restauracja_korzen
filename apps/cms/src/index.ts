/**
 * Bootstrap: Polish + English locales, demo Editor account and the two API tokens used by the
 * Korzeń API (read-only content token, availability token with update rights on menu items).
 * Tokens are created once; their keys are printed to the log on first start.
 */
export default {
  register() {},

  async bootstrap({ strapi }) {
    const locales = strapi.plugin('i18n').service('locales');
    if (!(await locales.findByCode('pl'))) await locales.create({ code: 'pl', name: 'Polish (pl)', isDefault: true });
    if (!(await locales.findByCode('en'))) await locales.create({ code: 'en', name: 'English (en)' });
    await locales.setDefaultLocale({ code: 'pl' });

    // Demo editor (Editor role: content only, no settings/users) — spec §9.
    const editorEmail = 'cms@demo.korzen.test';
    const password = process.env.DEMO_STAFF_PASSWORD;
    const users = strapi.service('admin::user');
    if (password && !(await users.exists({ email: editorEmail }))) {
      const editor = await strapi.service('admin::role').findOne({ code: 'strapi-editor' });
      await users.create({ email: editorEmail, firstname: 'Demo', lastname: 'Editor', password, isActive: true, roles: [editor.id] });
      strapi.log.info(`Created demo editor ${editorEmail}`);
    }

    const tokens = strapi.service('admin::api-token');
    if (!(await tokens.exists({ name: 'korzen-api-read' }))) {
      const t = await tokens.create({ name: 'korzen-api-read', type: 'read-only', lifespan: null, description: 'Korzeń API — content (read-only)' });
      strapi.log.info(`STRAPI_READ_TOKEN=${t.accessKey}`);
    }
    if (!(await tokens.exists({ name: 'korzen-availability' }))) {
      const t = await tokens.create({
        name: 'korzen-availability',
        type: 'custom',
        lifespan: null,
        description: 'Korzeń API — menu item availability (find + update on menu-item only)',
        permissions: ['api::menu-item.menu-item.find', 'api::menu-item.menu-item.update'],
      });
      strapi.log.info(`STRAPI_AVAILABILITY_TOKEN=${t.accessKey}`);
    }
  },
};
