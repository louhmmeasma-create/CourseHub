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
export interface Renderer { mime: string; render(lines: string[]): Promise<Buffer>; }
export class HtmlRenderer implements Renderer {
  mime = 'text/html';
  async render(l: string[]) {
    const esc = (s: string) => s.replace(/[&<>"]/g, ch => `&#${ch.charCodeAt(0)};`);
    return Buffer.from(`<meta charset="utf-8">${l.map(x => `<h2>${esc(x)}</h2>`).join('')}`);
  }
}
export class PdfRenderer implements Renderer {
  mime = 'application/pdf';
  render(l: string[]) {
    return new Promise<Buffer>(ok => {
      const d = new PDFDocument({ layout: 'landscape' }), parts: Buffer[] = [];
      d.on('data', p => parts.push(p)).on('end', () => ok(Buffer.concat(parts)));
      l.forEach(x => d.fontSize(22).text(x, { align: 'center' }).moveDown()); d.end();
    });
  }
}
export class Certificate {
  constructor(private r: Renderer) {}
  export(number: string, student: string, course: string) {
    return this.r.render(['Certificat Azule', student, course, `N° ${number}`, new Date().toLocaleDateString('fr-FR')]);
  }
}

// DECORATOR : options ajoutées sans modifier le cours
export interface Offer { features(): string[]; }
export class BaseOffer implements Offer { constructor(private f: string[]) {} features() { return this.f; } }
abstract class OfferDecorator implements Offer { constructor(protected o: Offer) {} features() { return this.o.features(); } }
export class Mentoring extends OfferDecorator { features() { return [...super.features(), 'Mentorat']; } }
export class PrioritySupport extends OfferDecorator { features() { return [...super.features(), 'Support prioritaire']; } }
