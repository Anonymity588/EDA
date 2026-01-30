import { app, BrowserWindow, ipcMain, Tray, Menu, globalShortcut, nativeImage, clipboard, shell, dialog, desktopCapturer, screen } from 'electron'
import path from 'node:path'
import fs from 'node:fs'
import { exec } from 'node:child_process'
import { searchFiles } from './services/searchService'
import { getFilePreview } from './services/filePreviewService'

import { datasetService } from './services/datasetService';
import { arenaService } from './services/arenaService';
import { setupStore } from './store'; // Import store setup

// The built directory structure
process.env.DIST = path.join(__dirname, '../dist')
process.env.VITE_PUBLIC = app.isPackaged ? process.env.DIST : path.join(process.env.DIST, '../public')
const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']

class WindowManager {
  private launcherWindow: BrowserWindow | null = null;
  // Use a map to manage singleton windows for apps
  private appWindows: Map<string, BrowserWindow> = new Map();
  private tray: Tray | null = null;
  private isQuitting: boolean = false;
  // private screenshots: Screenshots | null = null; // Removed legacy type
  private screenshotWindow: BrowserWindow | null = null;

  constructor() {
    this.init();
  }

  private init() {
    // App Lifecycle
    app.on('window-all-closed', () => {
      if (process.platform !== 'darwin') {
        app.quit();
      }
    });

    app.whenReady().then(async () => {
      await setupStore();
      // initSearchService(); // Start Everything if needed
      this.createLauncherWindow();
      this.createTray();
      // this.initScreenshots(); // Removed: No longer using custom screenshot window
      this.registerShortcuts();
      this.registerIpcHandlers();
    });

    app.on('will-quit', () => {
      globalShortcut.unregisterAll();
    });

    app.on('activate', () => {
      if (!this.launcherWindow) {
        this.createLauncherWindow();
      }
    });
  }

  private createLauncherWindow() {
    this.launcherWindow = new BrowserWindow({
      width: 700,
      height: 60,
      frame: false,
      transparent: true,
      resizable: false, // Controlled by code
      skipTaskbar: true,
      alwaysOnTop: true,
      center: true,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        webSecurity: false,
      },
    });

    // Hide on blur (Spotlight behavior)
    this.launcherWindow.on('blur', () => {
      if (this.launcherWindow && !this.launcherWindow.webContents.isDevToolsOpened()) {
         this.launcherWindow.hide();
      }
    });

    // Prevent closing unless quitting
    this.launcherWindow.on('close', (event) => {
      if (!this.isQuitting) {
        event.preventDefault();
        this.launcherWindow?.hide();
        return false;
      }
    });

    if (VITE_DEV_SERVER_URL) {
      this.launcherWindow.loadURL(VITE_DEV_SERVER_URL);
    } else {
      this.launcherWindow.loadFile(path.join(process.env.DIST || '', 'index.html'));
    }
  }

  private initScreenshots() {
    try {
      const primaryDisplay = screen.getPrimaryDisplay();
      const { width, height } = primaryDisplay.bounds;
      this.screenshotWindow = new BrowserWindow({
        width,
        height,
        frame: false,
        transparent: true,
        resizable: false,
        fullscreen: true,
        show: false,
        skipTaskbar: true,
        webPreferences: {
          preload: path.join(__dirname, 'preload.js'),
          backgroundThrottling: false,
          webSecurity: false
        }
      });
      const url = VITE_DEV_SERVER_URL
        ? `${VITE_DEV_SERVER_URL}#/screenshot`
        : `file://${path.join(process.env.DIST || '', 'index.html')}#/screenshot`;
      this.screenshotWindow.loadURL(url);
      this.screenshotWindow.on('blur', () => {
        // Hide when losing focus to mimic ghost tool behavior
        this.screenshotWindow?.hide();
      });
    } catch (error) {
      console.error('Failed to initialize pre-warmed screenshot window:', error);
    }
  }

  private createOrFocusWindow(appId: string, route: string, options: Electron.BrowserWindowConstructorOptions = {}) {
    const existingWindow = this.appWindows.get(appId);
    if (existingWindow && !existingWindow.isDestroyed()) {
      if (existingWindow.isMinimized()) existingWindow.restore();
      existingWindow.show();
      existingWindow.focus();
      return;
    }

    let windowOptions: Electron.BrowserWindowConstructorOptions = {
      width: 1200,
      height: 800,
    };

    if (appId === 'arena') {
      windowOptions = {
        width: 1400,
        height: 900,
        minWidth: 1024,
        minHeight: 768,
      };
    }

    const win = new BrowserWindow({
      ...windowOptions,
      frame: true, // Standard window
      transparent: false,
      resizable: true,
      icon: path.join(process.env.VITE_PUBLIC || '', 'icon.png'),
      ...options,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        webSecurity: false,
        ...options.webPreferences,
      },
    });

    // Load App Route
    const url = VITE_DEV_SERVER_URL 
        ? `${VITE_DEV_SERVER_URL}#${route}`
        : `file://${path.join(process.env.DIST || '', 'index.html')}#${route}`;

    console.log(`[Main] Loading Window URL: ${url}`);
    win.loadURL(url);

    win.on('closed', () => {
      this.appWindows.delete(appId);
    });

    this.appWindows.set(appId, win);

    // If this is the arena window, register it with the service
    if (appId === 'arena') {
      arenaService.setWindow(win);
    }
  }

  private createTray() {
    // Attempt to load icon, fallback to empty if missing
    let iconPath = path.join(process.env.VITE_PUBLIC || '', 'icon.png');
    // If not found, try to use a default electron icon or just createEmpty
    let icon = nativeImage.createFromPath(iconPath);
    
    if (icon.isEmpty()) {
        console.warn('Tray icon not found at:', iconPath);
        icon = nativeImage.createEmpty(); 
        // Note: Empty icon might be invisible on Windows taskbar
    }

    this.tray = new Tray(icon);
    
    const contextMenu = Menu.buildFromTemplate([
      { 
        label: '显示 EDA Mate', 
        click: () => {
          this.launcherWindow?.show();
          this.launcherWindow?.focus();
        } 
      },
      { type: 'separator' },
      { 
        label: '退出', 
        click: () => {
          this.isQuitting = true;
          app.quit();
        } 
      }
    ]);
    
    this.tray.setToolTip('EDA Mate');
    this.tray.setContextMenu(contextMenu);
    
    this.tray.on('double-click', () => {
      this.launcherWindow?.show();
      this.launcherWindow?.focus();
    });
  }

  private startCapture() {
    this.launcherWindow?.hide();
    
    // Determine command based on platform
    let cmd = '';
    if (process.platform === 'darwin') {
      // macOS: Interactive capture to clipboard
      cmd = 'screencapture -i -c';
    } else if (process.platform === 'win32') {
      // Windows: Snipping Tool in clip mode
      // Windows 10/11 Snipping Tool (ScreenSketch)
      cmd = 'snippingtool /clip';
    } else {
      console.error('Unsupported platform for native screenshot');
      return;
    }

    // Execute native command
    exec(cmd, (error, stdout, stderr) => {
      if (error) {
        console.error('Screenshot command failed:', error);
        return;
      }
      
      // On success, read from clipboard
      // Note: screencapture -c writes to clipboard. snippingtool /clip writes to clipboard.
      // We need to wait a bit for the clipboard to be populated? 
      // Actually exec callback runs after process exit.
      
      // Small delay to ensure clipboard is ready (sometimes needed on Windows)
      setTimeout(() => {
        const image = clipboard.readImage();
        if (!image.isEmpty()) {
           const dataUrl = image.toDataURL();
           // Open OCR/Pin Result Window
           this.showOcrResultWindow(dataUrl);
        } else {
           console.log('Clipboard empty after screenshot');
        }
      }, 500);
    });
  }

  private showOcrResultWindow(dataUrl: string) {
    // Create or reuse a result window
    // Ideally this should be a React window that can do OCR
    // For now, let's reuse the 'pin-window' logic but with more features
    // Or we can send it to the launcher? No, launcher is for search.
    // Let's create a dedicated 'result' window or reuse existing mechanism.
    
    // Let's invoke the existing 'pin-window' logic via IPC simulation or direct call
    // But we want OCR too. 
    // Maybe we should send this to the Renderer (Launcher) and let it show a "Result Modal"?
    // Or open a new "Result Window".
    
    // Strategy: Open a small window that displays the image + "Recognizing..." 
    // This aligns with "OCR + Pin" requirement.
    
    // Let's use the 'pin-window' logic but enhance it later.
    // For now, just show the pinned image.
    // The user wants OCR. We need a window that has UI.
    // Let's create a new window pointing to a React route '/ocr-result'
    
    // We'll pass the image via IPC after window loads, or via query param (if small enough), or store in global/store.
    // Storing in global is easiest for large images.
     
     (global as any).capturedImage = dataUrl; // Quick hack, or use a proper store
     this.createOrFocusWindow('ocr-result', '/ocr-result', {
        width: 800,
        height: 600,
        alwaysOnTop: true,
        frame: false,
        transparent: true,
        resizable: true, // Allow resizing
    });
    
    // Ensure the window receives the image, especially if it was already open
    const win = this.appWindows.get('ocr-result');
    if (win) {
        win.webContents.on('did-finish-load', () => {
             win.webContents.send('set-capture-image', dataUrl);
        });
        // If already loaded
        win.webContents.send('set-capture-image', dataUrl);
    }
  }


  private registerShortcuts() {
    const ret = globalShortcut.register('Alt+S', () => {
      console.log('Alt+S pressed');
      if (this.launcherWindow) {
        if (this.launcherWindow.isVisible()) {
          console.log('Hiding window');
          this.launcherWindow.hide();
        } else {
          console.log('Showing window');
          this.launcherWindow.show();
          // Force focus to ensure the window receives input
          this.launcherWindow.focus();
          // Bring to front as well
          this.launcherWindow.setAlwaysOnTop(true, 'screen-saver');
          this.launcherWindow.setAlwaysOnTop(true, 'floating');
        }
      } else {
        console.error('Launcher window is null');
      }
    });

    if (!ret) {
      console.error('Registration failed for Alt+S');
    } else {
        console.log('Alt+S registered successfully');
    }

    // Register Alt+Shift+A for Screenshots
    globalShortcut.register('Alt+Shift+A', () => {
        this.startCapture();
    });
  }

  private startCaptureFlow() {
      // Deprecated in favor of electron-screenshots
  }

  private registerIpcHandlers() {
    ipcMain.handle('get-captured-image', () => {
        const img = (global as any).capturedImage;
        (global as any).capturedImage = null; // Clear after read
        return img;
    });

    // Existing Resize Handler for Launcher
    ipcMain.on('resize-window', (event, height) => {
        // Ensure this only affects launcher window
        const win = BrowserWindow.fromWebContents(event.sender);
        if (win === this.launcherWindow) {
             win?.setBounds({ height: Math.round(height) });
        }
    });

    // Task 1.2: Route Logic
    ipcMain.on('open-arena', () => {
        this.createOrFocusWindow('arena', '/arena');
        this.launcherWindow?.hide();
    });

    ipcMain.on('open-app', (_event, appId) => {
        console.log(`Received open-app request for: ${appId}`);
        switch (appId) {
            case 'arena':
                this.createOrFocusWindow('arena', '/arena');
                break;
            case 'dataset':
                this.createOrFocusWindow('dataset', '/data');
                break;
            case 'gallery':
                this.createOrFocusWindow('gallery', '/gallery');
                break;
            case 'settings':
                this.createOrFocusWindow('settings', '/settings');
                break;
            default:
                console.warn(`Unknown app ID: ${appId}`);
                return; // Don't hide launcher if app not found
        }
        this.launcherWindow?.hide();
    });

    ipcMain.on('hide-launcher', () => {
        this.launcherWindow?.hide();
    });

    // Arena Service Handlers
    ipcMain.on('arena:start-battle', (_event, models, prompt, systemPrompt) => {
        console.log('[Main] Starting Arena Battle:', { modelsCount: models.length, prompt });
        arenaService.startBattle(models, prompt, systemPrompt);
    });

    ipcMain.on('arena:stop-battle', () => {
        console.log('[Main] Stopping Arena Battle');
        arenaService.stopBattle();
    });

    ipcMain.on('trigger-screenshot', () => {
        this.startCapture();
    });

    // Screenshot IPC: list desktop sources for renderer
    ipcMain.handle('get-desktop-sources', async () => {
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: 0, height: 0 }
      });
      return sources.map(s => ({ id: s.id, name: s.name }));
    });

    // Screenshot IPC: save image base64
    ipcMain.on('screenshot:save', (_event, base64: string) => {
      try {
        const image = nativeImage.createFromDataURL(base64);
        clipboard.writeImage(image);
        this.launcherWindow?.webContents.send('screenshot-captured', base64);
      } catch (err) {
        console.error('Failed to save screenshot:', err);
      } finally {
        this.screenshotWindow?.hide();
      }
    });

    // Screenshot IPC: save video buffer
    ipcMain.on('screenshot:save-video', async (_event, data: { buffer: Uint8Array }) => {
      try {
        const { filePath } = await dialog.showSaveDialog({
          title: '保存录制视频',
          defaultPath: `record-${Date.now()}.webm`,
          filters: [{ name: 'WebM', extensions: ['webm'] }]
        });
        if (!filePath) {
          return;
        }
        await fs.promises.writeFile(filePath, Buffer.from(data.buffer));
      } catch (err) {
        console.error('Failed to save recorded video:', err);
      } finally {
        this.screenshotWindow?.hide();
      }
    });

    // Screenshot IPC: show window when ready
    ipcMain.on('screenshot:show', () => {
      if (this.screenshotWindow) {
        this.screenshotWindow.setAlwaysOnTop(true, 'screen-saver');
        this.screenshotWindow.show();
        this.screenshotWindow.focus();
        
        // Register Esc to close
        if (!globalShortcut.isRegistered('Escape')) {
          globalShortcut.register('Escape', () => {
             this.screenshotWindow?.hide();
             globalShortcut.unregister('Escape');
          });
        }
      }
    });

    // Screenshot IPC: close overlay or current window
    ipcMain.on('screenshot:close', (event) => {
      // Close the specific window that requested it (e.g. OCR result window)
      const win = BrowserWindow.fromWebContents(event.sender);
      if (win) {
          win.close();
      } else {
          // Fallback for legacy overlay
          this.screenshotWindow?.hide();
      }
    });

    // Window Management IPC
    ipcMain.on('window:set-always-on-top', (event, flag: boolean) => {
        const win = BrowserWindow.fromWebContents(event.sender);
        if (win) {
            win.setAlwaysOnTop(flag);
            console.log(`[Main] Set alwaysOnTop to ${flag} for window ID ${win.id}`);
        }
    });

    // Search Handler
    ipcMain.handle('search-query', async (_event, query) => {
        try {
            console.log('Searching for:', query);
            const results = await searchFiles(query);
            return results;
        } catch (error: any) {
            console.error('Search error:', error);
            // Return error as object so renderer can handle it gracefully if needed
            // Or just throw
            throw error;
        }
    });

    // Preview Handler
    ipcMain.handle('get-file-preview', async (_event, filePath) => {
        return await getFilePreview(filePath);
    });

    // File Open Handler
    ipcMain.handle('open-file', async (_event, filePath) => {
        try {
            console.log('Opening file:', filePath);
            const error = await shell.openPath(filePath);
            if (error) {
                console.error('Failed to open file:', error);
                throw new Error(error);
            }
            // If it's a file, we might want to hide the launcher?
            // The user didn't explicitly ask, but it's good UX.
            // "Launcher is a springboard"
            this.launcherWindow?.hide();
            return true;
        } catch (error: any) {
            console.error('Open file error:', error);
            throw error;
        }
    });

    // Pin Window Handler
    ipcMain.on('pin-window', (_event, dataUrl) => {
        if (!dataUrl) return;

        try {
            const image = nativeImage.createFromDataURL(dataUrl);
            const size = image.getSize();
            // Scale down if too big? For now, just use original size.
            // We might want to limit max size to screen size.
            const { screen } = require('electron');
            const primaryDisplay = screen.getPrimaryDisplay();
            const { width: screenW, height: screenH } = primaryDisplay.workAreaSize;
            
            let width = size.width;
            let height = size.height;
            
            // Simple scale to fit if larger than screen (80% of screen)
            if (width > screenW * 0.8 || height > screenH * 0.8) {
                const ratio = Math.min((screenW * 0.8) / width, (screenH * 0.8) / height);
                width = Math.round(width * ratio);
                height = Math.round(height * ratio);
            }

            const win = new BrowserWindow({
                width: width,
                height: height,
                useContentSize: true,
                frame: false,
                transparent: true,
                alwaysOnTop: true,
                resizable: true,
                skipTaskbar: false, // User might want to find it in taskbar
                webPreferences: {
                    nodeIntegration: false,
                    contextIsolation: true
                }
            });
            
            // Simple HTML to display image with drag support and close button
            const html = `
                <html>
                <head>
                    <style>
                        * { box-sizing: border-box; }
                        body { margin: 0; overflow: hidden; background: transparent; height: 100vh; width: 100vw; position: relative; }
                        img { width: 100%; height: 100%; object-fit: contain; -webkit-user-drag: none; -webkit-app-region: drag; }
                        
                        /* Controls Layer */
                        .controls {
                            position: absolute; 
                            top: 8px; 
                            right: 8px;
                            z-index: 50;
                            -webkit-app-region: no-drag;
                            opacity: 0;
                            transition: opacity 0.3s ease;
                        }
                        
                        /* Show controls on hover */
                        body:hover .controls {
                            opacity: 1;
                        }

                        .btn-close {
                            width: 32px; 
                            height: 32px;
                            background: rgba(0, 0, 0, 0.6);
                            color: white;
                            border-radius: 50%;
                            display: flex; 
                            align-items: center; 
                            justify-content: center;
                            cursor: pointer;
                            font-family: Arial, sans-serif;
                            font-size: 20px;
                            line-height: 1;
                            backdrop-filter: blur(4px);
                            border: 1px solid rgba(255,255,255,0.3);
                            box-shadow: 0 2px 8px rgba(0,0,0,0.3);
                            transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
                        }

                        .btn-close:hover { 
                            background: #ff4d4f; 
                            border-color: #ff4d4f;
                            transform: scale(1.1);
                        }
                        
                        .btn-close:active {
                            transform: scale(0.95);
                        }
                    </style>
                </head>
                <body>
                    <img src="${dataUrl}" />
                    <div class="controls">
                        <div class="btn-close" onclick="window.close()" title="关闭窗口">×</div>
                    </div>
                </body>
                </html>
            `;
            
            win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
            
            // Hide launcher when pinning
            this.launcherWindow?.hide();
            
        } catch (e) {
            console.error('Failed to create pin window:', e);
        }
    });

    // Dataset Handlers
    ipcMain.handle('dataset:scan-folder', async (_event, folderPath) => {
        return await datasetService.scanFolder(folderPath);
    });

    ipcMain.handle('dataset:scan-files', async (_event, filePaths) => {
        return await datasetService.scanFiles(filePaths);
    });

    ipcMain.handle('dataset:batch-process', async (_event, tasks) => {
        return await datasetService.batchProcess(tasks);
    });

    ipcMain.handle('dataset:save-tag', async (_event, filePath, content) => {
        return await datasetService.saveTag(filePath, content);
    });

    ipcMain.handle('dataset:export-zip', async (_event, items) => {
        const { dialog } = require('electron');
        const { filePath } = await dialog.showSaveDialog({
            title: 'Export Dataset ZIP',
            defaultPath: 'dataset.zip',
            filters: [{ name: 'ZIP Archive', extensions: ['zip'] }]
        });

        if (!filePath) {
            return { canceled: true };
        }

        try {
            await datasetService.exportZip(filePath, items);
            return { canceled: false, filePath };
        } catch (error: any) {
            console.error('Export ZIP error:', error);
            throw error;
        }
    });

    ipcMain.handle('dataset:generate-tags', async (_event, filePath, prompt) => {
        return await datasetService.generateTags(filePath, prompt);
    });

    ipcMain.handle('ai:recognize-image', async (_event, base64Data, prompt) => {
        console.log('[Main] Received ai:recognize-image request');
        try {
            const result = await datasetService.recognizeImage(base64Data, prompt);
            console.log('[Main] ai:recognize-image success');
            return result;
        } catch (error) {
            console.error('[Main] ai:recognize-image failed:', error);
            throw error;
        }
    });
    
    ipcMain.handle('dataset:classify-tags', async (_event, tags) => {
        return await datasetService.classifyTagsAI(tags);
    });

    ipcMain.handle('dialog:open-directory', async () => {
        const { dialog } = require('electron');
        const result = await dialog.showOpenDialog({
            properties: ['openDirectory']
        });
        return result;
    });

    ipcMain.handle('dialog:open-files', async () => {
        const { dialog } = require('electron');
        const result = await dialog.showOpenDialog({
            properties: ['openFile', 'multiSelections'],
            filters: [
                { name: 'Images', extensions: ['jpg', 'png', 'jpeg', 'webp'] }
            ]
        });
        return result;
    });
  }
}

// Instantiate the WindowManager
new WindowManager();
