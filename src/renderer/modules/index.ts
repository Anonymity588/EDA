import { MessageSquare, Search, Settings } from 'lucide-react';
import { registry } from './core/registry';
import { ChatModule } from './chat/ChatModule';
import { SearchModule } from './search/SearchModule';
import { SettingsModule } from './settings/SettingsModule';

export function initModules() {
  registry.register({
    id: 'chat',
    name: '对话',
    icon: MessageSquare,
    component: ChatModule,
    order: 1
  });

  registry.register({
    id: 'search',
    name: 'Knowledge Base (知识库)',
    icon: Search,
    component: SearchModule,
    order: 2
  });

  registry.register({
    id: 'settings',
    name: '设置',
    icon: Settings,
    component: SettingsModule,
    order: 99
  });
}
