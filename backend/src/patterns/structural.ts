import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';

// ADAPTER : adapte un service externe (simulé) à notre interface
export class ExternalMailer { sendMail(p: { to: string; body: string }) { console.log('[mail simulé]', p.to, p.body); } }
export interface Notifier { send(to: string, message: string): void; }
export class MailAdapter implements Notifier {
  constructor(private m = new ExternalMailer()) {}
  send(to: string, body: string) { this.m.sendMail({ to, body }); }
}

// COMPOSITE : Cours → Modules → Leçons
export interface Content { title: string; count(): number; done(): number; children(): Content[]; }
export class Lesson implements Content {
  constructor(public title: string, private completed = false) {}
  count() { return 1; } done() { return this.completed ? 1 : 0; } children() { return []; }
}
export class Group implements Content {
  private items: Content[] = [];
  constructor(public title: string) {}
  add(c: Content) { this.items.push(c); return this; }
  count(): number { return this.items.reduce((s, c) => s + c.count(), 0); }
  done(): number { return this.items.reduce((s, c) => s + c.done(), 0); }
  children() { return this.items; }
}

// BRIDGE : certificat (abstraction) séparé du format (implémentation)
export interface CertificatePayload {
  number: string;
  student: string;
  course: string;
  instructor: string;
  issuedDate: string;
}

export interface Renderer {
  mime: string;
  render(lines: string[], payload?: CertificatePayload): Promise<Buffer>;
}

export class HtmlRenderer implements Renderer {
  mime = 'text/html';
  async render(l: string[]) {
    const esc = (s: string) => s.replace(/[&<>"]/g, ch => `&#${ch.charCodeAt(0)};`);
    return Buffer.from(`<meta charset="utf-8">${l.map(x => `<h2>${esc(x)}</h2>`).join('')}`);
  }
}

export class PdfRenderer implements Renderer {
  mime = 'application/pdf';
  render(l: string[], payload?: CertificatePayload) {
    return new Promise<Buffer>(ok => {
      const d = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 48 });
      const parts: Buffer[] = [];
      d.on('data', p => parts.push(p)).on('end', () => ok(Buffer.concat(parts)));

      if (!payload) {
        l.forEach(x => d.fontSize(22).text(x, { align: 'center' }).moveDown());
        d.end();
        return;
      }

      const w = d.page.width;
      const h = d.page.height;

      // Fond crème & bordures burgundy / beige
      d.rect(0, 0, w, h).fill('#FAF9F7');
      d.lineWidth(3).strokeColor('#713451').rect(24, 24, w - 48, h - 48).stroke();
      d.lineWidth(1).strokeColor('#D8B56A').rect(34, 34, w - 68, h - 68).stroke();

      // Logo AZULE
      const here = path.dirname(fileURLToPath(import.meta.url));
      const logoCandidates = [
        path.resolve(here, '../../../frontend/public/azule-logo.png'),
        path.resolve(process.cwd(), '../frontend/public/azule-logo.png'),
        path.resolve(process.cwd(), 'frontend/public/azule-logo.png'),
      ];
      const logoPath = logoCandidates.find(p => fs.existsSync(p));
      if (logoPath) {
        d.image(logoPath, w / 2 - 28, 52, { fit: [56, 56], align: 'center' });
      }

      d.fillColor('#713451').font('Helvetica-Bold').fontSize(13).text('AZULE', 0, 114, { align: 'center', characterSpacing: 4 });
      d.fillColor('#241F25').font('Times-Bold').fontSize(30).text('CERTIFICAT DE RÉUSSITE', 0, 144, { align: 'center' });
      d.fillColor('#665E68').font('Helvetica').fontSize(13).text('Décerné avec fierté à', 0, 194, { align: 'center' });

      d.fillColor('#57243F').font('Times-Bold').fontSize(28).text(payload.student, 60, 222, { width: w - 120, align: 'center' });

      d.moveTo(w / 2 - 120, 266).lineTo(w / 2 + 120, 266).lineWidth(1).strokeColor('#D8B56A').stroke();

      d.fillColor('#665E68').font('Helvetica').fontSize(13).text('Pour avoir complété avec succès la formation', 0, 286, { align: 'center' });
      d.fillColor('#241F25').font('Times-Bold').fontSize(22).text(payload.course, 72, 314, { width: w - 144, align: 'center' });

      // Métadonnées en pied de certificat
      const footerY = h - 126;
      d.fillColor('#665E68').font('Helvetica').fontSize(11).text('FORMATEUR', 80, footerY, { width: 200, align: 'center' });
      d.fillColor('#241F25').font('Helvetica-Bold').fontSize(13).text(payload.instructor, 80, footerY + 18, { width: 200, align: 'center' });

      d.fillColor('#665E68').font('Helvetica').fontSize(11).text("DATE D'OBTENTION", w / 2 - 100, footerY, { width: 200, align: 'center' });
      d.fillColor('#241F25').font('Helvetica-Bold').fontSize(13).text(payload.issuedDate, w / 2 - 100, footerY + 18, { width: 200, align: 'center' });

      d.fillColor('#665E68').font('Helvetica').fontSize(11).text('IDENTIFIANT UNIQUE', w - 280, footerY, { width: 200, align: 'center' });
      d.fillColor('#713451').font('Helvetica-Bold').fontSize(13).text(payload.number, w - 280, footerY + 18, { width: 200, align: 'center' });

      d.end();
    });
  }
}

export class Certificate {
  constructor(private r: Renderer) {}
  export(number: string, student: string, course: string, instructor = 'Azule', issuedDate = new Date().toLocaleDateString('fr-FR')) {
    const payload: CertificatePayload = { number, student, course, instructor, issuedDate };
    return this.r.render(
      ['Certificat Azule', student, course, `Formateur : ${instructor}`, `N° ${number}`, issuedDate],
      payload
    );
  }
}

// DECORATOR : options ajoutées sans modifier le cours
export interface Offer { features(): string[]; }
export class BaseOffer implements Offer { constructor(private f: string[]) {} features() { return this.f; } }
abstract class OfferDecorator implements Offer { constructor(protected o: Offer) {} features() { return this.o.features(); } }
export class Mentoring extends OfferDecorator { features() { return [...super.features(), 'Mentorat']; } }
export class PrioritySupport extends OfferDecorator { features() { return [...super.features(), 'Support prioritaire']; } }
