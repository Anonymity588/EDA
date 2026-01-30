import { LucideIcon } from 'lucide-react';
import React from 'react';

export interface ModuleInterface {
  id: string;
  name: string;
  icon: LucideIcon;
  // Component can be a direct component or a lazy loaded one
  component: React.ComponentType | React.LazyExoticComponent<any>;
  order?: number; 
}

class ModuleRegistry {
  private modules: ModuleInterface[] = [];

  register(module: ModuleInterface) {
    this.modules.push(module);
    this.modules.sort((a, b) => (a.order || 99) - (b.order || 99));
  }

  getAll() {
    return this.modules;
  }
}

export const registry = new ModuleRegistry();
