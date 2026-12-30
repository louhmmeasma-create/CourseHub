export type CourseType = 'ONLINE' | 'INPERSON' | 'HYBRID';
export interface CourseData { title: string; type: CourseType; instructorId: number; capacity: number; durationH: number; features: string[]; }

// ABSTRACT FACTORY : familles compatibles (support + évaluation)
export interface ComponentFactory { delivery(): string; assessment(): string; }
class OnlineKit implements ComponentFactory { delivery() { return 'Vidéos'; } assessment() { return 'QCM en ligne'; } }
class InPersonKit implements ComponentFactory { delivery() { return 'Salle'; } assessment() { return 'Examen sur table'; } }
class HybridKit implements ComponentFactory { delivery() { return 'Vidéos et salle'; } assessment() { return 'Projet'; } }

// FACTORY : création centralisée selon le type
export class CourseFactory {
  static kit(type: CourseType): ComponentFactory {
    return { ONLINE: new OnlineKit(), INPERSON: new InPersonKit(), HYBRID: new HybridKit() }[type];
  }
}

// PROTOTYPE : duplication d'un cours existant
export class CoursePrototype {
  constructor(public data: CourseData) {}
  clone(changes: Partial<CourseData> = {}) { return new CoursePrototype({ ...structuredClone(this.data), ...changes }); }
}

// BUILDER : construction étape par étape
export class CourseBuilder {
  private d: CourseData = { title: '', type: 'ONLINE', instructorId: 0, capacity: 30, durationH: 10, features: [] };
  title(t: string) { this.d.title = t; return this; }
  type(t: CourseType) { this.d.type = t; const k = CourseFactory.kit(t); this.d.features = [k.delivery(), k.assessment()]; return this; }
  instructor(id: number) { this.d.instructorId = id; return this; }
  capacity(n: number) { this.d.capacity = n; return this; }
  duration(h: number) { this.d.durationH = h; return this; }
  build() {
    if (!this.d.title || !this.d.instructorId) throw new Error('Titre et formateur requis');
    return new CoursePrototype(this.d);
  }
}
