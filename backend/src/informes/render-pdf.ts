import PDFDocument from 'pdfkit';
import { Block } from './bloques';

const AZUL = '#0747A6';
const GRIS = '#6B778C';
const TEXTO = '#172B4D';
const M = 50;

export function renderPdf(bloques: Block[], pie: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: M, bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const ancho = doc.page.width - M * 2;
    const limite = () => doc.page.height - M - 20;
    const asegurar = (alto: number) => { if (doc.y + alto > limite()) doc.addPage(); };

    const tabla = (head: string[], filas: string[][], pesos: number[]) => {
      const total = pesos.reduce((a, b) => a + b, 0);
      const w = pesos.map((p) => (p / total) * ancho);
      const pad = 4;
      const fila = (cols: string[], cab: boolean) => {
        doc.font(cab ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5);
        const alto = Math.max(...cols.map((c, i) => doc.heightOfString(c || '', { width: w[i] - pad * 2 }))) + pad * 2;
        if (doc.y + alto > limite()) { doc.addPage(); if (!cab) fila(head, true); }
        const y = doc.y;
        let x = M;
        cols.forEach((c, i) => {
          if (cab) doc.rect(x, y, w[i], alto).fill(AZUL);
          else doc.rect(x, y, w[i], alto).lineWidth(0.5).strokeColor('#DFE1E6').stroke();
          doc.fillColor(cab ? '#FFFFFF' : TEXTO).font(cab ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5)
            .text(c || '', x + pad, y + pad, { width: w[i] - pad * 2 });
          x += w[i];
        });
        doc.x = M; doc.y = y + alto;
      };
      fila(head, true);
      filas.forEach((f) => fila(f, false));
      doc.moveDown(0.8);
    };

    for (const b of bloques) {
      switch (b.t) {
        case 'title':
          doc.fillColor(AZUL).font('Helvetica-Bold').fontSize(22).text(b.text, M, doc.y, { width: ancho });
          doc.fillColor(GRIS).font('Helvetica').fontSize(11).text(b.sub || '', { width: ancho });
          doc.moveDown(0.3).moveTo(M, doc.y).lineTo(M + ancho, doc.y).lineWidth(2).strokeColor(AZUL).stroke();
          doc.moveDown(1);
          break;
        case 'h1':
          asegurar(60); doc.moveDown(0.6);
          doc.fillColor(AZUL).font('Helvetica-Bold').fontSize(15).text(b.text, M, doc.y, { width: ancho });
          doc.moveDown(0.4);
          break;
        case 'h2':
          asegurar(45); doc.moveDown(0.4);
          doc.fillColor(TEXTO).font('Helvetica-Bold').fontSize(11).text(b.text, M, doc.y, { width: ancho });
          doc.moveDown(0.2);
          break;
        case 'p':
          doc.fillColor(b.muted ? GRIS : TEXTO).font('Helvetica').fontSize(10).text(b.text || '—', M, doc.y, { width: ancho });
          doc.moveDown(0.3);
          break;
        case 'kv': {
          const w = [ancho * 0.17, ancho * 0.33, ancho * 0.17, ancho * 0.33];
          for (let i = 0; i < b.rows.length; i += 2) {
            const a = b.rows[i], c = b.rows[i + 1] || ['', ''];
            const cols = [a[0], a[1], c[0], c[1]];
            doc.font('Helvetica').fontSize(9);
            const alto = Math.max(...cols.map((t, j) => doc.heightOfString(t, { width: w[j] - 8 }))) + 8;
            asegurar(alto);
            const y = doc.y;
            let x = M;
            cols.forEach((t, j) => {
              if (j % 2 === 0 && t) doc.rect(x, y, w[j], alto).fill('#F4F5F7');
              doc.rect(x, y, w[j], alto).lineWidth(0.5).strokeColor('#DFE1E6').stroke();
              doc.fillColor(TEXTO).font(j % 2 === 0 ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).text(t, x + 4, y + 4, { width: w[j] - 8 });
              x += w[j];
            });
            doc.x = M; doc.y = y + alto;
          }
          doc.moveDown(0.6);
          break;
        }
        case 'table':
          tabla(b.head, b.rows, b.widths || b.head.map(() => 1));
          break;
        case 'bars': {
          const max = Math.max(1, ...b.rows.map((r) => r[1]));
          for (const [k, v] of b.rows) {
            asegurar(16);
            const y = doc.y;
            doc.fillColor(TEXTO).font('Helvetica').fontSize(9).text(k, M, y, { width: 130 });
            doc.rect(M + 140, y + 1, (ancho - 190) * (v / max), 9).fill(AZUL);
            doc.fillColor(TEXTO).text(String(v), M + 145 + (ancho - 190) * (v / max), y, { width: 40 });
            doc.x = M; doc.y = y + 15;
          }
          doc.moveDown(0.4);
          break;
        }
        case 'img': {
          const maxW = ancho, maxH = 330;
          const esc = Math.min(maxW / b.w, maxH / b.h, 1);
          const w = b.w * esc, h = b.h * esc;
          asegurar(h + 24);
          const y = doc.y;
          doc.image(b.data, M, y, { width: w, height: h });
          doc.rect(M, y, w, h).lineWidth(0.5).strokeColor('#DFE1E6').stroke();
          doc.x = M; doc.y = y + h + 4;
          doc.fillColor(GRIS).font('Helvetica').fontSize(8).text(b.caption, M, doc.y, { width: ancho });
          doc.moveDown(0.8);
          break;
        }
        case 'pagebreak':
          doc.addPage();
          break;
      }
    }

    const rango = doc.bufferedPageRange();
    for (let i = 0; i < rango.count; i++) {
      doc.switchToPage(rango.start + i);
      doc.page.margins.bottom = 0; // evita que el pie provoque una pagina nueva
      doc.fillColor(GRIS).font('Helvetica').fontSize(8)
        .text(`${pie}  ·  Página ${i + 1} de ${rango.count}`, M, doc.page.height - 36, { width: ancho, align: 'center', lineBreak: false });
    }
    doc.end();
  });
}
