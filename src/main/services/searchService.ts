import { spawn } from 'child_process';
import path from 'path';
import { app } from 'electron';
import fs from 'fs/promises';

const isDev = !app.isPackaged;
const RESOURCES_PATH = app.isPackaged
  ? path.join(process.resourcesPath, 'bin')
  : path.join(process.cwd(), 'resources', 'bin');

const FD_PATH = path.join(RESOURCES_PATH, 'fd.exe');

export interface SearchResult {
  name: string;
  path: string;
  fullPath: string;
  size?: string;
  dateModified?: string;
  isDirectory: boolean;
}

export const searchFiles = async (query: string, limit: number = 20): Promise<SearchResult[]> => {
  // Determine search paths. 
  // We prioritize User Profile and D: drive (as requested by user context).
  const searchPaths = [process.env.USERPROFILE || 'C:\\'];
  
  try {
      await fs.access('D:\\');
      searchPaths.push('D:\\');
  } catch (e) {
      // D: drive not accessible
  }

  // Parse query for folder filter
  let folderOnly = false;
  const folderKeywords = ['type:folder', 'is:dir'];
  
  for (const keyword of folderKeywords) {
      if (query.includes(keyword)) {
          folderOnly = true;
          query = query.replace(keyword, '').trim();
      }
  }

  // fd arguments: --max-results <limit> --absolute-path <query> <paths...>
  const args = [
      '--max-results', limit.toString(),
      '--absolute-path'
  ];

  if (folderOnly) {
      args.push('--type', 'd');
  }

  args.push(query, ...searchPaths);

  console.log(`Executing: ${FD_PATH} ${args.join(' ')}`);

  return new Promise((resolve, reject) => {
    const child = spawn(FD_PATH, args);

    const stdoutChunks: Buffer[] = [];
    let stderr = '';

    child.stdout.on('data', (data) => {
      stdoutChunks.push(data);
    });

    child.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    child.on('close', async (code) => {
      if (stderr) {
          console.warn(`fd.exe stderr: ${stderr}`);
      }

      const buffer = Buffer.concat(stdoutChunks);
      const stdout = buffer.toString('utf-8'); // fd outputs UTF-8 by default

      const filePaths = stdout.trim().split(/\r?\n/).filter(line => line.trim());
      
      const results: SearchResult[] = [];

      // Fetch metadata for files in parallel
      await Promise.all(filePaths.map(async (filePath) => {
          try {
              const stats = await fs.stat(filePath);
              results.push({
                  name: path.basename(filePath),
                  path: path.dirname(filePath),
                  fullPath: filePath,
                  size: formatSize(stats.size),
                  dateModified: stats.mtime.toLocaleString(),
                  isDirectory: stats.isDirectory()
              });
          } catch (err) {
              // Ignore files we can't stat (permissions etc)
              results.push({
                  name: path.basename(filePath),
                  path: path.dirname(filePath),
                  fullPath: filePath,
                  size: 'Unknown',
                  dateModified: 'Unknown',
                  isDirectory: false // Default assumption
              });
          }
      }));

      resolve(results);
    });
    
    child.on('error', (err) => {
        reject(err);
    });
  });
};

function formatSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
