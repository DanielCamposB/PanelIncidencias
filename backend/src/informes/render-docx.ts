import {
  AlignmentType, BorderStyle, Document, Footer, ImageRun, PageBreak, PageNumber, Packer, Paragraph, ShadingType,
  Table, TableCell, TableRow, TextRun, WidthType,
} from 'docx';
import { Block } from './bloques';

const AZUL = '0747A6';
const GRIS = '6B778C';
const borde = { style: BorderStyle.SINGLE, size: 4, color: 'DFE1E6' };
const bordes = { top: borde, bottom: borde, left: borde, right: borde };

const texto = (t: string, o: { bold?: boolean; color?: string; size?: number } = {}) =>
  new TextRun({ text: t, bold: o.bold, color: o.color, size: o.size, font: 'Calibri' });

const parrafos = (t: string, o: { muted?: boolean } = {}) =>
  (t || '').split(/\r?\n/).map((l) => new Paragraph({ spacing: { after: 60 }, children: [texto(l, { color: o.muted ? GRIS : undefined, size: 21 })] }));

const celda = (t: string, w: number, o: { head?: boolean; bold?: boolean; fill?: string } = {}) =>
  new TableCell({
    width: { size: w, type: WidthType.PERCENTAGE },
    borders: bordes,
    margins: { top: 50, bottom: 50, left: 90, right: 90 },
    shading: o.head ? { type: ShadingType.CLEAR, fill: AZUL, color: 'auto' } : o.fill ? { type: ShadingType.CLEAR, fill: o.fill, color: 'auto' } : undefined,
    children: [new Paragraph({ children: [texto(t, { bold: o.head || o.bold, color: o.head ? 'FFFFFF' : undefined, size: 19 })] })],
  });

export async function renderDocx(bloques: Block[], pie: string): Promise<Buffer> {
  const hijos: (Paragraph | Table)[] = [];
  for (const b of bloques) {
    switch (b.t) {
      case 'title':
        hijos.push(
          new Paragraph({ spacing: { after: 80 }, children: [texto(b.text, { bold: true, size: 44, color: AZUL })] }),
          new Paragraph({
            spacing: { after: 280 },
            border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: AZUL, space: 6 } },
            children: [texto(b.sub || '', { color: GRIS, size: 24 })],
          }),
        );
        break;
      case 'h1':
        hijos.push(new Paragraph({ spacing: { before: 280, after: 120 }, keepNext: true, children: [texto(b.text, { bold: true, size: 30, color: AZUL })] }));
        break;
      case 'h2':
        hijos.push(new Paragraph({ spacing: { before: 200, after: 80 }, keepNext: true, children: [texto(b.text, { bold: true, size: 23, color: '172B4D' })] }));
        break;
      case 'p':
        hijos.push(...parrafos(b.text, { muted: b.muted }));
        break;
      case 'kv': {
        const filas: TableRow[] = [];
        for (let i = 0; i < b.rows.length; i += 2) {
          const a = b.rows[i], c = b.rows[i + 1];
          filas.push(new TableRow({
            children: [
              celda(a[0], 17, { bold: true, fill: 'F4F5F7' }), celda(a[1], 33),
              celda(c?.[0] || '', 17, { bold: true, fill: c ? 'F4F5F7' : undefined }), celda(c?.[1] || '', 33),
            ],
          }));
        }
        hijos.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: filas }), new Paragraph({ children: [] }));
        break;
      }
      case 'table': {
        const w = b.widths || b.head.map(() => 100 / b.head.length);
        hijos.push(new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({ tableHeader: true, children: b.head.map((h, i) => celda(h, w[i], { head: true })) }),
            ...b.rows.map((r) => new TableRow({ cantSplit: true, children: r.map((c, i) => celda(c, w[i])) })),
          ],
        }), new Paragraph({ children: [] }));
        break;
      }
      case 'bars': {
        const max = Math.max(1, ...b.rows.map((r) => r[1]));
        hijos.push(new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: b.rows.map(([k, v]) => new TableRow({
            children: [celda(k, 28), celda('█'.repeat(Math.max(1, Math.round((v / max) * 30))) + '  ' + v, 72)],
          })),
        }), new Paragraph({ children: [] }));
        break;
      }
      case 'img': {
        const ancho = Math.min(480, b.w), alto = Math.round((b.h / b.w) * ancho);
        const tope = Math.min(1, 520 / alto);
        hijos.push(
          new Paragraph({ keepNext: true, children: [new ImageRun({ type: b.ext, data: b.data, transformation: { width: Math.round(ancho * tope), height: Math.round(alto * tope) } })] }),
          new Paragraph({ spacing: { after: 160 }, children: [texto(b.caption, { color: GRIS, size: 17 })] }),
        );
        break;
      }
      case 'pagebreak':
        hijos.push(new Paragraph({ children: [new PageBreak()] }));
        break;
    }
  }
  const doc = new Document({
    creator: 'Panel de Incidencias QA',
    sections: [{
      properties: { page: { margin: { top: 1000, bottom: 1000, left: 1000, right: 1000 } } },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              texto(pie + '  ·  Página ', { color: GRIS, size: 16 }),
              new TextRun({ children: [PageNumber.CURRENT], color: GRIS, size: 16 }),
              texto(' de ', { color: GRIS, size: 16 }),
              new TextRun({ children: [PageNumber.TOTAL_PAGES], color: GRIS, size: 16 }),
            ],
          })],
        }),
      },
      children: hijos,
    }],
  });
  return Packer.toBuffer(doc);
}
