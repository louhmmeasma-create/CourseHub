// Démonstration des patterns sans Oracle : npm run demo (le Singleton ne se connecte pas)
import { Database } from './config/database.js';
import { CourseBuilder } from './patterns/creational.js';
import * as S from './patterns/structural.js';
import * as B from './patterns/behavioural.js';

console.log('Singleton', Database.get() === Database.get());
const a = new CourseBuilder().title('Java').type('HYBRID').instructor(2).build(); // Builder + Factory + Abstract Factory
console.log('Builder', a.data);
console.log('Prototype', a.clone({ title: 'Java S2' }).data.title);
new S.MailAdapter().send('a@b.test', 'Adapter');
const root = new S.Group('Java').add(new S.Group('M1').add(new S.Lesson('L1', true)).add(new S.Lesson('L2')));
console.log('Composite + Strategy', new B.LessonBased().compute(root), new B.ModuleWeighted().compute(root));
console.log('Iterator', [...new B.LessonIterator(root)].map(x => x.title));
console.log('Decorator', new S.Mentoring(new S.BaseOffer(['Vidéos'])).features());
console.log('State', B.stateOf('PENDING').approve());
const bus = new B.EventBus(); bus.subscribe(e => console.log('Observer', e.message)); await bus.publish({ userId: 1, message: 'ok' });
console.log('Bridge', (await new S.Certificate(new S.HtmlRenderer()).export('CH-1', 'Yassine', 'Java')).toString());
// Facade : voir src/facade.ts (nécessite Oracle)
