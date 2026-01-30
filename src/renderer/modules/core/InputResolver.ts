export type IntentType = 'Command' | 'Search' | 'Task' | 'Chat';

export interface Action {
  type: IntentType;
  payload: string;
  originalInput: string;
}

export class InputResolver {
  static resolve(inputText: string): Action {
    const trimmed = inputText.trim();
    
    // 1. File Search Command: /f
    if (trimmed.startsWith('/f ') || trimmed === '/f') {
      return {
        type: 'Search',
        payload: trimmed.substring(2).trim(),
        originalInput: inputText
      };
    }

    // 2. Command Mode: Starts with /
    if (trimmed.startsWith('/')) {
      return {
        type: 'Command',
        payload: trimmed.substring(1), // Remove /
        originalInput: inputText
      };
    }

    // 3. File Mode: Specific extensions or f: prefix
    const fileExtensions = /\.(json|pdf|md|txt|xlsx|docx|png|jpg)$/i;
    if (trimmed.toLowerCase().startsWith('f:') || fileExtensions.test(trimmed)) {
      const payload = trimmed.toLowerCase().startsWith('f:') 
        ? trimmed.substring(2).trim() 
        : trimmed;
      return {
        type: 'Search',
        payload,
        originalInput: inputText
      };
    }

    // 3. NLP Task Mode: Keywords
    const taskKeywords = /会议|提醒|待办|schedule|todo|remind/i;
    if (taskKeywords.test(trimmed)) {
      return {
        type: 'Task',
        payload: trimmed,
        originalInput: inputText
      };
    }

    // 4. Default: Chat Mode
    return {
      type: 'Chat',
      payload: trimmed,
      originalInput: inputText
    };
  }
}
