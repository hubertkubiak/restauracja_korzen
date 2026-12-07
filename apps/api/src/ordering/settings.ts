import type { Db } from '../db';

const KEY = 'ordering_open';

/** "Przyjmujemy zamówienia" switch (kitchen panel). Defaults to open. */
export async function isOrderingOpen(db: Db): Promise<boolean> {
  const s = await db.appSetting.findUnique({ where: { key: KEY } });
  return s ? s.value === true : true;
}

export async function setOrderingOpen(db: Db, open: boolean): Promise<void> {
  await db.appSetting.upsert({
    where: { key: KEY },
    create: { key: KEY, value: open },
    update: { value: open },
  });
}
