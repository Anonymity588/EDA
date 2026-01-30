import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import mammoth from 'mammoth';

export interface PreviewResult {
  type: 'text' | 'code' | 'markdown' | 'image' | 'pdf' | 'docx' | 'error' | 'unsupported';
  content?: string;
  url?: string;
  language?: string;
  message?: string;
}

const MAX_PREVIEW_SIZE = 10 * 1024; // 10KB
const MAX_DOCX_SIZE = 5 * 1024 * 1024; // 5MB

const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB

export const getFilePreview = async (filePath: string): Promise<PreviewResult> => {
  try {
    const stats = await fs.stat(filePath);
    
    if (stats.isDirectory()) {
      return { type: 'unsupported', message: 'Folder preview not supported' };
    }

    const ext = path.extname(filePath).toLowerCase();

    // 1. PDF
    if (ext === '.pdf') {
      // Frontend will render iframe with file:// path
      // We just confirm it's a PDF and exists
      return { type: 'pdf', url: `file://${filePath.replace(/\\/g, '/')}` };
    }

    // 2. Word (.docx)
    if (ext === '.docx') {
      if (stats.size > MAX_DOCX_SIZE) {
        return { type: 'error', message: 'Document too large for preview (> 5MB)' };
      }
      try {
        const buffer = await fs.readFile(filePath);
        const result = await mammoth.convertToHtml({ buffer });
        return { type: 'docx', content: result.value };
      } catch (err: any) {
        return { type: 'error', message: `Failed to parse DOCX: ${err.message}` };
      }
    }

    // 3. Images
    if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp'].includes(ext)) {
       if (stats.size > MAX_IMAGE_SIZE) {
         return { type: 'error', message: 'Image too large for preview (> 10MB)' };
       }
       try {
         const buffer = await fs.readFile(filePath);
         const base64 = buffer.toString('base64');
         const mimeType = getMimeType(ext);
         return { type: 'image', url: `data:${mimeType};base64,${base64}` };
       } catch (err: any) {
         return { type: 'error', message: `Failed to load image: ${err.message}` };
       }
    }

    // 4. Unsupported Binary Formats
    const unsupportedExts = ['.vsdx', '.zip', '.rar', '.7z', '.exe', '.dll', '.bin', '.iso', '.dmg', '.pkg', '.tar', '.gz'];
    if (unsupportedExts.includes(ext)) {
       return { type: 'unsupported', message: 'Binary file preview not supported' };
    }

    // 5. Text / Code / Markdown
    // Read first 10KB
    const fd = await fs.open(filePath, 'r');
    try {
      const buffer = Buffer.alloc(MAX_PREVIEW_SIZE);
      const { bytesRead } = await fd.read(buffer, 0, MAX_PREVIEW_SIZE, 0);
      let content = buffer.toString('utf8', 0, bytesRead);
      
      if (stats.size > MAX_PREVIEW_SIZE) {
        content += '\n\n... (preview truncated)';
      }

      if (ext === '.md') {
        return { type: 'markdown', content };
      }
      
      // Basic detection for code
      const codeExts = ['.ts', '.tsx', '.js', '.jsx', '.json', '.html', '.css', '.py', '.java', '.c', '.cpp', '.rs', '.go', '.php'];
      if (codeExts.includes(ext)) {
        return { type: 'code', content, language: ext.substring(1) };
      }

      // Default to text
      return { type: 'text', content };
    } finally {
      await fd.close();
    }

  } catch (error: any) {
    console.error('Preview error:', error);
    return { type: 'error', message: `Preview failed: ${error.message}` };
  }
};

function getMimeType(ext: string): string {
  switch (ext) {
    case '.png': return 'image/png';
    case '.jpg':
    case '.jpeg': return 'image/jpeg';
    case '.gif': return 'image/gif';
    case '.webp': return 'image/webp';
    case '.svg': return 'image/svg+xml';
    case '.bmp': return 'image/bmp';
    default: return 'application/octet-stream';
  }
}
