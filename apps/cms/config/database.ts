// Same PostgreSQL instance as the app, separate database (spec §4.1).
export default ({ env }) => ({
  connection: {
    client: 'postgres',
    connection: {
      connectionString: env('CMS_DATABASE_URL', 'postgresql://korzen:korzen@localhost:5433/korzen_cms'),
      ssl: env.bool('DATABASE_SSL', false) && { rejectUnauthorized: false },
    },
    pool: { min: 0, max: 5 },
  },
});
