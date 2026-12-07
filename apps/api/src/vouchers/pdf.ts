import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatMoney } from '@korzen/money';
import type { VoucherTemplate } from '@korzen/contracts';

/** Fonts with Polish glyphs (Latin Extended) — PDF standard fonts lack ą/ę/ł etc. */
function fontsDir(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  for (const candidate of [
    resolve(here, '../../assets/fonts'),
    resolve(here, '../assets/fonts'),
    resolve(process.cwd(), 'assets/fonts'),
  ]) {
    if (existsSync(resolve(candidate, 'Inter_400Regular.ttf'))) return candidate;
  }
  throw new Error('Voucher fonts not found (apps/api/assets/fonts)');
}

export interface VoucherPdfInput {
  code: string;
  amount: number;
  expiresAt: Date;
  template: VoucherTemplate;
  recipientName: string | null;
  dedication: string | null;
  lang: 'pl' | 'en';
}

/** A5 voucher with a QR code containing the voucher code (scanned in the staff panel). */
export async function renderVoucherPdf(v: VoucherPdfInput): Promise<Buffer> {
  const dir = fontsDir();
  const qr = await QRCode.toBuffer(v.code, { errorCorrectionLevel: 'M', margin: 1, width: 300 });
  const doc = new PDFDocument({
    size: 'A5',
    layout: 'landscape',
    margin: 0,
    info: { Title: `Voucher Korzeń ${v.code.slice(-4)}` },
  });
  doc.registerFont('body', resolve(dir, 'Inter_400Regular.ttf'));
  doc.registerFont('bold', resolve(dir, 'Inter_600SemiBold.ttf'));
  doc.registerFont('serif', resolve(dir, 'Fraunces_600SemiBold.ttf'));

  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((res) => doc.on('end', () => res(Buffer.concat(chunks))));

  const { background, foreground, accent } = v.template.colors;
  const W = doc.page.width;
  const H = doc.page.height;
  const t =
    v.lang === 'pl'
      ? {
          title: 'Voucher podarunkowy',
          forWhom: 'Dla',
          valid: 'Ważny do',
          code: 'Kod',
          note: 'Do wykorzystania online i na miejscu, wielokrotnie, do wyczerpania salda.',
        }
      : {
          title: 'Gift voucher',
          forWhom: 'For',
          valid: 'Valid until',
          code: 'Code',
          note: 'Use online or on site, multiple times until the balance runs out.',
        };

  doc.rect(0, 0, W, H).fill(background);
  doc.rect(0, H - 14, W, 14).fill(accent);
  doc.fillColor(foreground).font('serif').fontSize(30).text('Korzeń', 40, 36);
  doc
    .font('body')
    .fontSize(11)
    .text('kuchnia roślinna · ul. Przykładowa 12, Warszawa', 40, 74, { width: 320 });
  doc
    .font('bold')
    .fontSize(14)
    .fillColor(accent)
    .text(t.title.toUpperCase(), 40, 120, { characterSpacing: 1.5 });
  doc.fillColor(foreground).font('serif').fontSize(52).text(formatMoney(v.amount, v.lang), 40, 142);
  let y = 214;
  if (v.recipientName) {
    doc.font('body').fontSize(13).text(`${t.forWhom}: ${v.recipientName}`, 40, y);
    y += 22;
  }
  if (v.dedication) {
    doc
      .font('body')
      .fontSize(12)
      .text(`„${v.dedication}”`, 40, y, { width: 330, height: 60, ellipsis: true });
    y += 64;
  }
  doc
    .font('body')
    .fontSize(11)
    .text(`${t.valid}: ${v.expiresAt.toISOString().slice(0, 10)}`, 40, H - 92);
  doc
    .font('body')
    .fontSize(9)
    .text(t.note, 40, H - 74, { width: 330 });

  const qrSize = 150;
  const qrX = W - qrSize - 48;
  doc.roundedRect(qrX - 12, 64, qrSize + 24, qrSize + 70, 14).fill('#FFFFFF');
  doc.image(qr, qrX, 76, { width: qrSize, height: qrSize });
  doc
    .fillColor('#1E1E1C')
    .font('body')
    .fontSize(9)
    .text(t.code, qrX, 76 + qrSize + 8, { width: qrSize, align: 'center' });
  doc
    .font('bold')
    .fontSize(13)
    .text(v.code, qrX - 6, 76 + qrSize + 22, { width: qrSize + 12, align: 'center' });
  doc.end();
  return done;
}
